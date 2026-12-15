import 'dart:io';

import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

/// Single-device SQLite database. Schema is sync-ready (UUID ids, timestamps).
class AppDatabase {
  AppDatabase._();
  static final AppDatabase instance = AppDatabase._();

  static const _dbName = 'company_app.db';
  static const _dbVersion = 1;

  Database? _db;

  Future<Database> get database async {
    if (_db != null) return _db!;
    _db = await _open();
    return _db!;
  }

  Future<Database> _open() async {
    if (Platform.isLinux || Platform.isWindows) {
      sqfliteFfiInit();
      databaseFactory = databaseFactoryFfi;
    }

    final dir = await getApplicationSupportDirectory();
    await dir.create(recursive: true);
    final path = p.join(dir.path, _dbName);

    return openDatabase(
      path,
      version: _dbVersion,
      onConfigure: (db) async {
        await db.execute('PRAGMA foreign_keys = ON');
      },
      onCreate: _onCreate,
      onUpgrade: _onUpgrade,
    );
  }

  Future<void> _onCreate(Database db, int version) async {
    await db.execute('''
      CREATE TABLE employees (
        id TEXT PRIMARY KEY,
        employee_code TEXT NOT NULL UNIQUE,
        full_name TEXT NOT NULL,
        phone TEXT,
        role_title TEXT,
        base_salary_paise INTEGER NOT NULL DEFAULT 0,
        join_date TEXT,
        status TEXT NOT NULL DEFAULT 'active', -- active | inactive
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE salary_periods (
        id TEXT PRIMARY KEY,
        employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE RESTRICT,
        period_month TEXT NOT NULL, -- YYYY-MM
        due_paise INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'unpaid', -- unpaid | partial | paid | on_hold
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(employee_id, period_month)
      )
    ''');

    await db.execute('''
      CREATE TABLE payments (
        id TEXT PRIMARY KEY,
        salary_period_id TEXT NOT NULL REFERENCES salary_periods(id) ON DELETE RESTRICT,
        employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE RESTRICT,
        amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
        paid_at TEXT NOT NULL, -- ISO date YYYY-MM-DD
        method TEXT NOT NULL DEFAULT 'cash', -- cash | bank | other
        reference_note TEXT,
        created_at TEXT NOT NULL
      )
    ''');

    await db.execute(
        'CREATE INDEX idx_salary_periods_month ON salary_periods(period_month)');
    await db.execute(
        'CREATE INDEX idx_salary_periods_employee ON salary_periods(employee_id)');
    await db.execute(
        'CREATE INDEX idx_payments_period ON payments(salary_period_id)');
    await db.execute(
        'CREATE INDEX idx_payments_employee ON payments(employee_id)');
  }

  Future<void> _onUpgrade(Database db, int oldVersion, int newVersion) async {
    // v1: no migrations yet. Future migrations go here.
  }

  Future<String> getDbPath() async {
    final dir = await getApplicationSupportDirectory();
    return p.join(dir.path, _dbName);
  }

  Future<void> close() async {
    final db = _db;
    _db = null;
    await db?.close();
  }
}
