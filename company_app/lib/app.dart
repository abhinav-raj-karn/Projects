import 'package:flutter/material.dart';

import 'features/dashboard/dashboard_screen.dart';
import 'features/employees/employees_screen.dart';
import 'features/payroll/payroll_screen.dart';
import 'features/settings_backup/settings_screen.dart';

class CompanyApp extends StatelessWidget {
  const CompanyApp({super.key});

  @override
  Widget build(BuildContext context) {
    const seed = Color(0xFF7C8CFF);
    final colorScheme = ColorScheme.fromSeed(
      seedColor: seed,
      brightness: Brightness.dark,
    ).copyWith(
      surface: const Color(0xFF111318),
      onSurface: const Color(0xFFE8EAF2),
      surfaceContainerLowest: const Color(0xFF0D0F14),
      surfaceContainerLow: const Color(0xFF161922),
      surfaceContainer: const Color(0xFF1B1F2A),
      surfaceContainerHigh: const Color(0xFF232836),
      surfaceContainerHighest: const Color(0xFF2C3242),
      primary: const Color(0xFF9AA7FF),
      onPrimary: const Color(0xFF10163A),
      primaryContainer: const Color(0xFF2E3A72),
      onPrimaryContainer: const Color(0xFFDDE1FF),
      secondary: const Color(0xFF7DD9C4),
      onSecondary: const Color(0xFF00382F),
      outline: const Color(0xFF3A4155),
      outlineVariant: const Color(0xFF2A3040),
      error: const Color(0xFFFF8B86),
    );

    final base = ThemeData(
      colorScheme: colorScheme,
      useMaterial3: true,
      brightness: Brightness.dark,
    );

    return MaterialApp(
      title: 'Company App',
      debugShowCheckedModeBanner: false,
      theme: base.copyWith(
        scaffoldBackgroundColor: const Color(0xFF0D0F14),
        canvasColor: const Color(0xFF0D0F14),
        appBarTheme: const AppBarTheme(
          centerTitle: false,
          backgroundColor: Colors.transparent,
          elevation: 0,
          scrolledUnderElevation: 0,
          titleTextStyle: TextStyle(
            fontSize: 22,
            fontWeight: FontWeight.w700,
            color: Color(0xFFE8EAF2),
            letterSpacing: -0.2,
          ),
        ),
        cardTheme: const CardThemeData(
          elevation: 0,
          margin: EdgeInsets.zero,
          color: Color(0xFF161922),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.all(Radius.circular(16)),
            side: BorderSide(color: Color(0xFF252A38)),
          ),
        ),
        navigationRailTheme: const NavigationRailThemeData(
          backgroundColor: Color(0xFF11141C),
          indicatorColor: Color(0xFF2E3A72),
          selectedIconTheme: IconThemeData(color: Color(0xFFDDE1FF)),
          unselectedIconTheme: IconThemeData(color: Color(0xFF8B91A5)),
          selectedLabelTextStyle: TextStyle(
            color: Color(0xFFDDE1FF),
            fontWeight: FontWeight.w600,
            fontSize: 12,
          ),
          unselectedLabelTextStyle: TextStyle(
            color: Color(0xFF8B91A5),
            fontSize: 12,
          ),
        ),
        navigationBarTheme: NavigationBarThemeData(
          backgroundColor: const Color(0xFF11141C),
          indicatorColor: const Color(0xFF2E3A72),
          iconTheme: WidgetStateProperty.resolveWith((s) => IconThemeData(
                color: s.contains(WidgetState.selected)
                    ? const Color(0xFFDDE1FF)
                    : const Color(0xFF8B91A5),
              )),
          labelTextStyle: WidgetStateProperty.resolveWith((s) => TextStyle(
                color: s.contains(WidgetState.selected)
                    ? const Color(0xFFDDE1FF)
                    : const Color(0xFF8B91A5),
                fontSize: 12,
                fontWeight:
                    s.contains(WidgetState.selected) ? FontWeight.w600 : FontWeight.w500,
              )),
        ),
        dialogTheme: const DialogThemeData(
          backgroundColor: Color(0xFF1B1F2A),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(20))),
        ),
        bottomSheetTheme: const BottomSheetThemeData(
          backgroundColor: Color(0xFF161922),
          surfaceTintColor: Colors.transparent,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
          ),
        ),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: const Color(0xFF1B1F2A),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: const BorderSide(color: Color(0xFF2A3040)),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: const BorderSide(color: Color(0xFF2A3040)),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: const BorderSide(color: Color(0xFF9AA7FF), width: 1.4),
          ),
          labelStyle: const TextStyle(color: Color(0xFF9AA0B4)),
          hintStyle: const TextStyle(color: Color(0xFF6F768A)),
        ),
        filledButtonTheme: FilledButtonThemeData(
          style: FilledButton.styleFrom(
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
            textStyle: const TextStyle(fontWeight: FontWeight.w600),
          ),
        ),
        outlinedButtonTheme: OutlinedButtonThemeData(
          style: OutlinedButton.styleFrom(
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
            side: const BorderSide(color: Color(0xFF3A4155)),
          ),
        ),
        textButtonTheme: TextButtonThemeData(
          style: TextButton.styleFrom(
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          ),
        ),
        chipTheme: base.chipTheme.copyWith(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          side: const BorderSide(color: Color(0xFF2A3040)),
        ),
        dividerTheme: const DividerThemeData(color: Color(0xFF252A38), thickness: 1),
        listTileTheme: const ListTileThemeData(
          iconColor: Color(0xFF9AA0B4),
          contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 4),
        ),
        floatingActionButtonTheme: FloatingActionButtonThemeData(
          backgroundColor: const Color(0xFF9AA7FF),
          foregroundColor: const Color(0xFF10163A),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        ),
        snackBarTheme: const SnackBarThemeData(
          backgroundColor: Color(0xFF232836),
          contentTextStyle: TextStyle(color: Color(0xFFE8EAF2)),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(12))),
          behavior: SnackBarBehavior.floating,
        ),
        dataTableTheme: const DataTableThemeData(
          headingTextStyle: TextStyle(
            color: Color(0xFF9AA0B4),
            fontWeight: FontWeight.w600,
            fontSize: 12,
          ),
          dataTextStyle: TextStyle(color: Color(0xFFE8EAF2), fontSize: 13),
          dividerThickness: 1,
        ),
      ),
      home: const HomeShell(),
    );
  }
}

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _index = 0;

  static const _destinations = [
    NavigationDestination(
      icon: Icon(Icons.dashboard_outlined),
      selectedIcon: Icon(Icons.dashboard_rounded),
      label: 'Dashboard',
    ),
    NavigationDestination(
      icon: Icon(Icons.account_balance_wallet_outlined),
      selectedIcon: Icon(Icons.account_balance_wallet_rounded),
      label: 'Payroll',
    ),
    NavigationDestination(
      icon: Icon(Icons.people_outline_rounded),
      selectedIcon: Icon(Icons.people_rounded),
      label: 'Employees',
    ),
    NavigationDestination(
      icon: Icon(Icons.settings_outlined),
      selectedIcon: Icon(Icons.settings_rounded),
      label: 'Settings',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final screens = [
      DashboardScreen(onOpenPayroll: () => setState(() => _index = 1)),
      const PayrollScreen(),
      const EmployeesScreen(),
      const SettingsScreen(),
    ];

    final width = MediaQuery.sizeOf(context).width;
    final useRail = width >= 900;

    final content = Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF0D0F14), Color(0xFF121621), Color(0xFF0F1218)],
        ),
      ),
      child: IndexedStack(index: _index, children: screens),
    );

    if (useRail) {
      return Scaffold(
        body: Row(
          children: [
            NavigationRail(
              selectedIndex: _index,
              onDestinationSelected: (i) => setState(() => _index = i),
              labelType: NavigationRailLabelType.all,
              leading: Padding(
                padding: const EdgeInsets.only(top: 20, bottom: 24),
                child: Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                      colors: [Color(0xFF7C8CFF), Color(0xFF7DD9C4)],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                    borderRadius: BorderRadius.circular(14),
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFF7C8CFF).withValues(alpha: 0.35),
                        blurRadius: 18,
                        offset: const Offset(0, 6),
                      ),
                    ],
                  ),
                  child: const Icon(Icons.apartment_rounded, color: Color(0xFF0D0F14)),
                ),
              ),
              destinations: const [
                NavigationRailDestination(
                  icon: Icon(Icons.dashboard_outlined),
                  selectedIcon: Icon(Icons.dashboard_rounded),
                  label: Text('Dashboard'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.account_balance_wallet_outlined),
                  selectedIcon: Icon(Icons.account_balance_wallet_rounded),
                  label: Text('Payroll'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.people_outline_rounded),
                  selectedIcon: Icon(Icons.people_rounded),
                  label: Text('Employees'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.settings_outlined),
                  selectedIcon: Icon(Icons.settings_rounded),
                  label: Text('Settings'),
                ),
              ],
            ),
            const VerticalDivider(width: 1),
            Expanded(child: content),
          ],
        ),
      );
    }

    return Scaffold(
      body: content,
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: _destinations,
      ),
    );
  }
}
