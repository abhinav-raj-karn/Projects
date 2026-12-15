import 'package:flutter/material.dart';

import '../../data/daos/employee_dao.dart';
import '../../data/models.dart';
import '../../utils/format.dart';
import '../../utils/money.dart';

class EmployeeFormScreen extends StatefulWidget {
  final Employee? employee;
  const EmployeeFormScreen({super.key, this.employee});

  @override
  State<EmployeeFormScreen> createState() => _EmployeeFormScreenState();
}

class _EmployeeFormScreenState extends State<EmployeeFormScreen> {
  final _formKey = GlobalKey<FormState>();
  final _dao = EmployeeDao();

  late final TextEditingController _code;
  late final TextEditingController _name;
  late final TextEditingController _phone;
  late final TextEditingController _role;
  late final TextEditingController _salary;
  late final TextEditingController _joinDate;
  late final TextEditingController _notes;
  late String _status;
  bool _saving = false;

  bool get _isEdit => widget.employee != null;

  @override
  void initState() {
    super.initState();
    final e = widget.employee;
    _code = TextEditingController(text: e?.employeeCode ?? '');
    _name = TextEditingController(text: e?.fullName ?? '');
    _phone = TextEditingController(text: e?.phone ?? '');
    _role = TextEditingController(text: e?.roleTitle ?? '');
    _salary = TextEditingController(
        text: e != null ? Money.rupeesInputFromPaise(e.baseSalaryPaise) : '');
    _joinDate = TextEditingController(text: e?.joinDate ?? todayIso());
    _notes = TextEditingController(text: e?.notes ?? '');
    _status = e?.status ?? 'active';
  }

  @override
  void dispose() {
    _code.dispose();
    _name.dispose();
    _phone.dispose();
    _role.dispose();
    _salary.dispose();
    _joinDate.dispose();
    _notes.dispose();
    super.dispose();
  }

  Future<void> _pickJoinDate() async {
    final initial = DateTime.tryParse(_joinDate.text) ?? DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(1990),
      lastDate: DateTime(2100),
    );
    if (picked != null) {
      _joinDate.text =
          '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
      setState(() {});
    }
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _saving = true);
    final salaryPaise = Money.parseRupeesToPaise(_salary.text)!;
    try {
      if (_isEdit) {
        final e = widget.employee!;
        await _dao.update(Employee(
          id: e.id,
          employeeCode: _code.text,
          fullName: _name.text,
          phone: _phone.text,
          roleTitle: _role.text,
          baseSalaryPaise: salaryPaise,
          joinDate: _joinDate.text,
          status: _status,
          notes: _notes.text,
          createdAt: e.createdAt,
          updatedAt: e.updatedAt,
        ));
      } else {
        await _dao.create(
          employeeCode: _code.text,
          fullName: _name.text,
          phone: _phone.text,
          roleTitle: _role.text,
          baseSalaryPaise: salaryPaise,
          joinDate: _joinDate.text,
          notes: _notes.text,
        );
      }
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) {
        final msg = e.toString().contains('UNIQUE')
            ? 'Employee code already exists. Use a different code.'
            : 'Could not save: $e';
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_isEdit ? 'Edit employee' : 'Add employee'),
        actions: [
          TextButton(
            onPressed: _saving ? null : _save,
            child: _saving
                ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                : const Text('Save'),
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            TextFormField(
              controller: _code,
              decoration: const InputDecoration(
                labelText: 'Employee code *',
                hintText: 'e.g. EMP-001',
                border: OutlineInputBorder(),
              ),
              textCapitalization: TextCapitalization.characters,
              validator: (v) => (v == null || v.trim().isEmpty) ? 'Employee code is required' : null,
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _name,
              decoration: const InputDecoration(
                labelText: 'Full name *',
                border: OutlineInputBorder(),
              ),
              textCapitalization: TextCapitalization.words,
              validator: (v) => (v == null || v.trim().isEmpty) ? 'Name is required' : null,
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _role,
              decoration: const InputDecoration(
                labelText: 'Role / title',
                border: OutlineInputBorder(),
              ),
              textCapitalization: TextCapitalization.words,
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _phone,
              decoration: const InputDecoration(
                labelText: 'Phone',
                border: OutlineInputBorder(),
              ),
              keyboardType: TextInputType.phone,
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _salary,
              decoration: const InputDecoration(
                labelText: 'Monthly salary (₹) *',
                hintText: 'e.g. 15000',
                border: OutlineInputBorder(),
                prefixText: '₹ ',
              ),
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              validator: (v) {
                final paise = Money.parseRupeesToPaise(v ?? '');
                if (paise == null) return 'Enter a valid amount';
                return null;
              },
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _joinDate,
              decoration: InputDecoration(
                labelText: 'Join date',
                border: const OutlineInputBorder(),
                suffixIcon: IconButton(
                  icon: const Icon(Icons.calendar_today),
                  onPressed: _pickJoinDate,
                ),
              ),
              readOnly: true,
              onTap: _pickJoinDate,
            ),
            const SizedBox(height: 14),
            if (_isEdit)
              DropdownButtonFormField<String>(
                initialValue: _status,
                decoration: const InputDecoration(
                  labelText: 'Status',
                  border: OutlineInputBorder(),
                ),
                items: const [
                  DropdownMenuItem(value: 'active', child: Text('Active')),
                  DropdownMenuItem(value: 'inactive', child: Text('Inactive')),
                ],
                onChanged: (v) => setState(() => _status = v ?? 'active'),
              ),
            if (_isEdit) const SizedBox(height: 14),
            TextFormField(
              controller: _notes,
              decoration: const InputDecoration(
                labelText: 'Notes',
                border: OutlineInputBorder(),
              ),
              maxLines: 3,
            ),
            const SizedBox(height: 24),
            FilledButton.icon(
              onPressed: _saving ? null : _save,
              icon: const Icon(Icons.save),
              label: Text(_isEdit ? 'Save changes' : 'Add employee'),
            ),
            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }
}
