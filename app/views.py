"""Server-rendered web UI (Bootstrap + Jinja templates)."""

from flask import Blueprint, abort, flash, redirect, render_template, request, url_for

from . import repository, services
from .services import PatientNotFoundError, PatientValidationError

views_bp = Blueprint("views", __name__)

FORM_FIELDS = ("full_name", "date_of_birth", "email", "glucose", "haemoglobin", "cholesterol")


def _form_data() -> dict:
    return {field: request.form.get(field, "") for field in FORM_FIELDS}


@views_bp.get("/")
def index():
    search = request.args.get("q", "").strip()
    patients = [services.to_display_dict(row) for row in repository.list_patients(search)]
    return render_template("index.html", patients=patients, search=search)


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
            flash(f"Record #{patient_id} for {form['full_name'].strip()} was created.", "success")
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
            flash(f"Record #{patient_id} was updated.", "success")
            return redirect(url_for("views.index"))
    return render_template("form.html", form=form, errors=errors, patient_id=patient_id)


@views_bp.post("/patients/<int:patient_id>/delete")
def delete(patient_id: int):
    try:
        services.delete_patient(patient_id)
    except PatientNotFoundError:
        abort(404)
    flash(f"Record #{patient_id} was deleted.", "success")
    return redirect(url_for("views.index"))


@views_bp.post("/patients/<int:patient_id>/remarks")
def regenerate(patient_id: int):
    try:
        services.regenerate_remarks(patient_id)
    except PatientNotFoundError:
        abort(404)
    flash(f"AI remarks for record #{patient_id} were regenerated.", "success")
    return redirect(url_for("views.index"))
