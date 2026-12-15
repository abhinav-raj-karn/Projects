import 'package:uuid/uuid.dart';

import '../app_database.dart';
import '../models.dart';

class PayrollDao {
  final _uuid = const Uuid();

  /// Create salary_period rows for all active employees for [periodMonth] (YYYY-MM).
  /// Snapshots each employee's current base salary as due amount.
  /// Idempotent: employees who already have a row for the month are skipped.
  /// Returns the number of rows created.
  Future<int> generateMonth(String periodMonth) async {
    final db = await AppDatabase.instance.database;
    final now = DateTime.now().toIso8601String();
    int created = 0;
    await db.transaction((txn) async {
      final employees = await txn.query(
        'employees',
        where: "status = 'active'",
      );
      for (final e in employees) {
        final existing = await txn.query(
          'salary_periods',
          columns: ['id'],
          where: 'employee_id = ? AND period_month = ?',
          whereArgs: [e['id'], periodMonth],
          limit: 1,
        );
        if (existing.isNotEmpty) continue;
        await txn.insert('salary_periods', {
          'id': _uuid.v4(),
          'employee_id': e['id'],
          'period_month': periodMonth,
          'due_paise': e['base_salary_paise'],
          'status': 'unpaid',
          'notes': null,
          'created_at': now,
          'updated_at': now,
        });
        created++;
      }
    });
    return created;
  }

  /// Payroll rows for a month with employee info and computed paid totals.
  Future<List<PayrollRow>> getMonth(String periodMonth) async {
    final db = await AppDatabase.instance.database;
    final rows = await db.rawQuery('''
      SELECT
        sp.id AS sp_id,
        sp.employee_id AS sp_employee_id,
        sp.period_month AS sp_period_month,
        sp.due_paise AS sp_due_paise,
        sp.status AS sp_status,
        sp.notes AS sp_notes,
        sp.created_at AS sp_created_at,
        sp.updated_at AS sp_updated_at,
        e.id AS e_id,
        e.employee_code AS e_employee_code,
        e.full_name AS e_full_name,
        e.phone AS e_phone,
        e.role_title AS e_role_title,
        e.base_salary_paise AS e_base_salary_paise,
        e.join_date AS e_join_date,
        e.status AS e_status,
        e.notes AS e_notes,
        e.created_at AS e_created_at,
        e.updated_at AS e_updated_at,
        COALESCE(SUM(p.amount_paise), 0) AS paid_paise
      FROM salary_periods sp
      JOIN employees e ON e.id = sp.employee_id
      LEFT JOIN payments p ON p.salary_period_id = sp.id
      WHERE sp.period_month = ?
      GROUP BY sp.id
      ORDER BY e.full_name COLLATE NOCASE ASC
    ''', [periodMonth]);

    return rows.map((r) {
      final period = SalaryPeriod(
        id: r['sp_id'] as String,
        employeeId: r['sp_employee_id'] as String,
        periodMonth: r['sp_period_month'] as String,
        duePaise: (r['sp_due_paise'] as num).toInt(),
        status: r['sp_status'] as String,
        notes: r['sp_notes'] as String?,
        createdAt: r['sp_created_at'] as String,
        updatedAt: r['sp_updated_at'] as String,
      );
      final employee = Employee(
        id: r['e_id'] as String,
        employeeCode: r['e_employee_code'] as String,
        fullName: r['e_full_name'] as String,
        phone: r['e_phone'] as String?,
        roleTitle: r['e_role_title'] as String?,
        baseSalaryPaise: (r['e_base_salary_paise'] as num).toInt(),
        joinDate: r['e_join_date'] as String?,
        status: r['e_status'] as String,
        notes: r['e_notes'] as String?,
        createdAt: r['e_created_at'] as String,
        updatedAt: r['e_updated_at'] as String,
      );
      return PayrollRow(
        period: period,
        employee: employee,
        paidPaise: (r['paid_paise'] as num).toInt(),
      );
    }).toList();
  }

  Future<MonthSummary> getMonthSummary(String periodMonth) async {
    final rows = await getMonth(periodMonth);
    if (rows.isEmpty) return MonthSummary.empty;
    int due = 0;
    int paid = 0;
    int paidCount = 0;
    int partialCount = 0;
    int unpaidCount = 0;
    for (final r in rows) {
      due += r.period.duePaise;
      paid += r.paidPaise;
      switch (r.computedStatus) {
        case 'paid':
          paidCount++;
          break;
        case 'partial':
          partialCount++;
          break;
        case 'unpaid':
          unpaidCount++;
          break;
        default:
          break; // on_hold not counted in buckets
      }
    }
    return MonthSummary(
      duePaise: due,
      paidPaise: paid,
      employeeCount: rows.length,
      paidCount: paidCount,
      partialCount: partialCount,
      unpaidCount: unpaidCount,
    );
  }

  /// Distinct months present in DB, newest first. Always includes [current] if given.
  Future<List<String>> getAvailableMonths({String? include}) async {
    final db = await AppDatabase.instance.database;
    final rows = await db.rawQuery(
      'SELECT DISTINCT period_month FROM salary_periods ORDER BY period_month DESC',
    );
    final months = rows.map((r) => r['period_month'] as String).toList();
    if (include != null && !months.contains(include)) {
      months.insert(0, include);
    }
    return months;
  }

  Future<void> recordPayment({
    required String salaryPeriodId,
    required String employeeId,
    required int amountPaise,
    required String paidAt,
    required String method,
    String? referenceNote,
  }) async {
    final db = await AppDatabase.instance.database;
    final now = DateTime.now().toIso8601String();
    await db.transaction((txn) async {
      await txn.insert('payments', {
        'id': _uuid.v4(),
        'salary_period_id': salaryPeriodId,
        'employee_id': employeeId,
        'amount_paise': amountPaise,
        'paid_at': paidAt,
        'method': method,
        'reference_note': _nullIfBlank(referenceNote),
        'created_at': now,
      });
      await _refreshPeriodStatusTxn(txn, salaryPeriodId, now);
    });
  }

  Future<void> deletePayment(String paymentId, String salaryPeriodId) async {
    final db = await AppDatabase.instance.database;
    final now = DateTime.now().toIso8601String();
    await db.transaction((txn) async {
      await txn.delete('payments', where: 'id = ?', whereArgs: [paymentId]);
      await _refreshPeriodStatusTxn(txn, salaryPeriodId, now);
    });
  }

  Future<void> _refreshPeriodStatusTxn(dynamic txn, String periodId, String now) async {
    final periodRows = await txn.query('salary_periods',
        columns: ['due_paise', 'status'], where: 'id = ?', whereArgs: [periodId], limit: 1);
    if (periodRows.isEmpty) return;
    final due = (periodRows.first['due_paise'] as num).toInt();
    final currentStatus = periodRows.first['status'] as String;
    if (currentStatus == 'on_hold') {
      await txn.update('salary_periods', {'updated_at': now}, where: 'id = ?', whereArgs: [periodId]);
      return;
    }
    final sumRows = await txn.rawQuery(
      'SELECT COALESCE(SUM(amount_paise), 0) AS paid FROM payments WHERE salary_period_id = ?',
      [periodId],
    );
    final paid = (sumRows.first['paid'] as num).toInt();
    String status;
    if (paid <= 0) {
      status = 'unpaid';
    } else if (paid >= due) {
      status = 'paid';
    } else {
      status = 'partial';
    }
    await txn.update('salary_periods', {'status': status, 'updated_at': now},
        where: 'id = ?', whereArgs: [periodId]);
  }

  Future<List<Payment>> getPaymentsForPeriod(String salaryPeriodId) async {
    final db = await AppDatabase.instance.database;
    final rows = await db.query(
      'payments',
      where: 'salary_period_id = ?',
      whereArgs: [salaryPeriodId],
      orderBy: 'paid_at DESC, created_at DESC',
    );
    return rows.map(Payment.fromMap).toList();
  }

  /// All salary periods for an employee (ledger), newest month first, with paid totals.
  Future<List<PayrollRow>> getEmployeeLedger(String employeeId) async {
    final db = await AppDatabase.instance.database;
    final rows = await db.rawQuery('''
      SELECT
        sp.id AS sp_id,
        sp.employee_id AS sp_employee_id,
        sp.period_month AS sp_period_month,
        sp.due_paise AS sp_due_paise,
        sp.status AS sp_status,
        sp.notes AS sp_notes,
        sp.created_at AS sp_created_at,
        sp.updated_at AS sp_updated_at,
        e.id AS e_id,
        e.employee_code AS e_employee_code,
        e.full_name AS e_full_name,
        e.phone AS e_phone,
        e.role_title AS e_role_title,
        e.base_salary_paise AS e_base_salary_paise,
        e.join_date AS e_join_date,
        e.status AS e_status,
        e.notes AS e_notes,
        e.created_at AS e_created_at,
        e.updated_at AS e_updated_at,
        COALESCE(SUM(p.amount_paise), 0) AS paid_paise
      FROM salary_periods sp
      JOIN employees e ON e.id = sp.employee_id
      LEFT JOIN payments p ON p.salary_period_id = sp.id
      WHERE sp.employee_id = ?
      GROUP BY sp.id
      ORDER BY sp.period_month DESC
    ''', [employeeId]);

    return rows.map((r) {
      final period = SalaryPeriod(
        id: r['sp_id'] as String,
        employeeId: r['sp_employee_id'] as String,
        periodMonth: r['sp_period_month'] as String,
        duePaise: (r['sp_due_paise'] as num).toInt(),
        status: r['sp_status'] as String,
        notes: r['sp_notes'] as String?,
        createdAt: r['sp_created_at'] as String,
        updatedAt: r['sp_updated_at'] as String,
      );
      final employee = Employee(
        id: r['e_id'] as String,
        employeeCode: r['e_employee_code'] as String,
        fullName: r['e_full_name'] as String,
        phone: r['e_phone'] as String?,
        roleTitle: r['e_role_title'] as String?,
        baseSalaryPaise: (r['e_base_salary_paise'] as num).toInt(),
        joinDate: r['e_join_date'] as String?,
        status: r['e_status'] as String,
        notes: r['e_notes'] as String?,
        createdAt: r['e_created_at'] as String,
        updatedAt: r['e_updated_at'] as String,
      );
      return PayrollRow(
        period: period,
        employee: employee,
        paidPaise: (r['paid_paise'] as num).toInt(),
      );
    }).toList();
  }

  Future<void> updateDueAmount(String periodId, int duePaise) async {
    final db = await AppDatabase.instance.database;
    final now = DateTime.now().toIso8601String();
    await db.transaction((txn) async {
      await txn.update('salary_periods', {'due_paise': duePaise, 'updated_at': now},
          where: 'id = ?', whereArgs: [periodId]);
      await _refreshPeriodStatusTxn(txn, periodId, now);
    });
  }

  String? _nullIfBlank(String? v) {
    if (v == null) return null;
    final t = v.trim();
    return t.isEmpty ? null : t;
  }
}
