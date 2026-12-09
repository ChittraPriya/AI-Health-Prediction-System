"""AI health risk prediction.

Primary engine: Google Gemini REST API (generateContent) with a JSON response schema,
so the model must reply with {"risk_level": ..., "remarks": ...}.

Fallback engine: deterministic rules based on standard reference ranges. It is used
only when no API key is configured or the API call fails, so a record can still be
saved; the remarks are labelled with the engine that produced them.

Privacy: only age and the three blood test values are sent to the API, never the
patient's name, date of birth or email.
"""

import json
import logging
from dataclasses import dataclass

import requests
from flask import current_app

logger = logging.getLogger(__name__)

GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
RISK_LEVELS = ("Low", "Moderate", "High")
MAX_REMARKS_LENGTH = 600

SYSTEM_PROMPT = (
    "You are a clinical decision-support assistant. Given a patient's age and blood "
    "test results, assess the possible health conditions or disease risks using "
    "standard adult reference ranges (ADA for glucose, WHO for haemoglobin, NCEP/AHA "
    "for total cholesterol). Glucose sampling time is not specified; interpret it as "
    "fasting. Sex is not provided; use non-sex-specific haemoglobin ranges. Use only "
    "the values provided. Respond in plain clinical English."
)

RESPONSE_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "risk_level": {"type": "STRING", "enum": list(RISK_LEVELS)},
        "remarks": {
            "type": "STRING",
            "description": (
                "2-3 short sentences: the likely condition(s) or risk(s), citing the "
                "abnormal values, and one suggested follow-up."
            ),
        },
    },
    "required": ["risk_level", "remarks"],
}


@dataclass
class Prediction:
    risk_level: str
    remarks: str
    source: str


class AIServiceError(Exception):
    """Raised when the AI API cannot produce a usable prediction."""


def predict_health_risk(age: int, glucose: float, haemoglobin: float,
                        cholesterol: float) -> Prediction:
    """Predict health risk, using Gemini when available and rules otherwise."""
    api_key = current_app.config.get("GEMINI_API_KEY")
    if api_key:
        try:
            return _predict_with_gemini(api_key, age, glucose, haemoglobin, cholesterol)
        except AIServiceError as exc:
            logger.warning("Gemini prediction failed, using rule-based fallback: %s", exc)
            return _predict_with_rules(glucose, haemoglobin, cholesterol,
                                       reason="AI service unavailable")
    return _predict_with_rules(glucose, haemoglobin, cholesterol,
                               reason="no API key configured")


def _build_prompt(age: int, glucose: float, haemoglobin: float, cholesterol: float) -> str:
    return (
        f"Patient age: {age} years\n"
        f"Glucose: {glucose:g} mg/dL\n"
        f"Haemoglobin: {haemoglobin:g} g/dL\n"
        f"Total cholesterol: {cholesterol:g} mg/dL\n\n"
        "Predict the possible health condition or disease risk and give an overall "
        "risk level (Low, Moderate or High)."
    )


def _predict_with_gemini(api_key: str, age: int, glucose: float, haemoglobin: float,
                         cholesterol: float) -> Prediction:
    model = current_app.config["GEMINI_MODEL"]
    payload = {
        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": [{
            "role": "user",
            "parts": [{"text": _build_prompt(age, glucose, haemoglobin, cholesterol)}],
        }],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
            "responseSchema": RESPONSE_SCHEMA,
        },
    }

    try:
        response = requests.post(
            GEMINI_URL.format(model=model),
            headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
            json=payload,
            timeout=current_app.config["GEMINI_TIMEOUT_SECONDS"],
        )
    except requests.RequestException as exc:
        raise AIServiceError(f"request failed: {exc.__class__.__name__}") from exc

    if response.status_code != 200:
        raise AIServiceError(f"HTTP {response.status_code}: {response.text[:200]}")

    try:
        parts = response.json()["candidates"][0]["content"]["parts"]
        text = "".join(p.get("text", "") for p in parts if not p.get("thought"))
        result = json.loads(text)
    except (KeyError, IndexError, TypeError, ValueError) as exc:
        raise AIServiceError(f"unexpected response format: {exc}") from exc

    risk_level = str(result.get("risk_level", "")).strip().capitalize()
    remarks = " ".join(str(result.get("remarks", "")).split())
    if risk_level not in RISK_LEVELS or not remarks:
        raise AIServiceError(f"invalid prediction content: {result!r}")

    return Prediction(risk_level, remarks[:MAX_REMARKS_LENGTH], f"Gemini ({model})")


def _predict_with_rules(glucose: float, haemoglobin: float, cholesterol: float,
                        reason: str) -> Prediction:
    """Reference-range rules. Severity per finding: 1 = borderline, 2 = significant."""
    findings: list[tuple[int, str]] = []

    if glucose < 70:
        findings.append((2, f"glucose {glucose:g} mg/dL suggests hypoglycaemia"))
    elif glucose >= 126:
        findings.append((2, f"glucose {glucose:g} mg/dL is in the diabetic range"))
    elif glucose >= 100:
        findings.append((1, f"glucose {glucose:g} mg/dL is in the prediabetes range"))

    if haemoglobin < 8:
        findings.append((2, f"haemoglobin {haemoglobin:g} g/dL indicates severe anaemia"))
    elif haemoglobin < 12:
        findings.append((1, f"haemoglobin {haemoglobin:g} g/dL indicates anaemia"))
    elif haemoglobin > 18.5:
        findings.append((2, f"haemoglobin {haemoglobin:g} g/dL is high (possible polycythaemia)"))
    elif haemoglobin > 17.5:
        findings.append((1, f"haemoglobin {haemoglobin:g} g/dL is above normal"))

    if cholesterol >= 240:
        findings.append((2, f"cholesterol {cholesterol:g} mg/dL is high (cardiovascular risk)"))
    elif cholesterol >= 200:
        findings.append((1, f"cholesterol {cholesterol:g} mg/dL is borderline high"))

    source = f"Rule-based fallback ({reason})"
    if not findings:
        return Prediction("Low", "All blood test values are within normal reference "
                                 "ranges. Continue routine annual check-ups.", source)

    worst = max(severity for severity, _ in findings)
    risk_level = "High" if worst == 2 else "Moderate"
    summary = "; ".join(text for _, text in findings)
    remarks = f"{summary[0].upper()}{summary[1:]}. Recommend physician review and repeat testing."
    return Prediction(risk_level, remarks, source)
