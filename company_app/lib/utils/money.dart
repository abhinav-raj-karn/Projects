import 'package:intl/intl.dart';

/// Money is stored as integer paise to avoid floating point rounding errors.
/// 1 rupee = 100 paise.
class Money {
  Money._();

  static final NumberFormat _inr = NumberFormat.currency(
    locale: 'en_IN',
    symbol: '₹',
    decimalDigits: 2,
  );

  static String formatPaise(int paise) => _inr.format(paise / 100.0);

  /// Parse a rupee string like "12500" or "12,500.50" into paise.
  /// Returns null if invalid or negative.
  static int? parseRupeesToPaise(String input) {
    final cleaned = input.replaceAll(',', '').replaceAll('₹', '').trim();
    if (cleaned.isEmpty) return null;
    final value = double.tryParse(cleaned);
    if (value == null || value < 0) return null;
    return (value * 100).round();
  }

  static String rupeesInputFromPaise(int paise) {
    if (paise % 100 == 0) return (paise ~/ 100).toString();
    return (paise / 100.0).toStringAsFixed(2);
  }
}
