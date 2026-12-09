"""Data-access layer: all SQL for the patients table lives here."""

import sqlite3
from datetime import date

from .db import get_db

COLUMNS = (
    "full_name", "date_of_birth", "email",
    "glucose", "haemoglobin", "cholesterol",
    "risk_level", "remarks", "remarks_source",
)


def _to_row_values(patient: dict) -> list:
    values = []
    for column in COLUMNS:
        value = patient.get(column)
        values.append(value.isoformat() if isinstance(value, date) else value)
    return values


def list_patients(search: str = "") -> list[sqlite3.Row]:
    sql = "SELECT * FROM patients"
    params: list = []
    if search:
        sql += " WHERE full_name LIKE ? OR email LIKE ?"
        params = [f"%{search}%", f"%{search}%"]
    sql += " ORDER BY id"
    return get_db().execute(sql, params).fetchall()


def get_patient(patient_id: int) -> sqlite3.Row | None:
    return get_db().execute(
        "SELECT * FROM patients WHERE id = ?", (patient_id,)
    ).fetchone()


def find_duplicate(full_name: str, dob: date, email: str,
                   exclude_id: int | None = None) -> sqlite3.Row | None:
    """Find an existing patient with the same name, date of birth and email."""
    sql = (
        "SELECT * FROM patients WHERE lower(full_name) = lower(?) "
        "AND date_of_birth = ? AND lower(email) = lower(?)"
    )
    params: list = [full_name, dob.isoformat(), email]
    if exclude_id is not None:
        sql += " AND id != ?"
        params.append(exclude_id)
    return get_db().execute(sql, params).fetchone()


def insert_patient(patient: dict) -> int:
    db = get_db()
    placeholders = ", ".join("?" for _ in COLUMNS)
    cursor = db.execute(
        f"INSERT INTO patients ({', '.join(COLUMNS)}) VALUES ({placeholders})",
        _to_row_values(patient),
    )
    db.commit()
    return cursor.lastrowid


def update_patient(patient_id: int, patient: dict) -> None:
    db = get_db()
    assignments = ", ".join(f"{column} = ?" for column in COLUMNS)
    db.execute(
        f"UPDATE patients SET {assignments}, updated_at = datetime('now') WHERE id = ?",
        [*_to_row_values(patient), patient_id],
    )
    db.commit()


def delete_patient(patient_id: int) -> bool:
    db = get_db()
    cursor = db.execute("DELETE FROM patients WHERE id = ?", (patient_id,))
    db.commit()
    return cursor.rowcount > 0
