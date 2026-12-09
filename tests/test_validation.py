from datetime import date

import pytest

from app.validation import calculate_age, validate_patient


def record(name, dob, email, glucose, hb, chol):
    return {"full_name": name, "date_of_birth": dob, "email": email,
            "glucose": glucose, "haemoglobin": hb, "cholesterol": chol}


# The 10 test entries from the assignment, exactly as given.
ASSIGNMENT_RECORDS = [
    record("Robyn Pears", "28.01.1960", "robyn@gmail.com", "232", "13.5", "180"),
    record("John Hunter", "10.12.1990", "hunter@gmail", "94", "15", "200"),
    record("Darryl Tim", "12.11.1993", "timd@smh.com.au", "240", "18.6", "326"),
    record("Peter Larry", "31.11.2001", "Larry@hotmail.com", "88", "11.5", "165"),
    record("Sam Kerr", "09.12.2006", "sam@news.com.au", "198", "8.9", "192"),
    record("Robyn Pears", "28.01.1960", "robyn@gmail.com", "232", "13.5", "180"),
    record("Madison XI", "12.09.1998", "madison@hotmail.com", "85", "7.6", "163"),
    record("Kris Wu", "19.10.2030", "Kris.wu.gmail.com", "79", "16.5", "197"),
    record("Tenille Singh", "30.11.1991", "Tenille@yahoo.com", "101", "15", "310"),
    record("Prem Kumar", "28.04.1990", "prem@telstra.com", "155", "12.5", "265"),
]

# Field-level errors expected per test number (duplicate #6 is caught by the service).
EXPECTED_FIELD_ERRORS = {
    1: set(), 2: {"email"}, 3: set(), 4: {"date_of_birth"}, 5: set(),
    6: set(), 7: set(), 8: {"date_of_birth", "email"}, 9: set(), 10: set(),
}


@pytest.mark.parametrize("number", range(1, 11))
def test_assignment_records(number):
    _cleaned, errors = validate_patient(ASSIGNMENT_RECORDS[number - 1])
    assert set(errors) == EXPECTED_FIELD_ERRORS[number]


def test_error_messages_explain_the_problem():
    _, errors = validate_patient(ASSIGNMENT_RECORDS[3])  # 31 November
    assert "not a real calendar date" in errors["date_of_birth"]
    _, errors = validate_patient(ASSIGNMENT_RECORDS[7])  # 2030, no @
    assert "future" in errors["date_of_birth"]
    assert "not a valid email" in errors["email"]


@pytest.mark.parametrize("dob", ["28/01/1960", "28.01.1960", "28-01-1960"])
def test_accepted_date_separators(dob):
    cleaned, errors = validate_patient(record("A Person", dob, "a@b.com", "90", "14", "180"))
    assert not errors
    assert cleaned["date_of_birth"] == date(1960, 1, 28)


@pytest.mark.parametrize("dob", ["1960-01-28", "28/1/1960", "28/01.1960", "abc", "29/02/2023"])
def test_rejected_dates(dob):
    _, errors = validate_patient(record("A Person", dob, "a@b.com", "90", "14", "180"))
    assert "date_of_birth" in errors


@pytest.mark.parametrize("value", ["abc", "-5", "12,5", "", "5000", "1e3"])
def test_rejected_lab_values(value):
    _, errors = validate_patient(record("A Person", "01/01/1990", "a@b.com", value, "14", "180"))
    assert "glucose" in errors


def test_missing_fields_all_reported():
    _, errors = validate_patient({})
    assert set(errors) == {"full_name", "date_of_birth", "email",
                           "glucose", "haemoglobin", "cholesterol"}


def test_calculate_age():
    assert calculate_age(date(1990, 4, 28), today=date(2026, 4, 27)) == 35
    assert calculate_age(date(1990, 4, 28), today=date(2026, 4, 28)) == 36
