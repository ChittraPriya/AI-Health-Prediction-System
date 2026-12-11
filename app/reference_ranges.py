"""Adult reference ranges used to flag blood test values in the UI."""

# field -> (label, unit, normal minimum, normal maximum)
NORMAL_RANGES = {
    "glucose": ("Glucose", "mg/dL", 70, 99),          # ADA fasting glucose
    "haemoglobin": ("Haemoglobin", "g/dL", 12, 17.5),  # WHO, non-sex-specific
    "cholesterol": ("Cholesterol", "mg/dL", 0, 199),   # NCEP desirable total cholesterol
}


def lab_status(field: str, value: float) -> str:
    """Return 'low', 'normal' or 'high' for a blood test value."""
    _label, _unit, minimum, maximum = NORMAL_RANGES[field]
    if value < minimum:
        return "low"
    if value > maximum:
        return "high"
    return "normal"


def range_text(field: str) -> str:
    _label, unit, minimum, maximum = NORMAL_RANGES[field]
    if minimum == 0:
        return f"< {maximum + 1:g} {unit}"
    return f"{minimum:g}–{maximum:g} {unit}"
