/**
 * Synthetic loan applicant dataset generator.
 * Produces realistic financial profiles with correlated risk labels.
 */

import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, '..', 'data');
const RECORD_COUNT = 1200;

const FEATURES = [
  'income',
  'creditScore',
  'loanAmount',
  'loanTerm',
  'employmentLength',
  'debtToIncomeRatio',
];

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function randomInt(min, max) {
  return Math.floor(randomBetween(min, max + 1));
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function round(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function computeRiskScore(profile) {
  const { income, creditScore, loanAmount, loanTerm, employmentLength, debtToIncomeRatio } =
    profile;

  const loanToIncome = loanAmount / Math.max(income, 1);
  const monthlyPayment = loanAmount / Math.max(loanTerm, 1);
  const paymentToIncome = (monthlyPayment * 12) / Math.max(income, 1);

  let score = 0;

  if (creditScore < 580) score += 35;
  else if (creditScore < 670) score += 22;
  else if (creditScore < 740) score += 10;
  else score += 2;

  if (debtToIncomeRatio > 0.5) score += 30;
  else if (debtToIncomeRatio > 0.36) score += 18;
  else if (debtToIncomeRatio > 0.28) score += 8;

  if (loanToIncome > 5) score += 20;
  else if (loanToIncome > 3) score += 12;
  else if (loanToIncome > 1.5) score += 5;

  if (employmentLength < 1) score += 15;
  else if (employmentLength < 2) score += 8;
  else if (employmentLength < 5) score += 3;

  if (paymentToIncome > 0.4) score += 12;
  else if (paymentToIncome > 0.25) score += 6;

  if (income < 25000) score += 10;
  else if (income < 45000) score += 4;

  if (loanTerm > 60) score += 4;

  return score + randomBetween(-5, 5);
}

function scoreToRiskStatus(score) {
  if (score >= 55) return 'High';
  if (score >= 30) return 'Medium';
  return 'Low';
}

function generateRecord(id) {
  const income = round(randomBetween(22000, 180000));
  const creditScore = randomInt(520, 820);
  const loanAmount = round(randomBetween(5000, Math.min(income * 6, 350000)));
  const loanTerm = [12, 24, 36, 48, 60, 72, 84][randomInt(0, 6)];
  const employmentLength = round(randomBetween(0.2, 25), 1);

  const baseDti = randomBetween(0.08, 0.65);
  const creditAdjustment = (740 - creditScore) / 7400;
  const debtToIncomeRatio = round(clamp(baseDti + creditAdjustment, 0.05, 0.75));

  const profile = {
    id,
    income,
    creditScore,
    loanAmount,
    loanTerm,
    employmentLength,
    debtToIncomeRatio,
  };

  const riskScore = computeRiskScore(profile);
  profile.riskStatus = scoreToRiskStatus(riskScore);

  return profile;
}

function toCsv(records) {
  const headers = [...FEATURES, 'riskStatus'];
  const lines = [headers.join(',')];

  for (const record of records) {
    lines.push(headers.map((h) => record[h]).join(','));
  }

  return lines.join('\n');
}

function main() {
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }

  const records = Array.from({ length: RECORD_COUNT }, (_, i) => generateRecord(i + 1));

  const distribution = records.reduce(
    (acc, r) => {
      acc[r.riskStatus] = (acc[r.riskStatus] || 0) + 1;
      return acc;
    },
    {}
  );

  const jsonPath = join(DATA_DIR, 'loan_applicants.json');
  const csvPath = join(DATA_DIR, 'loan_applicants.csv');

  writeFileSync(jsonPath, JSON.stringify(records, null, 2));
  writeFileSync(csvPath, toCsv(records));

  console.log(`Generated ${RECORD_COUNT} synthetic loan records.`);
  console.log(`  JSON: ${jsonPath}`);
  console.log(`  CSV:  ${csvPath}`);
  console.log('Risk distribution:', distribution);
}

main();