import 'package:flutter/material.dart';

import '../utils/format.dart';

class StatusChip extends StatelessWidget {
  final String status;
  const StatusChip({super.key, required this.status});

  @override
  Widget build(BuildContext context) {
    final (bg, fg, border) = _colors(status);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: BoxDecoration(color: fg, shape: BoxShape.circle),
          ),
          const SizedBox(width: 6),
          Text(
            statusLabel(status),
            style: TextStyle(color: fg, fontSize: 12, fontWeight: FontWeight.w600),
          ),
        ],
      ),
    );
  }

  (Color, Color, Color) _colors(String status) {
    switch (status) {
      case 'paid':
        return (const Color(0xFF163B33), const Color(0xFF7DD9C4), const Color(0xFF245C4F));
      case 'partial':
        return (const Color(0xFF3A2E12), const Color(0xFFF2C76E), const Color(0xFF5C4A1D));
      case 'unpaid':
        return (const Color(0xFF3D1E22), const Color(0xFFFF8B86), const Color(0xFF6A2F35));
      case 'on_hold':
        return (const Color(0xFF2A2E38), const Color(0xFFB0B6C8), const Color(0xFF3E4555));
      default:
        return (const Color(0xFF2A2E38), const Color(0xFFB0B6C8), const Color(0xFF3E4555));
    }
  }
}
