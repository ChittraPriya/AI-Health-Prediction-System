CREATE TABLE IF NOT EXISTS patients (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name       TEXT    NOT NULL,
    date_of_birth   TEXT    NOT NULL,          -- stored as ISO yyyy-mm-dd
    email           TEXT    NOT NULL,
    glucose         REAL    NOT NULL,          -- mg/dL
    haemoglobin     REAL    NOT NULL,          -- g/dL
    cholesterol     REAL    NOT NULL,          -- mg/dL
    risk_level      TEXT,                      -- Low / Moderate / High
    remarks         TEXT,                      -- AI-generated remarks
    remarks_source  TEXT,                      -- which engine produced the remarks
    created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Safety net against duplicate patients (same name, date of birth and email).
CREATE UNIQUE INDEX IF NOT EXISTS ux_patients_identity
    ON patients (lower(full_name), date_of_birth, lower(email));
