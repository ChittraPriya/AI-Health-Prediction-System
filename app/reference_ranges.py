"""Adult reference ranges used to flag blood test values in the UI."""

# field -> (label, unit, normal minimum, normal maximum)
NORMAL_RANGES = {
    "glucose": ("Glucose", "mg/dL", 70, 99),          # ADA fasting glucose
    "haemoglobin": ("Haemoglobin", "g/dL", 12, 17.5),  # WHO, non-sex-specific
    "cholesterol": ("Cholesterol", "mg/dL", 0, 199),   # NCEP desirable total cholesterol
}


# field -> (scale start, scale end) for the range bar in the patient popup
DISPLAY_SCALE = {
    "glucose": (40, 300),
    "haemoglobin": (5, 21),
    "cholesterol": (100, 350),
}


def range_position(field: str, value: float) -> dict:
    """Percent positions for drawing a range bar: the normal band and the value marker."""
    start, end = DISPLAY_SCALE[field]
    _label, _unit, minimum, maximum = NORMAL_RANGES[field]

    def pct(v: float) -> float:
        return round(max(0.0, min(100.0, (v - start) / (end - start) * 100)), 1)

    band_left = pct(max(minimum, start))
    return {"band_left": band_left, "band_width": pct(maximum) - band_left, "marker": pct(value)}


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
