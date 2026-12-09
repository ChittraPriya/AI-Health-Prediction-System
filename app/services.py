"""Business logic shared by the web UI and the JSON API.

Each operation runs: validate -> check duplicates -> call AI -> persist.
"""

import sqlite3
from datetime import date

from . import repository
from .ai_service import predict_health_risk
from .validation import calculate_age, validate_patient

# Fields whose change affects the AI prediction.
PREDICTION_INPUTS = ("date_of_birth", "glucose", "haemoglobin", "cholesterol")


class PatientValidationError(Exception):
    def __init__(self, errors: dict[str, str]):
        super().__init__("Invalid patient data")
        self.errors = errors


class PatientNotFoundError(Exception):
    pass


def _validate(data: dict, exclude_id: int | None = None) -> dict:
    cleaned, errors = validate_patient(data)
    if errors:
        raise PatientValidationError(errors)

    duplicate = repository.find_duplicate(
        cleaned["full_name"], cleaned["date_of_birth"], cleaned["email"], exclude_id
    )
    if duplicate:
        raise PatientValidationError({
            "__all__": (
                f"Duplicate record: {duplicate['full_name']} with the same date of "
                f"birth and email already exists (record #{duplicate['id']})."
            )
        })
    return cleaned


def _apply_prediction(patient: dict) -> None:
    prediction = predict_health_risk(
        calculate_age(patient["date_of_birth"]),
        patient["glucose"], patient["haemoglobin"], patient["cholesterol"],
    )
    patient["risk_level"] = prediction.risk_level
    patient["remarks"] = prediction.remarks
    patient["remarks_source"] = prediction.source


def _save(save_fn, *args) -> int | None:
    """Run an insert/update, turning the unique-index error into a validation error."""
    try:
        return save_fn(*args)
    except sqlite3.IntegrityError as exc:
        raise PatientValidationError({"__all__": "Duplicate record."}) from exc


def get_patient_or_raise(patient_id: int) -> sqlite3.Row:
    row = repository.get_patient(patient_id)
    if row is None:
        raise PatientNotFoundError(patient_id)
    return row


def create_patient(data: dict) -> int:
    patient = _validate(data)
    _apply_prediction(patient)
    return _save(repository.insert_patient, patient)


def update_patient(patient_id: int, data: dict) -> None:
    existing = get_patient_or_raise(patient_id)
    patient = _validate(data, exclude_id=patient_id)

    previous = {
        "date_of_birth": date.fromisoformat(existing["date_of_birth"]),
        "glucose": existing["glucose"],
        "haemoglobin": existing["haemoglobin"],
        "cholesterol": existing["cholesterol"],
    }
    if any(patient[field] != previous[field] for field in PREDICTION_INPUTS):
        _apply_prediction(patient)
    else:
        # Only name/email changed: keep the existing prediction, no AI call needed.
        for field in ("risk_level", "remarks", "remarks_source"):
            patient[field] = existing[field]

    _save(repository.update_patient, patient_id, patient)


def regenerate_remarks(patient_id: int) -> None:
    existing = get_patient_or_raise(patient_id)
    patient = dict(existing)
    patient["date_of_birth"] = date.fromisoformat(existing["date_of_birth"])
    _apply_prediction(patient)
    repository.update_patient(patient_id, patient)


def delete_patient(patient_id: int) -> None:
    if not repository.delete_patient(patient_id):
        raise PatientNotFoundError(patient_id)


def to_display_dict(row: sqlite3.Row) -> dict:
    """Row -> dict with the date of birth in dd/mm/yyyy and the age calculated."""
    patient = dict(row)
    dob = date.fromisoformat(row["date_of_birth"])
    patient["date_of_birth"] = dob.strftime("%d/%m/%Y")
    patient["age"] = calculate_age(dob)
    return patient
