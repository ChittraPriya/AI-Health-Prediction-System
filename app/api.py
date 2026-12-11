"""JSON REST API for patient records.

GET    /api/patients          list all records (optional ?q= search)
POST   /api/patients          create a record (validates, calls the AI, saves)
GET    /api/patients/<id>     read one record
PUT    /api/patients/<id>     update a record
DELETE /api/patients/<id>     delete a record
POST   /api/patients/<id>/remarks   regenerate the AI remarks for a record
"""

from flask import Blueprint, jsonify, request

from . import repository, services
from .services import PatientNotFoundError, PatientValidationError

api_bp = Blueprint("api", __name__)


@api_bp.errorhandler(PatientValidationError)
def handle_validation_error(exc: PatientValidationError):
    return jsonify({"errors": exc.errors}), 422


@api_bp.errorhandler(PatientNotFoundError)
def handle_not_found(_exc: PatientNotFoundError):
    return jsonify({"error": "Patient not found"}), 404


def _json_body() -> dict:
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise PatientValidationError({"__all__": "Request body must be a JSON object."})
    return body


@api_bp.get("/patients")
def list_patients():
    search = request.args.get("q", "").strip()
    return jsonify([services.to_display_dict(r) for r in repository.list_patients(search)])


@api_bp.get("/patients/<int:patient_id>")
def get_patient(patient_id: int):
    return jsonify(services.to_display_dict(services.get_patient_or_raise(patient_id)))


@api_bp.post("/patients")
def create_patient():
    patient_id = services.create_patient(_json_body())
    return jsonify(services.to_display_dict(repository.get_patient(patient_id))), 201


@api_bp.put("/patients/<int:patient_id>")
def update_patient(patient_id: int):
    services.update_patient(patient_id, _json_body())
    return jsonify(services.to_display_dict(repository.get_patient(patient_id)))


@api_bp.delete("/patients/<int:patient_id>")
def delete_patient(patient_id: int):
    services.delete_patient(patient_id)
    return "", 204


@api_bp.post("/patients/<int:patient_id>/remarks")
def regenerate_remarks(patient_id: int):
    """Call the AI again for this record; the patient popup uses this to update in place."""
    services.regenerate_remarks(patient_id)
    return jsonify(services.to_display_dict(repository.get_patient(patient_id)))
