import 'package:flutter/material.dart';

import '../../data/daos/payroll_dao.dart';
import '../../data/models.dart';
import '../../utils/format.dart';
import '../../utils/money.dart';
import '../../widgets/status_chip.dart';
import 'record_payment_sheet.dart';

class PayrollScreen extends StatefulWidget {
  const PayrollScreen({super.key});

  @override
  State<PayrollScreen> createState() => _PayrollScreenState();
}

class _PayrollScreenState extends State<PayrollScreen> {
  final _dao = PayrollDao();
  late String _month;
  late Future<_PayrollData> _future;
  String _filter = 'all'; // all | unpaid | partial | paid

  @override
  void initState() {
    super.initState();
    _month = currentMonth();
    _future = _load();
  }

  Future<_PayrollData> _load() async {
    final rows = await _dao.getMonth(_month);
    final months = await _dao.getAvailableMonths(include: _month);
    final summary = _summarize(rows);
    return _PayrollData(rows: rows, months: months, summary: summary);
  }

  MonthSummary _summarize(List<PayrollRow> rows) {
    int due = 0, paid = 0, paidCount = 0, partialCount = 0, unpaidCount = 0;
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

  void _refresh() {
    setState(() {
      _future = _load();
    });
  }

  Future<void> _generateMonth() async {
    final count = await _dao.generateMonth(_month);
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(count == 0
          ? 'All active employees already have a record for ${monthLabel(_month)}.'
          : 'Created salary records for $count employee(s) for ${monthLabel(_month)}.'),
    ));
    _refresh();
  }

  Future<void> _pickMonth(List<String> months) async {
    final picked = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              title: const Text('Select month'),
              trailing: TextButton.icon(
                onPressed: () async {
                  final now = DateTime.now();
                  final picked = await showDatePicker(
                    context: context,
                    initialDate: DateTime(now.year, now.month, 1),
                    firstDate: DateTime(2000),
                    lastDate: DateTime(2100),
                    helpText: 'Pick any day in the month',
                  );
                  if (picked != null && context.mounted) {
                    final m = '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}';
                    Navigator.pop(context, m);
                  }
                },
                icon: const Icon(Icons.calendar_month),
                label: const Text('Other month'),
              ),
            ),
            const Divider(height: 1),
            Flexible(
              child: ListView(
                shrinkWrap: true,
                children: [
                  for (final m in months)
                    ListTile(
                      title: Text(monthLabel(m)),
                      trailing: m == _month ? const Icon(Icons.check) : null,
                      onTap: () => Navigator.pop(context, m),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
    if (picked != null && picked != _month) {
      setState(() {
        _month = picked;
        _future = _load();
      });
    }
  }

  Future<void> _recordPayment(PayrollRow row) async {
    final changed = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => RecordPaymentSheet(row: row),
    );
    if (changed == true) _refresh();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Payroll'),
        actions: [
          IconButton(onPressed: _refresh, icon: const Icon(Icons.refresh_rounded), tooltip: 'Refresh'),
        ],
      ),
      body: FutureBuilder<_PayrollData>(
        future: _future,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snap.hasError) return Center(child: Text('Error: ${snap.error}'));
          final data = snap.data!;
          var rows = data.rows;
          if (_filter != 'all') {
            rows = rows.where((r) => r.computedStatus == _filter).toList();
          }

          return Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                child: Row(
                  children: [
                    Expanded(
                      child: InkWell(
                        onTap: () => _pickMonth(data.months),
                        borderRadius: BorderRadius.circular(8),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                          decoration: BoxDecoration(
                            color: const Color(0xFF161922),
                            border: Border.all(color: const Color(0xFF2A3040)),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Row(
                            children: [
                              const Icon(Icons.calendar_month, size: 20),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(monthLabel(_month),
                                    style: const TextStyle(fontWeight: FontWeight.w600)),
                              ),
                              const Icon(Icons.arrow_drop_down),
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    FilledButton.tonalIcon(
                      onPressed: _generateMonth,
                      icon: const Icon(Icons.playlist_add),
                      label: const Text('Generate month'),
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
                child: _MonthSummaryBar(summary: data.summary),
              ),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                child: Row(
                  children: [
                    for (final f in const ['all', 'unpaid', 'partial', 'paid'])
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          label: Text(f == 'all' ? 'All' : statusLabel(f)),
                          selected: _filter == f,
                          onSelected: (_) => setState(() => _filter = f),
                        ),
                      ),
                  ],
                ),
              ),
              const Divider(height: 1),
              Expanded(
                child: rows.isEmpty
                    ? Center(
                        child: Padding(
                          padding: const EdgeInsets.all(24),
                          child: Text(
                            data.rows.isEmpty
                                ? 'No payroll for ${monthLabel(_month)}.\nTap "Generate month" to create salary records for all active employees.'
                                : 'No ${_filter == 'all' ? '' : _filter} records for this month.',
                            textAlign: TextAlign.center,
                            style: const TextStyle(color: Color(0xFF9AA0B4)),
                          ),
                        ),
                      )
                    : ListView.separated(
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
                        itemCount: rows.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 8),
                        itemBuilder: (context, i) {
                          final row = rows[i];
                          return _PayrollTile(
                            row: row,
                            onPay: () => _recordPayment(row),
                          );
                        },
                      ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _PayrollData {
  final List<PayrollRow> rows;
  final List<String> months;
  final MonthSummary summary;
  const _PayrollData({required this.rows, required this.months, required this.summary});
}

class _MonthSummaryBar extends StatelessWidget {
  final MonthSummary summary;
  const _MonthSummaryBar({required this.summary});

  @override
  Widget build(BuildContext context) {
    Widget stat(String label, String value, Color color, Color tint) => Expanded(
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 10),
            decoration: BoxDecoration(
              color: tint,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: color.withValues(alpha: 0.25)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: const TextStyle(fontSize: 11, color: Color(0xFF9AA0B4), fontWeight: FontWeight.w500)),
                const SizedBox(height: 6),
                Text(value, style: TextStyle(fontWeight: FontWeight.w800, color: color, fontSize: 15)),
              ],
            ),
          ),
        );

    return Row(
      children: [
        stat('Due', Money.formatPaise(summary.duePaise), const Color(0xFF9AA7FF), const Color(0xFF1C2240)),
        const SizedBox(width: 10),
        stat('Paid', Money.formatPaise(summary.paidPaise), const Color(0xFF7DD9C4), const Color(0xFF163B33)),
        const SizedBox(width: 10),
        stat('Left to give', Money.formatPaise(summary.remainingPaise), const Color(0xFFFF8B86), const Color(0xFF3D1E22)),
      ],
    );
  }
}

class _PayrollTile extends StatelessWidget {
  final PayrollRow row;
  final VoidCallback onPay;
  const _PayrollTile({required this.row, required this.onPay});

  @override
  Widget build(BuildContext context) {
    final r = row;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(r.employee.fullName,
                          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                      const SizedBox(height: 2),
                      Text(
                        [r.employee.employeeCode, if (r.employee.roleTitle != null && r.employee.roleTitle!.isNotEmpty) r.employee.roleTitle!]
                            .join(' · '),
                        style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
                StatusChip(status: r.computedStatus),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                _amt('Due', Money.formatPaise(r.period.duePaise), Colors.black87),
                _amt('Paid', Money.formatPaise(r.paidPaise), const Color(0xFF1F6A5A)),
                _amt('Left', Money.formatPaise(r.remainingPaise),
                    r.remainingPaise > 0 ? const Color(0xFFB23A2F) : const Color(0xFF1F6A5A)),
                const Spacer(),
                FilledButton.tonal(
                  onPressed: onPay,
                  child: Text(r.remainingPaise > 0 ? 'Record payment' : 'View / add'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _amt(String label, String value, Color color) {
    return Padding(
      padding: const EdgeInsets.only(right: 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 11, color: Color(0xFF9AA0B4))),
          const SizedBox(height: 2),
          Text(value, style: TextStyle(fontWeight: FontWeight.w700, color: color)),
        ],
      ),
    );
  }
}
