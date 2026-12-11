# CliniPulse AI: Health Prediction System

A Python web application that stores patient blood test results and uses the
**Google Gemini API** to predict possible health conditions or disease risks.
The prediction is shown in the **Remarks** column.

- **Backend:** Python 3, Flask, SQLite
- **Frontend:** Jinja templates, Bootstrap 5
- **AI:** Google Gemini `generateContent` REST API with a JSON response schema

## Features

| Requirement | Implementation |
|---|---|
| CRUD | Add, list/search, edit and delete records in the web UI, plus a JSON REST API (`/api/patients`) |
| User interface | Dashboard with stat tiles, a risk distribution bar and abnormal-value meters. The records table has live search, a risk filter, sortable columns, lab values flagged against reference ranges and a patient detail panel. The form shows a live lab check, per-field errors and a loading overlay during the AI call. Includes dark mode and toast notifications |
| Data validation | Server-side checks in `app/validation.py` that report every error in a record at once, plus duplicate detection |
| Persistent storage | SQLite database at `instance/health.db`, with a unique index against duplicate patients |
| AI integration | `app/ai_service.py` sends age and blood test values to Gemini and stores the risk level and remarks |

## Project structure

```
app/
  __init__.py      Application factory: loads config, creates the DB, registers blueprints
  config.py        Settings read from environment variables / .env
  schema.sql       Table definition and the unique index used for duplicate detection
  db.py            One SQLite connection per request
  validation.py    Field validation (name, dd/mm/yyyy date, email, numeric lab ranges)
  repository.py    All SQL queries
  ai_service.py    Gemini API call, response parsing, rule-based fallback
  services.py      Business logic: validate -> duplicate check -> AI prediction -> save
  reference_ranges.py  Normal blood test ranges used to flag values in the UI
  views.py         Web UI routes and dashboard statistics
  api.py           JSON REST API routes
  templates/       base.html, _macros.html, index.html (dashboard), form.html (add/edit)
  static/          style.css, app.js (theme, toasts), records.js (table), form.js (live checks)
tests/             pytest suite, including the 10 assignment test records
run.py             Development server entry point
```

## Setup

Requires Python 3.10 or later.

```powershell
git clone https://github.com/ChittraPriya/AI-Health-Prediction-System.git
cd AI-Health-Prediction-System
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env          # macOS/Linux: cp .env.example .env
```

Open `.env` and set `GEMINI_API_KEY`. A free key is available at
<https://aistudio.google.com/apikey>. Then run:

```powershell
python run.py
```

Open <http://127.0.0.1:5000>.

Run the tests with `pytest`. They never call the real API.

## Validation rules

| Field | Rule |
|---|---|
| Full Name | Required, 2-100 characters: letters, spaces, `.`, `'`, `-` |
| Date of Birth | `dd/mm/yyyy` (`.` or `-` separators are also accepted and normalised, so `28.01.1960` works); must be a real calendar date, not in the future, and after 1900 |
| Email | Required, `name@domain.tld` format |
| Glucose | Numeric, 10-1000 mg/dL |
| Haemoglobin | Numeric, 1-25 g/dL |
| Cholesterol | Numeric, 50-1000 mg/dL |
| Duplicates | A record with the same name, date of birth and email (case-insensitive) is rejected |

The lab value limits are deliberately wide. They allow abnormal results but catch
typing mistakes such as `1500` for haemoglobin.

## Expected results for the assignment test data

| # | Patient | Result | Reason |
|---|---|---|---|
| 1 | Robyn Pears | Saved | High glucose (232), so high risk |
| 2 | John Hunter | **Rejected** | `hunter@gmail` has no domain extension (e.g. `.com`) |
| 3 | Darryl Tim | Saved | High glucose, haemoglobin and cholesterol |
| 4 | Peter Larry | **Rejected** | 31 November does not exist (November has 30 days) |
| 5 | Sam Kerr | Saved | High glucose and anaemia |
| 6 | Robyn Pears | **Rejected** | Duplicate of record 1 (same name, date of birth and email) |
| 7 | Madison XI | Saved | Severe anaemia (haemoglobin 7.6) |
| 8 | Kris Wu | **Rejected** | Date of birth 19/10/2030 is in the future, **and** `Kris.wu.gmail.com` has no `@` |
| 9 | Tenille Singh | Saved | Prediabetic glucose, high cholesterol |
| 10 | Prem Kumar | Saved | Diabetic-range glucose, high cholesterol |

## How the AI integration works

1. The form or JSON body is validated (`validation.validate_patient`).
2. `services._validate` checks for an existing duplicate.
3. `ai_service.predict_health_risk` calculates the patient's age and calls
   `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`:
   - The API key is sent in the `x-goog-api-key` header, never in the URL.
   - A system instruction asks for assessment against ADA, WHO and NCEP reference ranges.
   - `responseSchema` forces the reply to be JSON: `{"risk_level": "Low|Moderate|High", "remarks": "..."}`.
   - Only age and the three blood test values are sent. Name, date of birth and email never leave the server.
4. The response is parsed and checked. If the API key is missing, the request
   fails or times out (20 s), or the reply is malformed, a rule-based engine
   using the same reference ranges produces the remarks instead. The record is
   still saved, and the Remarks column shows which engine was used.
5. On edit, the AI is called again only if the date of birth or a blood test
   value changed. Changing only the name or email keeps the existing remarks.
   The ↻ button regenerates remarks on demand.

## REST API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/patients?q=` | List records (optional search) |
| POST | `/api/patients` | Create a record: `201`, or `422` with `{"errors": {...}}` |
| GET | `/api/patients/<id>` | Read one record |
| PUT | `/api/patients/<id>` | Update a record |
| DELETE | `/api/patients/<id>` | Delete a record: `204` |

Example:

```powershell
curl -X POST http://127.0.0.1:5000/api/patients -H "Content-Type: application/json" `
  -d '{\"full_name\":\"Prem Kumar\",\"date_of_birth\":\"28/04/1990\",\"email\":\"prem@telstra.com\",\"glucose\":\"155\",\"haemoglobin\":\"12.5\",\"cholesterol\":\"265\"}'
```

## Security notes

- Secrets are read from `.env`, which is git-ignored. Only `.env.example`, with empty values, is committed.
- All SQL uses parameterised queries.
- AI remarks support clinical decisions; they are not a diagnosis.
