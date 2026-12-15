import 'package:uuid/uuid.dart';

import '../app_database.dart';
import '../models.dart';

class EmployeeDao {
  final _uuid = const Uuid();

  Future<List<Employee>> getAll({bool includeInactive = true}) async {
    final db = await AppDatabase.instance.database;
    final where = includeInactive ? '' : "WHERE status = 'active'";
    final rows = await db.rawQuery(
      'SELECT * FROM employees $where ORDER BY status DESC, full_name COLLATE NOCASE ASC',
    );
    return rows.map(Employee.fromMap).toList();
  }

  Future<Employee?> getById(String id) async {
    final db = await AppDatabase.instance.database;
    final rows = await db.query('employees', where: 'id = ?', whereArgs: [id], limit: 1);
    if (rows.isEmpty) return null;
    return Employee.fromMap(rows.first);
  }

  Future<Employee> create({
    required String employeeCode,
    required String fullName,
    String? phone,
    String? roleTitle,
    required int baseSalaryPaise,
    String? joinDate,
    String? notes,
  }) async {
    final db = await AppDatabase.instance.database;
    final now = DateTime.now().toIso8601String();
    final employee = Employee(
      id: _uuid.v4(),
      employeeCode: employeeCode.trim(),
      fullName: fullName.trim(),
      phone: _nullIfBlank(phone),
      roleTitle: _nullIfBlank(roleTitle),
      baseSalaryPaise: baseSalaryPaise,
      joinDate: _nullIfBlank(joinDate),
      status: 'active',
      notes: _nullIfBlank(notes),
      createdAt: now,
      updatedAt: now,
    );
    await db.insert('employees', employee.toMap());
    return employee;
  }

  Future<void> update(Employee e) async {
    final db = await AppDatabase.instance.database;
    final now = DateTime.now().toIso8601String();
    await db.update(
      'employees',
      {
        'employee_code': e.employeeCode.trim(),
        'full_name': e.fullName.trim(),
        'phone': _nullIfBlank(e.phone),
        'role_title': _nullIfBlank(e.roleTitle),
        'base_salary_paise': e.baseSalaryPaise,
        'join_date': _nullIfBlank(e.joinDate),
        'status': e.status,
        'notes': _nullIfBlank(e.notes),
        'updated_at': now,
      },
      where: 'id = ?',
      whereArgs: [e.id],
    );
  }

  Future<void> setStatus(String id, String status) async {
    final db = await AppDatabase.instance.database;
    await db.update(
      'employees',
      {'status': status, 'updated_at': DateTime.now().toIso8601String()},
      where: 'id = ?',
      whereArgs: [id],
    );
  }

  String? _nullIfBlank(String? v) {
    if (v == null) return null;
    final t = v.trim();
    return t.isEmpty ? null : t;
  }
}
