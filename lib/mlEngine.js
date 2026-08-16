/**
 * Shared ML utilities: model loading, prediction, feature analysis, suggestions.
 */

import { readFileSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { DecisionTreeClassifier } from 'ml-cart';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const MODEL_PATH = join(__dirname, '..', 'data', 'model.json');

export const FEATURE_NAMES = [
  'income',
  'creditScore',
  'loanAmount',
  'loanTerm',
  'employmentLength',
  'debtToIncomeRatio',
];

export const FEATURE_LABELS = {
  income: 'Annual Income',
  creditScore: 'Credit Score',
  loanAmount: 'Loan Amount',
  loanTerm: 'Loan Term (months)',
  employmentLength: 'Employment Length (years)',
  debtToIncomeRatio: 'Debt-to-Income Ratio',
};

export const RISK_LABELS = ['Low', 'Medium', 'High'];

let cachedModel = null;

export function loadModel() {
  if (cachedModel) return cachedModel;

  if (!existsSync(MODEL_PATH)) {
    throw new Error(
      'Model not found. Run `npm run train-model` after generating data.'
    );
  }

  const saved = JSON.parse(readFileSync(MODEL_PATH, 'utf-8'));
  const tree = DecisionTreeClassifier.load(saved.tree);

  cachedModel = {
    tree,
    labelEncoder: saved.labelEncoder,
    featureNames: saved.featureNames,
    featureImportance: saved.featureImportance,
    metadata: saved.metadata,
  };

  return cachedModel;
}

export function vectorizeInput(input) {
  return FEATURE_NAMES.map((name) => Number(input[name]));
}

export function encodeRiskLabel(label) {
  const model = loadModel();
  const idx = model.labelEncoder.classes.indexOf(label);
  return idx >= 0 ? idx : 0;
}

export function decodeRiskLabel(index) {
  const model = loadModel();
  return model.labelEncoder.classes[index] ?? 'Medium';
}

/**
 * Estimate default probability from predicted class and feature profile.
 */
export function estimateDefaultProbability(riskStatus, input) {
  const baseMap = { Low: 12, Medium: 38, High: 72 };
  let prob = baseMap[riskStatus] ?? 38;

  const dti = Number(input.debtToIncomeRatio);
  const credit = Number(input.creditScore);
  const loanToIncome = Number(input.loanAmount) / Math.max(Number(input.income), 1);
  const employment = Number(input.employmentLength);

  if (dti > 0.5) prob += 12;
  else if (dti > 0.36) prob += 6;
  else if (dti < 0.2) prob -= 4;

  if (credit < 580) prob += 10;
  else if (credit < 670) prob += 5;
  else if (credit >= 740) prob -= 5;

  if (loanToIncome > 4) prob += 8;
  else if (loanToIncome < 1.5) prob -= 3;

  if (employment < 1) prob += 6;
  else if (employment >= 5) prob -= 3;

  return Math.round(Math.min(95, Math.max(3, prob)) * 10) / 10;
}

/**
 * Compute per-feature impact scores for visualization (heuristic + importance weights).
 */
export function computeFeatureImpacts(input) {
  const model = loadModel();
  const importance = model.featureImportance;

  const benchmarks = {
    income: 65000,
    creditScore: 700,
    loanAmount: 50000,
    loanTerm: 48,
    employmentLength: 4,
    debtToIncomeRatio: 0.32,
  };

  const direction = {
    income: -1,
    creditScore: -1,
    loanAmount: 1,
    loanTerm: 1,
    employmentLength: -1,
    debtToIncomeRatio: 1,
  };

  return FEATURE_NAMES.map((name, i) => {
    const value = Number(input[name]);
    const benchmark = benchmarks[name];
    const normalizedDelta =
      direction[name] * ((value - benchmark) / Math.max(benchmark, 1));

    const impact = Math.abs(normalizedDelta) * (importance[i] || 0.1) * 100;
    const signedImpact = normalizedDelta >= 0 ? impact : -impact;

    return {
      feature: name,
      label: FEATURE_LABELS[name],
      value,
      impact: Math.round(Math.abs(signedImpact) * 10) / 10,
      direction: signedImpact >= 0 ? 'increases_risk' : 'decreases_risk',
      weight: importance[i] ?? 0,
    };
  })
    .sort((a, b) => b.impact - a.impact)
    .slice(0, 5);
}

export function generateSuggestions(input, riskStatus, topFactors) {
  const suggestions = [];
  const dti = Number(input.debtToIncomeRatio);
  const credit = Number(input.creditScore);
  const loanToIncome = Number(input.loanAmount) / Math.max(Number(input.income), 1);
  const employment = Number(input.employmentLength);
  const loanTerm = Number(input.loanTerm);

  if (dti > 0.36) {
    suggestions.push(
      'Reduce outstanding debt or increase income to lower your debt-to-income ratio below 36%.'
    );
  }

  if (credit < 670) {
    suggestions.push(
      'Improve your credit score by paying bills on time and keeping credit utilization under 30%.'
    );
  }

  if (loanToIncome > 3) {
    suggestions.push(
      'Consider requesting a smaller loan amount relative to your annual income.'
    );
  }

  if (employment < 2) {
    suggestions.push(
      'Stable employment history strengthens your application—wait until you have 2+ years at your current job if possible.'
    );
  }

  if (loanTerm > 60) {
    suggestions.push(
      'Shorter loan terms reduce lender risk and may improve approval odds.'
    );
  }

  if (riskStatus === 'High') {
    suggestions.push(
      'Add a co-signer with strong credit, or provide collateral to offset perceived default risk.'
    );
  }

  if (riskStatus === 'Low' && suggestions.length === 0) {
    suggestions.push(
      'Your profile looks strong. Maintain current credit habits and consider pre-approval to lock favorable terms.'
    );
  }

  if (riskStatus !== 'Low') {
    const factorHints = topFactors
      .filter((f) => f.direction === 'increases_risk')
      .slice(0, 2)
      .map(
        (f) =>
          `Focus on improving ${f.label.toLowerCase()} (currently ${formatFeatureValue(f.feature, f.value)}).`
      );

    return [...new Set([...suggestions, ...factorHints])].slice(0, 5);
  }

  if (suggestions.length === 0) {
    suggestions.push(
      'Review the top risk factors above and address the highest-impact items before reapplying.'
    );
  }

  return suggestions.slice(0, 5);
}

function formatFeatureValue(feature, value) {
  if (feature === 'debtToIncomeRatio') return `${(value * 100).toFixed(1)}%`;
  if (feature === 'income' || feature === 'loanAmount') {
    return `$${Number(value).toLocaleString()}`;
  }
  if (feature === 'loanTerm') return `${value} months`;
  if (feature === 'employmentLength') return `${value} years`;
  return String(value);
}

export function predict(input) {
  const model = loadModel();
  const vector = vectorizeInput(input);
  const classIndex = model.tree.predict([vector])[0];
  const riskStatus = decodeRiskLabel(classIndex);
  const defaultProbability = estimateDefaultProbability(riskStatus, input);
  const topFactors = computeFeatureImpacts(input);
  const suggestions = generateSuggestions(input, riskStatus, topFactors);

  return {
    riskStatus,
    defaultProbability,
    topFactors,
    suggestions,
    modelVersion: model.metadata?.version ?? '1.0.0',
    trainedAt: model.metadata?.trainedAt ?? null,
  };
}

/**
 * Simple label encoder for string class names.
 */
export class LabelEncoder {
  constructor(classes = []) {
    this.classes = classes;
  }

  fit(labels) {
    this.classes = [...new Set(labels)].sort();
    return this;
  }

  transform(labels) {
    return labels.map((l) => this.classes.indexOf(l));
  }

  inverseTransform(indices) {
    return indices.map((i) => this.classes[i]);
  }

  toJSON() {
    return { classes: this.classes };
  }

  static fromJSON(data) {
    const encoder = new LabelEncoder();
    encoder.classes = data.classes;
    return encoder;
  }
}

/**
 * Extract split-based feature importance from trained tree.
 */
export function extractFeatureImportance(tree, featureCount) {
  const counts = new Array(featureCount).fill(0);

  function walk(node) {
    if (!node) return;

    if (typeof node.splitColumn === 'number' && node.splitColumn >= 0) {
      counts[node.splitColumn] += node.numberSamples ?? 1;
    }

    walk(node.left);
    walk(node.right);
  }

  walk(tree.root ?? tree);
  const total = counts.reduce((a, b) => a + b, 0) || 1;
  return counts.map((c) => Math.round((c / total) * 1000) / 1000);
}
