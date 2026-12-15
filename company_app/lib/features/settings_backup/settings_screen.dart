import 'dart:io';

import 'package:csv/csv.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

import '../../data/app_database.dart';
import '../../data/daos/payroll_dao.dart';
import '../../utils/format.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  String? _dbPath;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _loadPath();
  }

  Future<void> _loadPath() async {
    final path = await AppDatabase.instance.getDbPath();
    if (mounted) setState(() => _dbPath = path);
  }

  Future<void> _backup() async {
    setState(() => _busy = true);
    try {
      final dbPath = await AppDatabase.instance.getDbPath();
      final dbFile = File(dbPath);
      if (!await dbFile.exists()) {
        _msg('Database not found yet. Add some data first.');
        return;
      }
      // Close so we copy a consistent file.
      await AppDatabase.instance.close();

      final downloads = await getDownloadsDirectory();
      final targetDir = downloads?.path ?? (await getApplicationDocumentsDirectory()).path;
      final name = 'company_app_backup_${DateTime.now().toIso8601String().replaceAll(':', '-').split('.').first}.db';
      final target = p.join(targetDir, name);
      await dbFile.copy(target);

      if (!mounted) return;
      _msg('Backup saved to: $target');
    } catch (e) {
      _msg('Backup failed: $e');
    } finally {
      // Re-open lazily on next DB access.
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _restore() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Restore from backup?'),
        content: const Text(
          'This will replace the current app data with the selected backup file. '
          'The paper registers remain your physical backup. Make a backup of current data first if needed.',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Choose backup file')),
        ],
      ),
    );
    if (confirm != true) return;

    final result = await FilePicker.platform.pickFiles(
      dialogTitle: 'Select a company_app .db backup file',
      type: FileType.any,
    );
    final path = result?.files.single.path;
    if (path == null) return;

    setState(() => _busy = true);
    try {
      final dbPath = await AppDatabase.instance.getDbPath();
      await AppDatabase.instance.close();
      await File(path).copy(dbPath);
      _msg('Restore complete. Restart the app to see restored data.');
    } catch (e) {
      _msg('Restore failed: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _exportMonthCsv() async {
    final month = await _pickMonth();
    if (month == null) return;
    setState(() => _busy = true);
    try {
      final dao = PayrollDao();
      final rows = await dao.getMonth(month);
      if (rows.isEmpty) {
        _msg('No payroll data for ${monthLabel(month)} to export.');
        return;
      }
      final csvRows = <List<dynamic>>[
        ['Month', 'Employee code', 'Employee name', 'Role', 'Due (INR)', 'Paid (INR)', 'Remaining (INR)', 'Status'],
        for (final r in rows)
          [
            r.period.periodMonth,
            r.employee.employeeCode,
            r.employee.fullName,
            r.employee.roleTitle ?? '',
            (r.period.duePaise / 100).toStringAsFixed(2),
            (r.paidPaise / 100).toStringAsFixed(2),
            (r.remainingPaise / 100).toStringAsFixed(2),
            statusLabel(r.computedStatus),
          ],
      ];
      final csv = const ListToCsvConverter().convert(csvRows);
      final dir = await getTemporaryDirectory();
      final file = File(p.join(dir.path, 'payroll_$month.csv'));
      await file.writeAsString(csv);
      await Share.shareXFiles(
        [XFile(file.path)],
        subject: 'Payroll ${monthLabel(month)}',
        text: 'Payroll export for ${monthLabel(month)}',
      );
    } catch (e) {
      _msg('Export failed: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<String?> _pickMonth() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime(now.year, now.month, 1),
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
      helpText: 'Pick any day in the month to export',
    );
    if (picked == null) return null;
    return '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}';
  }

  void _msg(String text) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Settings & Backup')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Data & backup',
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                  const SizedBox(height: 8),
                  const Text(
                    'This app stores data locally on this device (single-device v1). '
                    'Paper registers remain your physical backup. Use the backup below to keep a digital copy too.',
                  ),
                  const SizedBox(height: 12),
                  Text('Database location', style: TextStyle(color: Theme.of(context).colorScheme.onSurfaceVariant, fontSize: 12)),
                  const SizedBox(height: 4),
                  SelectableText(_dbPath ?? '...', style: const TextStyle(fontSize: 12)),
                  const SizedBox(height: 16),
                  Wrap(
                    spacing: 12,
                    runSpacing: 12,
                    children: [
                      FilledButton.icon(
                        onPressed: _busy ? null : _backup,
                        icon: const Icon(Icons.backup_outlined),
                        label: const Text('Backup database'),
                      ),
                      OutlinedButton.icon(
                        onPressed: _busy ? null : _restore,
                        icon: const Icon(Icons.restore),
                        label: const Text('Restore from backup'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Export (register copy)',
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                  const SizedBox(height: 8),
                  const Text('Export a month\'s payroll as a CSV file (opens share/save). You can print it as a paper-register backup.'),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: _busy ? null : _exportMonthCsv,
                    icon: const Icon(Icons.table_view_outlined),
                    label: const Text('Export month as CSV'),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('About this version',
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                  const SizedBox(height: 8),
                  const Text('v1 (single-device) — payroll-first company app.'),
                  const SizedBox(height: 6),
                  const Text('• Employees & monthly salaries (INR ₹)'),
                  const Text('• Partial payments, remaining balance, ledger'),
                  const Text('• Local SQLite database, manual backup/restore'),
                  const SizedBox(height: 8),
                  const Text(
                    'Planned next: multi-user roles, audit log, device sync, and more company modules (attendance, leave, expenses).',
                    style: TextStyle(color: Color(0xFF9AA0B4)),
                  ),
                ],
              ),
            ),
          ),
          if (_busy) ...[
            const SizedBox(height: 16),
            const Center(child: CircularProgressIndicator()),
          ],
        ],
      ),
    );
  }
}
