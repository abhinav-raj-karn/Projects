import 'package:flutter/material.dart';

import '../../data/daos/employee_dao.dart';
import '../../data/models.dart';
import '../../utils/format.dart';
import '../../utils/money.dart';
import 'employee_form_screen.dart';
import '../ledger/employee_ledger_screen.dart';

class EmployeesScreen extends StatefulWidget {
  const EmployeesScreen({super.key});

  @override
  State<EmployeesScreen> createState() => _EmployeesScreenState();
}

class _EmployeesScreenState extends State<EmployeesScreen> {
  final _dao = EmployeeDao();
  late Future<List<Employee>> _future;
  bool _showInactive = true;
  String _query = '';

  @override
  void initState() {
    super.initState();
    _future = _dao.getAll(includeInactive: true);
  }

  void _refresh() {
    setState(() {
      _future = _dao.getAll(includeInactive: true);
    });
  }

  Future<void> _add() async {
    final changed = await Navigator.of(context).push<bool>(
      MaterialPageRoute(builder: (_) => const EmployeeFormScreen()),
    );
    if (changed == true) _refresh();
  }

  Future<void> _edit(Employee e) async {
    final changed = await Navigator.of(context).push<bool>(
      MaterialPageRoute(builder: (_) => EmployeeFormScreen(employee: e)),
    );
    if (changed == true) _refresh();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Employees'),
        actions: [
          IconButton(onPressed: _refresh, icon: const Icon(Icons.refresh_rounded), tooltip: 'Refresh'),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _add,
        icon: const Icon(Icons.person_add_rounded),
        label: const Text('Add employee'),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    decoration: const InputDecoration(
                      prefixIcon: Icon(Icons.search),
                      hintText: 'Search name or code',
                      border: OutlineInputBorder(),
                      isDense: true,
                    ),
                    onChanged: (v) => setState(() => _query = v.trim().toLowerCase()),
                  ),
                ),
                const SizedBox(width: 12),
                FilterChip(
                  label: const Text('Show inactive'),
                  selected: _showInactive,
                  onSelected: (v) => setState(() => _showInactive = v),
                ),
              ],
            ),
          ),
          Expanded(
            child: FutureBuilder<List<Employee>>(
              future: _future,
              builder: (context, snap) {
                if (snap.connectionState != ConnectionState.done) {
                  return const Center(child: CircularProgressIndicator());
                }
                if (snap.hasError) {
                  return Center(child: Text('Error: ${snap.error}'));
                }
                var items = snap.data!;
                if (!_showInactive) items = items.where((e) => e.isActive).toList();
                if (_query.isNotEmpty) {
                  items = items
                      .where((e) =>
                          e.fullName.toLowerCase().contains(_query) ||
                          e.employeeCode.toLowerCase().contains(_query))
                      .toList();
                }
                if (items.isEmpty) {
                  return const Center(
                    child: Padding(
                      padding: EdgeInsets.all(24),
                      child: Text(
                        'No employees yet. Add your first employee to start tracking salaries.',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: Color(0xFF9AA0B4)),
                      ),
                    ),
                  );
                }
                return ListView.separated(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 96),
                  itemCount: items.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 8),
                  itemBuilder: (context, i) {
                    final e = items[i];
                    return Card(
                      child: ListTile(
                        leading: CircleAvatar(
                          backgroundColor: e.isActive
                              ? const Color(0xFF2E3A72)
                              : const Color(0xFF2C3242),
                          child: Text(
                            e.fullName.isNotEmpty ? e.fullName[0].toUpperCase() : '?',
                            style: TextStyle(
                              color: e.isActive
                                  ? const Color(0xFFDDE1FF)
                                  : const Color(0xFF9AA0B4),
                            ),
                          ),
                        ),
                        title: Row(
                          children: [
                            Expanded(
                              child: Text(e.fullName,
                                  style: const TextStyle(fontWeight: FontWeight.w600)),
                            ),
                            if (!e.isActive)
                              Text('Inactive',
                                  style: TextStyle(
                                      fontSize: 12,
                                      color: Theme.of(context).colorScheme.onSurfaceVariant)),
                          ],
                        ),
                        subtitle: Text(
                          [
                            e.employeeCode,
                            if (e.roleTitle != null && e.roleTitle!.isNotEmpty) e.roleTitle!,
                            Money.formatPaise(e.baseSalaryPaise),
                          ].join(' · '),
                        ),
                        trailing: const Icon(Icons.chevron_right),
                        onTap: () => _openDetail(e),
                        onLongPress: () => _edit(e),
                      ),
                    );
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _openDetail(Employee e) async {
    await showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (context) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(e.fullName,
                    style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700)),
                const SizedBox(height: 4),
                Text(
                  [e.employeeCode, if (e.roleTitle != null) e.roleTitle].whereType<String>().join(' · '),
                  style: const TextStyle(color: Color(0xFF9AA0B4)),
                ),
                const SizedBox(height: 16),
                _detailRow('Monthly salary', Money.formatPaise(e.baseSalaryPaise)),
                if (e.phone != null && e.phone!.isNotEmpty) _detailRow('Phone', e.phone!),
                if (e.joinDate != null && e.joinDate!.isNotEmpty)
                  _detailRow('Joined', displayDate(e.joinDate!)),
                _detailRow('Status', e.isActive ? 'Active' : 'Inactive'),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () {
                          Navigator.pop(context);
                          _edit(e);
                        },
                        icon: const Icon(Icons.edit_outlined),
                        label: const Text('Edit'),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: FilledButton.icon(
                        onPressed: () {
                          Navigator.pop(context);
                          Navigator.of(context).push(MaterialPageRoute(
                            builder: (_) => EmployeeLedgerScreen(employee: e),
                          ));
                        },
                        icon: const Icon(Icons.history),
                        label: const Text('Salary history'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _detailRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          SizedBox(width: 120, child: Text(label, style: const TextStyle(color: Color(0xFF9AA0B4)))),
          Expanded(child: Text(value, style: const TextStyle(fontWeight: FontWeight.w500))),
        ],
      ),
    );
  }
}
