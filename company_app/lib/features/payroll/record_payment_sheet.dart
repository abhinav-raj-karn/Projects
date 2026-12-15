import 'package:flutter/material.dart';

import '../../data/daos/payroll_dao.dart';
import '../../data/models.dart';
import '../../utils/format.dart';
import '../../utils/money.dart';

class RecordPaymentSheet extends StatefulWidget {
  final PayrollRow row;
  const RecordPaymentSheet({super.key, required this.row});

  @override
  State<RecordPaymentSheet> createState() => _RecordPaymentSheetState();
}

class _RecordPaymentSheetState extends State<RecordPaymentSheet> {
  final _dao = PayrollDao();
  final _amountCtrl = TextEditingController();
  final _noteCtrl = TextEditingController();
  late String _paidAt;
  String _method = 'cash';
  bool _saving = false;
  late Future<List<Payment>> _paymentsFuture;

  @override
  void initState() {
    super.initState();
    _paidAt = todayIso();
    final remaining = widget.row.remainingPaise;
    if (remaining > 0) {
      _amountCtrl.text = Money.rupeesInputFromPaise(remaining);
    }
    _paymentsFuture = _dao.getPaymentsForPeriod(widget.row.period.id);
  }

  @override
  void dispose() {
    _amountCtrl.dispose();
    _noteCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final initial = DateTime.tryParse(_paidAt) ?? DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (picked != null) {
      setState(() {
        _paidAt =
            '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
      });
    }
  }

  Future<void> _save() async {
    final paise = Money.parseRupeesToPaise(_amountCtrl.text);
    if (paise == null || paise <= 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Enter a valid amount greater than 0.')),
      );
      return;
    }
    setState(() => _saving = true);
    try {
      await _dao.recordPayment(
        salaryPeriodId: widget.row.period.id,
        employeeId: widget.row.employee.id,
        amountPaise: paise,
        paidAt: _paidAt,
        method: _method,
        referenceNote: _noteCtrl.text,
      );
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Could not save: $e')));
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _deletePayment(Payment p) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete payment?'),
        content: Text(
            'Delete this payment of ${Money.formatPaise(p.amountPaise)} on ${displayDate(p.paidAt)}? This will recalculate the remaining amount.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Delete')),
        ],
      ),
    );
    if (ok != true) return;
    await _dao.deletePayment(p.id, p.salaryPeriodId);
    if (!mounted) return;
    // Pop with changed=true so payroll refreshes totals.
    Navigator.of(context).pop(true);
  }

  @override
  Widget build(BuildContext context) {
    final row = widget.row;
    final bottom = MediaQuery.of(context).viewInsets.bottom;
    return Padding(
      padding: EdgeInsets.fromLTRB(16, 0, 16, 16 + bottom),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Record payment',
                style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700)),
            const SizedBox(height: 4),
            Text(
              '${row.employee.fullName} · ${monthLabel(row.period.periodMonth)}',
              style: const TextStyle(color: Color(0xFF9AA0B4)),
            ),
            const SizedBox(height: 12),
            _BalanceRow(row: row),
            const SizedBox(height: 16),
            TextField(
              controller: _amountCtrl,
              decoration: const InputDecoration(
                labelText: 'Amount paid (₹) *',
                prefixText: '₹ ',
                border: OutlineInputBorder(),
              ),
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              autofocus: true,
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: InkWell(
                    onTap: _pickDate,
                    borderRadius: BorderRadius.circular(4),
                    child: InputDecorator(
                      decoration: const InputDecoration(
                        labelText: 'Payment date',
                        border: OutlineInputBorder(),
                        suffixIcon: Icon(Icons.calendar_today),
                      ),
                      child: Text(displayDate(_paidAt)),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: DropdownButtonFormField<String>(
                    initialValue: _method,
                    decoration: const InputDecoration(
                      labelText: 'Method',
                      border: OutlineInputBorder(),
                    ),
                    items: const [
                      DropdownMenuItem(value: 'cash', child: Text('Cash')),
                      DropdownMenuItem(value: 'bank', child: Text('Bank')),
                      DropdownMenuItem(value: 'other', child: Text('Other')),
                    ],
                    onChanged: (v) => setState(() => _method = v ?? 'cash'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _noteCtrl,
              decoration: const InputDecoration(
                labelText: 'Note / reference (optional)',
                hintText: 'e.g. register page no., receipt no.',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: _saving ? null : _save,
                icon: const Icon(Icons.check),
                label: _saving ? const Text('Saving...') : const Text('Save payment'),
              ),
            ),
            const SizedBox(height: 20),
            Text('Payment history', style: Theme.of(context).textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            FutureBuilder<List<Payment>>(
              future: _paymentsFuture,
              builder: (context, snap) {
                if (snap.connectionState != ConnectionState.done) {
                  return const Padding(
                    padding: EdgeInsets.all(12),
                    child: Center(child: CircularProgressIndicator()),
                  );
                }
                final payments = snap.data ?? const [];
                if (payments.isEmpty) {
                  return const Padding(
                    padding: EdgeInsets.symmetric(vertical: 8),
                    child: Text('No payments recorded yet.', style: TextStyle(color: Color(0xFF9AA0B4))),
                  );
                }
                return Column(
                  children: [
                    for (final p in payments)
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        leading: const Icon(Icons.payments_outlined),
                        title: Text(Money.formatPaise(p.amountPaise),
                            style: const TextStyle(fontWeight: FontWeight.w600)),
                        subtitle: Text([
                          displayDate(p.paidAt),
                          p.method,
                          if (p.referenceNote != null && p.referenceNote!.isNotEmpty) p.referenceNote!,
                        ].join(' · ')),
                        trailing: IconButton(
                          icon: const Icon(Icons.delete_outline),
                          tooltip: 'Delete payment',
                          onPressed: () => _deletePayment(p),
                        ),
                      ),
                  ],
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _BalanceRow extends StatelessWidget {
  final PayrollRow row;
  const _BalanceRow({required this.row});

  @override
  Widget build(BuildContext context) {
    Widget item(String label, String value, Color color) => Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: const TextStyle(fontSize: 11, color: Color(0xFF9AA0B4))),
              const SizedBox(height: 4),
              Text(value, style: TextStyle(fontWeight: FontWeight.w700, color: color)),
            ],
          ),
        );

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFF1B2030),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFF2A3040)),
      ),
      child: Row(
        children: [
          item('Due', Money.formatPaise(row.period.duePaise), const Color(0xFFECEFF6)),
          item('Paid', Money.formatPaise(row.paidPaise), const Color(0xFF7DD9C4)),
          item('Left to give', Money.formatPaise(row.remainingPaise),
              row.remainingPaise > 0 ? const Color(0xFFFF8B86) : const Color(0xFF7DD9C4)),
        ],
      ),
    );
  }
}
