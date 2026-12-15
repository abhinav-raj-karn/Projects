# Company App (v1 — single-device, payroll-first)

A real installable company management app (Flutter) focused on payroll. Designed to replace manual salary registers while keeping the paper register as backup. Built to be extended into a full company system and to gain multi-device sync later.

## What v1 does

- **Employees**: add/edit/deactivate employees (code, name, role, phone, monthly salary, join date, notes).
- **Monthly payroll**: generate a month's salary rows for all active employees (snapshots base salary). View by month.
- **Payments**: record full or partial payments (amount, date, cash/bank/other, note/reference like register page no.). Supports advances/multiple payments.
- **Amount left to give**: calculated as `due - sum(payments)` (never hand-edited). Status auto-updates: Unpaid / Partial / Paid.
- **Dashboard**: month totals (due / paid / remaining) and the "still to pay" list.
- **Employee ledger**: per-employee month-by-month history (register-like view) with totals.
- **Export/backup**: export a month as CSV (share/print as register copy) and manual DB backup/restore. Data stored locally in SQLite.

Currency: INR (₹). Salary cycle: monthly (calendar month, `YYYY-MM`).

## Tech

- Flutter (Dart) — real app for Linux, Windows, Android (iOS possible from same code).
- Local SQLite (`sqflite` + `sqflite_common_ffi` on desktop). Money stored as integer paise.

## Run

Install the Flutter SDK, then from this folder:

```bash
cd /home/calm/Work/projects/company_app
flutter pub get
flutter run -d linux      # or windows / chrome-not-supported (not a web app) / an android device
```

Build releases:

```bash
flutter build linux
flutter build windows
flutter build apk
```

> Note: Flutter was not installed on the machine when this was scaffolded, so `flutter pub get` / build has not been run here yet.

## Data model (sync-ready)

- `employees` — id (uuid), employee_code (unique), full_name, phone, role_title, base_salary_paise, join_date, status, notes, timestamps.
- `salary_periods` — id (uuid), employee_id, period_month (YYYY-MM, unique per employee), due_paise (snapshot), status, notes, timestamps.
- `payments` — id (uuid), salary_period_id, employee_id, amount_paise, paid_at, method, reference_note, created_at.

`remaining = due_paise - sum(payments.amount_paise)` (computed). Payments are append-only records.

## Planned (v2+)

- Multi-user roles (admin/manager/viewer) + audit log.
- Multi-device sync (self-hosted server as source of truth, local offline DB per device) — the UUID/timestamp schema is chosen to support this.
- More modules: attendance, leave, expenses, documents — sharing the same employee/company core.

## Project layout

```
lib/
  main.dart
  app.dart
  data/
    app_database.dart      # SQLite open + migrations
    models.dart
    daos/
      employee_dao.dart
      payroll_dao.dart
  features/
    dashboard/
    employees/
    payroll/
    ledger/
    reports_export/
    settings_backup/
  utils/
  widgets/
```
