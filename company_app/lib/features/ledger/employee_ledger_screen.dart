import 'package:flutter/material.dart';

import '../../data/daos/payroll_dao.dart';
import '../../data/models.dart';
import '../../utils/format.dart';
import '../../utils/money.dart';
import '../../widgets/status_chip.dart';

class EmployeeLedgerScreen extends StatefulWidget {
  final Employee employee;
  const EmployeeLedgerScreen({super.key, required this.employee});

  @override
  State<EmployeeLedgerScreen> createState() => _EmployeeLedgerScreenState();
}

class _EmployeeLedgerScreenState extends State<EmployeeLedgerScreen> {
  final _dao = PayrollDao();
  late Future<List<PayrollRow>> _future;

  @override
  void initState() {
    super.initState();
    _future = _dao.getEmployeeLedger(widget.employee.id);
  }

  @override
  Widget build(BuildContext context) {
    final e = widget.employee;
    return Scaffold(
      appBar: AppBar(title: Text(e.fullName)),
      body: FutureBuilder<List<PayrollRow>>(
        future: _future,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snap.hasError) return Center(child: Text('Error: ${snap.error}'));
          final rows = snap.data!;
          final totalDue = rows.fold<int>(0, (s, r) => s + r.period.duePaise);
          final totalPaid = rows.fold<int>(0, (s, r) => s + r.paidPaise);
          final totalRemaining = (totalDue - totalPaid).clamp(0, 1 << 62);

          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${e.employeeCode}${e.roleTitle != null && e.roleTitle!.isNotEmpty ? ' · ${e.roleTitle}' : ''}',
                          style: const TextStyle(color: Color(0xFF9AA0B4))),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          _stat('Total due', Money.formatPaise(totalDue), const Color(0xFFECEFF6)),
                          _stat('Total paid', Money.formatPaise(totalPaid), const Color(0xFF1F6A5A)),
                          _stat('Total left', Money.formatPaise(totalRemaining),
                              totalRemaining > 0 ? const Color(0xFFFF8B86) : const Color(0xFF7DD9C4)),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Text('Month-by-month (register view)',
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              if (rows.isEmpty)
                const Card(
                  child: Padding(
                    padding: EdgeInsets.all(20),
                    child: Text('No salary records yet for this employee.',
                        style: TextStyle(color: Color(0xFF9AA0B4))),
                  ),
                )
              else
                Card(
                  clipBehavior: Clip.antiAlias,
                  child: SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: DataTable(
                      columns: const [
                        DataColumn(label: Text('Month')),
                        DataColumn(label: Text('Due')),
                        DataColumn(label: Text('Paid')),
                        DataColumn(label: Text('Left')),
                        DataColumn(label: Text('Status')),
                      ],
                      rows: [
                        for (final r in rows)
                          DataRow(cells: [
                            DataCell(Text(monthLabel(r.period.periodMonth))),
                            DataCell(Text(Money.formatPaise(r.period.duePaise))),
                            DataCell(Text(Money.formatPaise(r.paidPaise))),
                            DataCell(Text(
                              Money.formatPaise(r.remainingPaise),
                              style: TextStyle(
                                fontWeight: FontWeight.w600,
                                color: r.remainingPaise > 0
                                    ? const Color(0xFFFF8B86)
                                    : const Color(0xFF7DD9C4),
                              ),
                            )),
                            DataCell(StatusChip(status: r.computedStatus)),
                          ]),
                      ],
                    ),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }

  Widget _stat(String label, String value, Color color) {
    return Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 11, color: Color(0xFF9AA0B4))),
          const SizedBox(height: 4),
          Text(value, style: TextStyle(fontWeight: FontWeight.w700, color: color, fontSize: 15)),
        ],
      ),
    );
  }
}
