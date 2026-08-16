import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = join(__dirname, 'loan_risk.db');

let db;

export function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf-8');
    db.exec(schema);
  }
  return db;
}

export function insertAssessment(record) {
  const stmt = getDb().prepare(`
    INSERT INTO risk_assessments (
      income, credit_score, loan_amount, loan_term, employment_length,
      debt_to_income, default_probability, risk_status, top_factors, suggestions
    ) VALUES (
      @income, @creditScore, @loanAmount, @loanTerm, @employmentLength,
      @debtToIncome, @defaultProbability, @riskStatus, @topFactors, @suggestions
    )
  `);

  return stmt.run({
    income: record.income,
    creditScore: record.creditScore,
    loanAmount: record.loanAmount,
    loanTerm: record.loanTerm,
    employmentLength: record.employmentLength,
    debtToIncome: record.debtToIncome ?? record.debtToIncomeRatio,
    defaultProbability: record.defaultProbability,
    riskStatus: record.riskStatus,
    topFactors: JSON.stringify(record.topFactors),
    suggestions: JSON.stringify(record.suggestions),
  });
}

export function getRecentAssessments(limit = 50) {
  const stmt = getDb().prepare(`
    SELECT
      id,
      income,
      credit_score AS creditScore,
      loan_amount AS loanAmount,
      loan_term AS loanTerm,
      employment_length AS employmentLength,
      debt_to_income AS debtToIncome,
      default_probability AS defaultProbability,
      risk_status AS riskStatus,
      top_factors AS topFactors,
      suggestions,
      created_at AS createdAt
    FROM risk_assessments
    ORDER BY created_at DESC
    LIMIT ?
  `);

  const rows = stmt.all(limit);
  return rows.map((row) => ({
    ...row,
    topFactors: JSON.parse(row.topFactors),
    suggestions: JSON.parse(row.suggestions),
  }));
}
