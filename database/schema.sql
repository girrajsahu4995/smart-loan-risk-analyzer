-- Smart Loan Risk Analyzer – SQLite schema

CREATE TABLE IF NOT EXISTS risk_assessments (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  income            REAL    NOT NULL,
  credit_score      INTEGER NOT NULL,
  loan_amount       REAL    NOT NULL,
  loan_term         INTEGER NOT NULL,
  employment_length REAL    NOT NULL,
  debt_to_income    REAL    NOT NULL,
  default_probability REAL  NOT NULL,
  risk_status       TEXT    NOT NULL CHECK (risk_status IN ('Low', 'Medium', 'High')),
  top_factors       TEXT    NOT NULL,
  suggestions       TEXT    NOT NULL,
  created_at        TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_assessments_created_at ON risk_assessments (created_at DESC);
