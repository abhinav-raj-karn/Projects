import 'package:intl/intl.dart';

String currentMonth() {
  final now = DateTime.now();
  return '${now.year.toString().padLeft(4, '0')}-${now.month.toString().padLeft(2, '0')}';
}

String monthLabel(String ym) {
  // ym = YYYY-MM
  final parts = ym.split('-');
  if (parts.length != 2) return ym;
  final year = int.tryParse(parts[0]);
  final month = int.tryParse(parts[1]);
  if (year == null || month == null) return ym;
  final dt = DateTime(year, month, 1);
  return DateFormat('MMMM yyyy', 'en_IN').format(dt);
}

String todayIso() {
  final now = DateTime.now();
  return DateFormat('yyyy-MM-dd').format(now);
}

String displayDate(String iso) {
  final dt = DateTime.tryParse(iso);
  if (dt == null) return iso;
  return DateFormat('d MMM yyyy', 'en_IN').format(dt);
}

String statusLabel(String status) {
  switch (status) {
    case 'paid':
      return 'Paid';
    case 'partial':
      return 'Partial';
    case 'unpaid':
      return 'Unpaid';
    case 'on_hold':
      return 'On hold';
    default:
      return status;
  }
}
