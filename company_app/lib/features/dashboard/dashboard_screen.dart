import 'package:flutter/material.dart';

import '../../data/daos/payroll_dao.dart';
import '../../data/models.dart';
import '../../utils/format.dart';
import '../../utils/money.dart';
import '../../widgets/status_chip.dart';

class DashboardScreen extends StatefulWidget {
  final VoidCallback onOpenPayroll;
  const DashboardScreen({super.key, required this.onOpenPayroll});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  final _dao = PayrollDao();
  late String _month;
  late Future<_DashboardData> _future;

  @override
  void initState() {
    super.initState();
    _month = currentMonth();
    _future = _load();
  }

  Future<_DashboardData> _load() async {
    final summary = await _dao.getMonthSummary(_month);
    final rows = await _dao.getMonth(_month);
    final owed = rows.where((r) => r.remainingPaise > 0).toList()
      ..sort((a, b) => b.remainingPaise.compareTo(a.remainingPaise));
    final months = await _dao.getAvailableMonths(include: _month);
    return _DashboardData(summary: summary, owed: owed, months: months);
  }

  Future<void> _refresh() async {
    final f = _load();
    setState(() {
      _future = f;
    });
    await f;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Dashboard'),
        actions: [
          IconButton(onPressed: _refresh, icon: const Icon(Icons.refresh_rounded), tooltip: 'Refresh'),
          const SizedBox(width: 8),
        ],
      ),
      body: FutureBuilder<_DashboardData>(
        future: _future,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snap.hasError) {
            return Center(child: Text('Error: ${snap.error}'));
          }
          final data = snap.data!;
          return RefreshIndicator(
            onRefresh: _refresh,
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                _HeroHeader(
                  month: _month,
                  months: data.months,
                  summary: data.summary,
                  onMonthChanged: (m) => setState(() {
                    _month = m;
                    _future = _load();
                  }),
                ),
                const SizedBox(height: 18),
                _SummaryCards(summary: data.summary),
                const SizedBox(height: 24),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Still to pay',
                        style: Theme.of(context).textTheme.titleMedium?.copyWith(
                              fontWeight: FontWeight.w700,
                            ),
                      ),
                    ),
                    TextButton.icon(
                      onPressed: widget.onOpenPayroll,
                      icon: const Icon(Icons.open_in_new, size: 18),
                      label: const Text('Open payroll'),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                if (data.owed.isEmpty)
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(20),
                      child: Text(
                        data.summary.employeeCount == 0
                            ? 'No payroll generated for this month yet. Open Payroll and tap "Generate month".'
                            : 'Everyone is fully paid for this month.',
                        style: const TextStyle(color: Color(0xFF9AA0B4)),
                      ),
                    ),
                  )
                else
                  Card(
                    clipBehavior: Clip.antiAlias,
                    child: Column(
                      children: [
                        for (int i = 0; i < data.owed.length; i++) ...[
                          _OwedTile(row: data.owed[i]),
                          if (i != data.owed.length - 1) const Divider(height: 1),
                        ],
                      ],
                    ),
                  ),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _DashboardData {
  final MonthSummary summary;
  final List<PayrollRow> owed;
  final List<String> months;
  const _DashboardData({required this.summary, required this.owed, required this.months});
}

class _SummaryCards extends StatelessWidget {
  final MonthSummary summary;
  const _SummaryCards({required this.summary});

  @override
  Widget build(BuildContext context) {
    final cards = [
      _MetricCard(
        label: 'Total due',
        value: Money.formatPaise(summary.duePaise),
        icon: Icons.account_balance_wallet_rounded,
        color: const Color(0xFF9AA7FF),
        tint: const Color(0xFF232A4A),
      ),
      _MetricCard(
        label: 'Paid',
        value: Money.formatPaise(summary.paidPaise),
        icon: Icons.check_circle_rounded,
        color: const Color(0xFF7DD9C4),
        tint: const Color(0xFF163B33),
      ),
      _MetricCard(
        label: 'Remaining',
        value: Money.formatPaise(summary.remainingPaise),
        icon: Icons.schedule_rounded,
        color: const Color(0xFFFF8B86),
        tint: const Color(0xFF3D1E22),
      ),
    ];

    return LayoutBuilder(builder: (context, c) {
      final wide = c.maxWidth > 700;
      if (wide) {
        return Row(
          children: [
            for (int i = 0; i < cards.length; i++) ...[
              Expanded(child: cards[i]),
              if (i != cards.length - 1) const SizedBox(width: 12),
            ],
          ],
        );
      }
      return Column(
        children: [
          for (int i = 0; i < cards.length; i++) ...[
            cards[i],
            if (i != cards.length - 1) const SizedBox(height: 12),
          ],
        ],
      );
    });
  }
}

class _MetricCard extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  final Color color;
  final Color tint;
  const _MetricCard({required this.label, required this.value, required this.icon, required this.color, required this.tint});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: const Color(0xFF161922),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFF252A38)),
      ),
      padding: const EdgeInsets.all(18),
      child: Row(
        children: [
          Container(
            width: 46,
            height: 46,
            decoration: BoxDecoration(
              color: tint,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: color.withValues(alpha: 0.25)),
            ),
            child: Icon(icon, color: color),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label,
                    style: const TextStyle(
                      color: Color(0xFF9AA0B4),
                      fontSize: 13,
                      fontWeight: FontWeight.w500,
                    )),
                const SizedBox(height: 6),
                Text(value,
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 22,
                      color: Color(0xFFF1F3F8),
                      letterSpacing: -0.3,
                    )),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _OwedTile extends StatelessWidget {
  final PayrollRow row;
  const _OwedTile({required this.row});

  @override
  Widget build(BuildContext context) {
    final initial = row.employee.fullName.isNotEmpty ? row.employee.fullName[0].toUpperCase() : '?';
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          CircleAvatar(
            backgroundColor: const Color(0xFF2A2F45),
            foregroundColor: const Color(0xFFB9C4FF),
            child: Text(initial, style: const TextStyle(fontWeight: FontWeight.w700)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(row.employee.fullName, style: const TextStyle(fontWeight: FontWeight.w600, color: Color(0xFFECEFF6))),
                const SizedBox(height: 4),
                Text(
                  '${row.employee.employeeCode} · Due ${Money.formatPaise(row.period.duePaise)} · Paid ${Money.formatPaise(row.paidPaise)}',
                  style: const TextStyle(color: Color(0xFF9AA0B4), fontSize: 12),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                Money.formatPaise(row.remainingPaise),
                style: const TextStyle(fontWeight: FontWeight.w800, color: Color(0xFFFF8B86), fontSize: 13),
              ),
              const SizedBox(height: 4),
              StatusChip(status: row.computedStatus),
            ],
          ),
        ],
      ),
    );
  }
}



class _HeroHeader extends StatelessWidget {
  final String month;
  final List<String> months;
  final MonthSummary summary;
  final ValueChanged<String> onMonthChanged;
  const _HeroHeader({required this.month, required this.months, required this.summary, required this.onMonthChanged});

  @override
  Widget build(BuildContext context) {
    final progress = summary.duePaise == 0 ? 0.0 : (summary.paidPaise / summary.duePaise).clamp(0.0, 1.0);
    final pct = (progress * 100).round();
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        gradient: const LinearGradient(
          colors: [Color(0xFF232A4A), Color(0xFF18343A)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        border: Border.all(color: const Color(0xFF34406A)),
        boxShadow: const [
          BoxShadow(color: Color(0x33000000), blurRadius: 24, offset: Offset(0, 10)),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Payroll overview', style: TextStyle(color: Color(0xFFB9C4FF), fontSize: 12, fontWeight: FontWeight.w600, letterSpacing: 0.4)),
                    const SizedBox(height: 6),
                    Text(monthLabel(month), style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800, color: Color(0xFFF4F6FB), letterSpacing: -0.5)),
                  ],
                ),
              ),
              _MonthPicker(value: month, months: months, onChanged: onMonthChanged),
            ],
          ),
          const SizedBox(height: 18),
          Row(
            children: [
              Expanded(
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(999),
                  child: LinearProgressIndicator(
                    value: progress,
                    minHeight: 10,
                    backgroundColor: const Color(0xFF1A2033),
                    valueColor: const AlwaysStoppedAnimation<Color>(Color(0xFF7DD9C4)),
                  ),
                ),
              ),
              const SizedBox(width: 14),
              Text('$pct% paid', style: const TextStyle(color: Color(0xFFE3E7F2), fontWeight: FontWeight.w700)),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            summary.employeeCount == 0
                ? 'No salary records generated for this month yet.'
                : '${summary.paidCount} paid · ${summary.partialCount} partial · ${summary.unpaidCount} unpaid · ${summary.employeeCount} employees',
            style: const TextStyle(color: Color(0xFFAEB7CC), fontSize: 12),
          ),
        ],
      ),
    );
  }
}
class _MonthPicker extends StatelessWidget {
  final String value;
  final List<String> months;
  final ValueChanged<String> onChanged;
  const _MonthPicker({required this.value, required this.months, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    final items = months.isEmpty ? [value] : months;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        color: const Color(0xFF151A28),
        border: Border.all(color: const Color(0xFF3A4463)),
        borderRadius: BorderRadius.circular(12),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: items.contains(value) ? value : items.first,
          dropdownColor: const Color(0xFF1B2030),
          iconEnabledColor: const Color(0xFFB9C4FF),
          style: const TextStyle(color: Color(0xFFECEFF6), fontWeight: FontWeight.w600),
          items: [
            for (final m in items)
              DropdownMenuItem(value: m, child: Text(monthLabel(m))),
          ],
          onChanged: (v) {
            if (v != null) onChanged(v);
          },
        ),
      ),
    );
  }
}
