from unittest.mock import MagicMock, patch

import pytest

from app import repository, services
from app.ai_service import predict_health_risk
from tests.test_validation import ASSIGNMENT_RECORDS


def test_assignment_flow_through_api(client):
    """Enter the 10 assignment records through the API and check what is saved."""
    statuses = [client.post("/api/patients", json=r).status_code for r in ASSIGNMENT_RECORDS]
    # Rejected: #2 invalid email, #4 31 Nov, #6 duplicate of #1, #8 future DOB + email.
    assert statuses == [201, 422, 201, 422, 201, 422, 201, 422, 201, 201]

    duplicate = client.post("/api/patients", json=ASSIGNMENT_RECORDS[5]).get_json()
    assert "Duplicate record" in duplicate["errors"]["__all__"]

    patients = client.get("/api/patients").get_json()
    assert [p["full_name"] for p in patients] == [
        "Robyn Pears", "Darryl Tim", "Sam Kerr", "Madison XI", "Tenille Singh", "Prem Kumar"]
    assert all(p["remarks"] and p["risk_level"] for p in patients)
    assert patients[0]["date_of_birth"] == "28/01/1960"


def test_update_email_keeps_prediction(client):
    patient = client.post("/api/patients", json=ASSIGNMENT_RECORDS[0]).get_json()
    body = {**ASSIGNMENT_RECORDS[0], "email": "gokul@infocare.com"}

    with patch("app.services.predict_health_risk") as predict:
        response = client.put(f"/api/patients/{patient['id']}", json=body)
        predict.assert_not_called()  # only the email changed: no new AI call

    updated = response.get_json()
    assert updated["email"] == "gokul@infocare.com"
    assert updated["remarks"] == patient["remarks"]


def test_update_lab_value_regenerates_prediction(client):
    patient = client.post("/api/patients", json=ASSIGNMENT_RECORDS[0]).get_json()
    body = {**ASSIGNMENT_RECORDS[0], "glucose": "90"}
    updated = client.put(f"/api/patients/{patient['id']}", json=body).get_json()
    assert updated["risk_level"] == "Low"


def test_update_rejects_invalid_data(client):
    patient = client.post("/api/patients", json=ASSIGNMENT_RECORDS[0]).get_json()
    body = {**ASSIGNMENT_RECORDS[0], "email": "not-an-email"}
    assert client.put(f"/api/patients/{patient['id']}", json=body).status_code == 422


def test_delete(client):
    patient = client.post("/api/patients", json=ASSIGNMENT_RECORDS[0]).get_json()
    assert client.delete(f"/api/patients/{patient['id']}").status_code == 204
    assert client.get(f"/api/patients/{patient['id']}").status_code == 404
    assert client.delete(f"/api/patients/{patient['id']}").status_code == 404


def test_regenerate_remarks_endpoint(client):
    patient = client.post("/api/patients", json=ASSIGNMENT_RECORDS[0]).get_json()
    fresh = {"risk_level": "Moderate", "remarks": "New AI remarks.", "source": "Gemini (test)"}

    with patch("app.services.predict_health_risk", return_value=MagicMock(**fresh)):
        response = client.post(f"/api/patients/{patient['id']}/remarks")

    body = response.get_json()
    assert response.status_code == 200
    assert body["remarks"] == "New AI remarks." and body["risk_level"] == "Moderate"
    assert client.post("/api/patients/999/remarks").status_code == 404


def test_web_ui_crud(client):
    response = client.post("/patients/new", data=ASSIGNMENT_RECORDS[0], follow_redirects=True)
    assert b"Robyn Pears" in response.data and b"was created" in response.data

    response = client.post("/patients/new", data=ASSIGNMENT_RECORDS[1])
    assert b"not a valid email address" in response.data

    response = client.post("/patients/1/edit",
                           data={**ASSIGNMENT_RECORDS[0], "email": "gokul@infocare.com"},
                           follow_redirects=True)
    assert b"gokul@infocare.com" in response.data

    response = client.post("/patients/1/delete", follow_redirects=True)
    assert b"No patient records yet" in response.data


def test_rule_based_predictions(app):
    with app.app_context():
        assert predict_health_risk(60, 90, 14, 180).risk_level == "Low"
        assert predict_health_risk(32, 101, 15, 210).risk_level == "Moderate"
        high = predict_health_risk(66, 232, 13.5, 180)
        assert high.risk_level == "High" and "diabetic" in high.remarks
        assert high.source.startswith("Rule-based fallback")


def test_gemini_response_is_parsed(app):
    app.config["GEMINI_API_KEY"] = "test-key"
    fake = MagicMock(status_code=200)
    fake.json.return_value = {"candidates": [{"content": {"parts": [
        {"text": '{"risk_level": "High", "remarks": "Glucose 232 mg/dL suggests diabetes."}'}
    ]}}]}

    with app.app_context(), patch("app.ai_service.requests.post", return_value=fake) as post:
        prediction = predict_health_risk(66, 232, 13.5, 180)

    assert prediction.risk_level == "High"
    assert prediction.source.startswith("Gemini")
    sent = post.call_args.kwargs
    assert sent["headers"]["x-goog-api-key"] == "test-key"
    prompt = sent["json"]["contents"][0]["parts"][0]["text"]
    assert "232" in prompt and "@" not in prompt  # no personal data sent


def test_gemini_failure_falls_back_to_rules(app):
    app.config["GEMINI_API_KEY"] = "test-key"
    with app.app_context(), patch("app.ai_service.requests.post",
                                  return_value=MagicMock(status_code=503, text="busy")):
        prediction = predict_health_risk(66, 232, 13.5, 180)
    assert prediction.source == "Rule-based fallback (AI service unavailable)"


def test_unique_index_blocks_duplicates_case_insensitively(app):
    with app.app_context():
        services.create_patient(ASSIGNMENT_RECORDS[0])
        lower = {**ASSIGNMENT_RECORDS[0], "full_name": "robyn pears", "email": "ROBYN@gmail.com"}
        with pytest.raises(services.PatientValidationError) as exc_info:
            services.create_patient(lower)
        assert "Duplicate" in exc_info.value.errors["__all__"]
        assert len(repository.list_patients()) == 1
