"""Server-rendered web UI (Bootstrap + Jinja templates)."""

from flask import (Blueprint, abort, current_app, flash, redirect, render_template,
                   request, url_for)

from . import repository, services
from .ai_service import RISK_LEVELS
from .reference_ranges import NORMAL_RANGES, lab_status, range_position, range_text
from .services import PatientNotFoundError, PatientValidationError

views_bp = Blueprint("views", __name__)

FORM_FIELDS = ("full_name", "date_of_birth", "email", "glucose", "haemoglobin", "cholesterol")
LAB_FIELDS = tuple(NORMAL_RANGES)


@views_bp.app_context_processor
def inject_lab_helpers():
    return {"lab_status": lab_status, "range_text": range_text, "range_position": range_position,
            "NORMAL_RANGES": NORMAL_RANGES, "LAB_FIELDS": LAB_FIELDS,
            "ai_enabled": bool(current_app.config.get("GEMINI_API_KEY"))}


def _form_data() -> dict:
    return {field: request.form.get(field, "") for field in FORM_FIELDS}


FIELD_LABELS = {
    "full_name": "Name", "date_of_birth": "Date of birth", "email": "Email",
    "glucose": "Glucose", "haemoglobin": "Haemoglobin", "cholesterol": "Cholesterol",
}


def _notify(kind: str, patient: dict, detail: str = "", show_risk: bool = False) -> None:
    """Queue a toast notification for the next page.

    kind is one of created / updated / deleted / regenerated and picks the
    toast's title, icon and colour in base.html.
    """
    flash({
        "name": patient["full_name"],
        "id": patient["id"],
        "detail": detail,
        "risk": patient.get("risk_level") if show_risk else None,
        "source": (patient.get("remarks_source") or "").split(" (")[0] if show_risk else None,
    }, kind)


def _dashboard_stats(patients: list[dict]) -> dict:
    total = len(patients)
    counts = {level: 0 for level in RISK_LEVELS}
    for patient in patients:
        if patient["risk_level"] in counts:
            counts[patient["risk_level"]] += 1

    abnormal = {
        field: sum(lab_status(field, p[field]) != "normal" for p in patients)
        for field in LAB_FIELDS
    }
    return {
        "total": total,
        "counts": counts,
        "shares": {level: round(100 * n / total) if total else 0 for level, n in counts.items()},
        "abnormal": abnormal,
        "ai_generated": sum((p["remarks_source"] or "").startswith("Gemini") for p in patients),
    }


@views_bp.get("/")
def index():
    patients = [services.to_display_dict(row) for row in repository.list_patients()]
    return render_template("index.html", patients=patients, stats=_dashboard_stats(patients))


@views_bp.route("/patients/new", methods=["GET", "POST"])
def create():
    form, errors = {}, {}
    if request.method == "POST":
        form = _form_data()
        try:
            patient_id = services.create_patient(form)
        except PatientValidationError as exc:
            errors = exc.errors
        else:
            saved = dict(repository.get_patient(patient_id))
            _notify("created", saved, f"was created as record #{patient_id}.", show_risk=True)
            return redirect(url_for("views.index"))
    return render_template("form.html", form=form, errors=errors, patient_id=None)


@views_bp.route("/patients/<int:patient_id>/edit", methods=["GET", "POST"])
def edit(patient_id: int):
    try:
        existing = services.to_display_dict(services.get_patient_or_raise(patient_id))
    except PatientNotFoundError:
        abort(404)

    form, errors = existing, {}
    if request.method == "POST":
        form = _form_data()
        try:
            services.update_patient(patient_id, form)
        except PatientValidationError as exc:
            errors = exc.errors
        else:
            saved = services.to_display_dict(repository.get_patient(patient_id))
            changed = [label for field, label in FIELD_LABELS.items()
                       if str(saved[field]) != str(existing[field])]
            detail = (f"{', '.join(changed)} updated." if changed else "No changes were made.")
            ai_rerun = saved["remarks"] != existing["remarks"]
            _notify("updated", saved, detail, show_risk=ai_rerun)
            return redirect(url_for("views.index"))
    return render_template("form.html", form=form, errors=errors,
                           patient_id=patient_id, existing=existing)


@views_bp.post("/patients/<int:patient_id>/delete")
def delete(patient_id: int):
    try:
        patient = dict(services.get_patient_or_raise(patient_id))
        services.delete_patient(patient_id)
    except PatientNotFoundError:
        abort(404)
    _notify("deleted", patient, f"Record #{patient_id} was permanently removed.")
    return redirect(url_for("views.index"))


@views_bp.post("/patients/<int:patient_id>/remarks")
def regenerate(patient_id: int):
    try:
        services.regenerate_remarks(patient_id)
    except PatientNotFoundError:
        abort(404)
    _notify("regenerated", dict(repository.get_patient(patient_id)),
            "New AI remarks were generated.", show_risk=True)
    return redirect(url_for("views.index"))
