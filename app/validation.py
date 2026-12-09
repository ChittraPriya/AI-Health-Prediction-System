"""Input validation for patient records.

validate_patient() checks every field and collects *all* errors at once, so the
user sees every problem with a record in a single pass rather than one at a time.
"""

import math
import re
from datetime import date

NAME_PATTERN = re.compile(r"^[A-Za-z][A-Za-z .'\-]{1,99}$")

# local-part @ domain . tld  (tld = at least 2 letters)
EMAIL_PATTERN = re.compile(
    r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}$"
)

# dd/mm/yyyy. The same separator must be used twice; '.' and '-' are accepted
# as alternatives to '/' and normalised, so 28.01.1960 is read as 28/01/1960.
DATE_PATTERN = re.compile(r"^(\d{2})([/.\-])(\d{2})\2(\d{4})$")

NUMBER_PATTERN = re.compile(r"^\d+(\.\d+)?$")

# field -> (label, unit, minimum, maximum): physiologically plausible limits,
# wide enough to allow abnormal results but catch typing mistakes.
LAB_FIELDS = {
    "glucose": ("Glucose", "mg/dL", 10, 1000),
    "haemoglobin": ("Haemoglobin", "g/dL", 1, 25),
    "cholesterol": ("Cholesterol", "mg/dL", 50, 1000),
}


def parse_dob(raw: str) -> tuple[date | None, str | None]:
    """Parse a dd/mm/yyyy string. Returns (date, None) or (None, error message)."""
    match = DATE_PATTERN.match(raw)
    if not match:
        return None, "Date of birth must be in dd/mm/yyyy format."

    day, _sep, month, year = match.groups()
    try:
        dob = date(int(year), int(month), int(day))
    except ValueError:
        return None, f"{raw} is not a real calendar date."

    if dob > date.today():
        return None, "Date of birth cannot be in the future."
    if dob.year < 1900:
        return None, "Date of birth must be after 1900."
    return dob, None


def parse_lab_value(field: str, raw: str) -> tuple[float | None, str | None]:
    label, unit, minimum, maximum = LAB_FIELDS[field]
    if not raw:
        return None, f"{label} is required."
    if not NUMBER_PATTERN.match(raw):
        return None, f"{label} must be a positive number."

    value = float(raw)
    if math.isnan(value) or not minimum <= value <= maximum:
        return None, f"{label} must be between {minimum} and {maximum} {unit}."
    return value, None


def validate_patient(data: dict) -> tuple[dict, dict]:
    """Validate raw form/JSON input.

    Returns (cleaned, errors). `errors` maps field name -> message and is empty
    when the input is valid; `cleaned` then holds typed, normalised values.
    """
    errors: dict[str, str] = {}
    cleaned: dict = {}

    def text(field: str) -> str:
        value = data.get(field)
        return " ".join(str(value).split()) if value is not None else ""

    full_name = text("full_name")
    if not full_name:
        errors["full_name"] = "Full name is required."
    elif not NAME_PATTERN.match(full_name):
        errors["full_name"] = (
            "Full name must be 2-100 characters: letters, spaces, apostrophes, "
            "dots or hyphens."
        )
    else:
        cleaned["full_name"] = full_name

    dob_raw = text("date_of_birth")
    if not dob_raw:
        errors["date_of_birth"] = "Date of birth is required."
    else:
        dob, error = parse_dob(dob_raw)
        if error:
            errors["date_of_birth"] = error
        else:
            cleaned["date_of_birth"] = dob

    email = text("email")
    if not email:
        errors["email"] = "Email address is required."
    elif not EMAIL_PATTERN.match(email):
        errors["email"] = f"'{email}' is not a valid email address."
    else:
        cleaned["email"] = email

    for field in LAB_FIELDS:
        value, error = parse_lab_value(field, text(field))
        if error:
            errors[field] = error
        else:
            cleaned[field] = value

    return cleaned, errors


def calculate_age(dob: date, today: date | None = None) -> int:
    today = today or date.today()
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
