class Employee {
  final String id;
  final String employeeCode;
  final String fullName;
  final String? phone;
  final String? roleTitle;
  final int baseSalaryPaise;
  final String? joinDate; // YYYY-MM-DD
  final String status; // active | inactive
  final String? notes;
  final String createdAt;
  final String updatedAt;

  const Employee({
    required this.id,
    required this.employeeCode,
    required this.fullName,
    this.phone,
    this.roleTitle,
    required this.baseSalaryPaise,
    this.joinDate,
    required this.status,
    this.notes,
    required this.createdAt,
    required this.updatedAt,
  });

  bool get isActive => status == 'active';

  factory Employee.fromMap(Map<String, Object?> m) => Employee(
        id: m['id'] as String,
        employeeCode: m['employee_code'] as String,
        fullName: m['full_name'] as String,
        phone: m['phone'] as String?,
        roleTitle: m['role_title'] as String?,
        baseSalaryPaise: (m['base_salary_paise'] as num).toInt(),
        joinDate: m['join_date'] as String?,
        status: m['status'] as String,
        notes: m['notes'] as String?,
        createdAt: m['created_at'] as String,
        updatedAt: m['updated_at'] as String,
      );

  Map<String, Object?> toMap() => {
        'id': id,
        'employee_code': employeeCode,
        'full_name': fullName,
        'phone': phone,
        'role_title': roleTitle,
        'base_salary_paise': baseSalaryPaise,
        'join_date': joinDate,
        'status': status,
        'notes': notes,
        'created_at': createdAt,
        'updated_at': updatedAt,
      };
}

class SalaryPeriod {
  final String id;
  final String employeeId;
  final String periodMonth; // YYYY-MM
  final int duePaise;
  final String status; // unpaid | partial | paid | on_hold
  final String? notes;
  final String createdAt;
  final String updatedAt;

  const SalaryPeriod({
    required this.id,
    required this.employeeId,
    required this.periodMonth,
    required this.duePaise,
    required this.status,
    this.notes,
    required this.createdAt,
    required this.updatedAt,
  });

  factory SalaryPeriod.fromMap(Map<String, Object?> m) => SalaryPeriod(
        id: m['id'] as String,
        employeeId: m['employee_id'] as String,
        periodMonth: m['period_month'] as String,
        duePaise: (m['due_paise'] as num).toInt(),
        status: m['status'] as String,
        notes: m['notes'] as String?,
        createdAt: m['created_at'] as String,
        updatedAt: m['updated_at'] as String,
      );
}

class Payment {
  final String id;
  final String salaryPeriodId;
  final String employeeId;
  final int amountPaise;
  final String paidAt; // YYYY-MM-DD
  final String method; // cash | bank | other
  final String? referenceNote;
  final String createdAt;

  const Payment({
    required this.id,
    required this.salaryPeriodId,
    required this.employeeId,
    required this.amountPaise,
    required this.paidAt,
    required this.method,
    this.referenceNote,
    required this.createdAt,
  });

  factory Payment.fromMap(Map<String, Object?> m) => Payment(
        id: m['id'] as String,
        salaryPeriodId: m['salary_period_id'] as String,
        employeeId: m['employee_id'] as String,
        amountPaise: (m['amount_paise'] as num).toInt(),
        paidAt: m['paid_at'] as String,
        method: m['method'] as String,
        referenceNote: m['reference_note'] as String?,
        createdAt: m['created_at'] as String,
      );

  Map<String, Object?> toMap() => {
        'id': id,
        'salary_period_id': salaryPeriodId,
        'employee_id': employeeId,
        'amount_paise': amountPaise,
        'paid_at': paidAt,
        'method': method,
        'reference_note': referenceNote,
        'created_at': createdAt,
      };
}

/// A salary period joined with employee info and computed paid/remaining.
class PayrollRow {
  final SalaryPeriod period;
  final Employee employee;
  final int paidPaise;

  const PayrollRow({
    required this.period,
    required this.employee,
    required this.paidPaise,
  });

  int get remainingPaise {
    final r = period.duePaise - paidPaise;
    return r < 0 ? 0 : r;
  }

  String get computedStatus {
    if (period.status == 'on_hold') return 'on_hold';
    if (paidPaise <= 0) return 'unpaid';
    if (paidPaise >= period.duePaise) return 'paid';
    return 'partial';
  }
}

class MonthSummary {
  final int duePaise;
  final int paidPaise;
  final int employeeCount;
  final int paidCount;
  final int partialCount;
  final int unpaidCount;

  const MonthSummary({
    required this.duePaise,
    required this.paidPaise,
    required this.employeeCount,
    required this.paidCount,
    required this.partialCount,
    required this.unpaidCount,
  });

  int get remainingPaise {
    final r = duePaise - paidPaise;
    return r < 0 ? 0 : r;
  }

  static const empty = MonthSummary(
    duePaise: 0,
    paidPaise: 0,
    employeeCount: 0,
    paidCount: 0,
    partialCount: 0,
    unpaidCount: 0,
  );
}
