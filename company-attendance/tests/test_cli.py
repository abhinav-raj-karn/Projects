from __future__ import annotations

from sqlalchemy import select

from attendance.cli import main
from attendance.db import make_engine, make_session_factory
from attendance.models import Employee
from attendance.security import verify_pin


def _isolate(tmp_path, monkeypatch):
    monkeypatch.setenv("ATTENDANCE_HOME", str(tmp_path))
    monkeypatch.setenv("ATTENDANCE_DB_URL", f"sqlite:///{tmp_path / 'cli.db'}")


def _employee(settings_home):
    from attendance.settings import load_settings

    factory = make_session_factory(make_engine(load_settings()))
    with factory() as session:
        return session.scalar(select(Employee).order_by(Employee.id.desc()))


def test_duplicate_code_is_a_clean_error_not_a_traceback(tmp_path, monkeypatch, capsys):
    _isolate(tmp_path, monkeypatch)

    assert main(["employee-add", "--code", "E1", "--name", "Asha"]) == 0
    assert main(["employee-add", "--code", "E1", "--name", "Someone"]) == 2

    err = capsys.readouterr().err
    assert "already exists" in err
    assert "employee-update" in err  # tells the operator what to do instead


def test_employee_update_changes_name_and_pin(tmp_path, monkeypatch, capsys):
    _isolate(tmp_path, monkeypatch)

    main(["employee-add", "--code", "E2", "--name", "Old Name", "--pin", "1111"])
    assert main(["employee-update", "--code", "E2", "--name", "New Name", "--pin", "9876"]) == 0

    emp = _employee(tmp_path)
    assert emp.name == "New Name"
    assert verify_pin("9876", emp.pin_hash)
    assert not verify_pin("1111", emp.pin_hash)


def test_employee_update_unknown_code_exits_2(tmp_path, monkeypatch, capsys):
    _isolate(tmp_path, monkeypatch)
    assert main(["employee-update", "--code", "NOPE", "--name", "X"]) == 2
    assert "No employee" in capsys.readouterr().err


def test_deactivate_employee(tmp_path, monkeypatch):
    _isolate(tmp_path, monkeypatch)
    main(["employee-add", "--code", "E3", "--name", "Leaver"])
    assert main(["employee-update", "--code", "E3", "--deactivate"]) == 0
    assert _employee(tmp_path).active is False
