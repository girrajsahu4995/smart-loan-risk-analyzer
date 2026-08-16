import express from 'express';
import cors from 'cors';
import { existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { insertAssessment, getRecentAssessments } from './database/db.js';
import { predict, loadModel, MODEL_PATH } from './lib/mlEngine.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(join(__dirname, 'public')));

const VALIDATION_RULES = {
  income: { min: 10000, max: 500000, type: 'number' },
  creditScore: { min: 300, max: 850, type: 'integer' },
  loanAmount: { min: 1000, max: 500000, type: 'number' },
  loanTerm: { min: 6, max: 360, type: 'integer' },
  employmentLength: { min: 0, max: 50, type: 'number' },
  debtToIncomeRatio: { min: 0, max: 1, type: 'number' },
};

function validateInput(body) {
  const errors = [];

  for (const [field, rules] of Object.entries(VALIDATION_RULES)) {
    const value = body[field];

    if (value === undefined || value === null || value === '') {
      errors.push(`${field} is required`);
      continue;
    }

    const num = Number(value);
    if (Number.isNaN(num)) {
      errors.push(`${field} must be a number`);
      continue;
    }

    if (rules.type === 'integer' && !Number.isInteger(num)) {
      errors.push(`${field} must be an integer`);
    }

    if (num < rules.min || num > rules.max) {
      errors.push(`${field} must be between ${rules.min} and ${rules.max}`);
    }
  }

  return errors;
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    modelLoaded: existsSync(MODEL_PATH),
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/predict', (req, res) => {
  try {
    const errors = validateInput(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ error: 'Validation failed', details: errors });
    }

    const input = {
      income: Number(req.body.income),
      creditScore: Number(req.body.creditScore),
      loanAmount: Number(req.body.loanAmount),
      loanTerm: Number(req.body.loanTerm),
      employmentLength: Number(req.body.employmentLength),
      debtToIncomeRatio: Number(req.body.debtToIncomeRatio),
    };

    loadModel();
    const result = predict(input);

    insertAssessment({
      ...input,
      defaultProbability: result.defaultProbability,
      riskStatus: result.riskStatus,
      topFactors: result.topFactors,
      suggestions: result.suggestions,
    });

    return res.json({
      input,
      ...result,
    });
  } catch (err) {
    console.error('Prediction error:', err);
    const status = err.message.includes('Model not found') ? 503 : 500;
    return res.status(status).json({
      error: err.message || 'Prediction failed',
    });
  }
});

app.get('/api/history', (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const history = getRecentAssessments(limit);
    return res.json({ count: history.length, records: history });
  } catch (err) {
    console.error('History error:', err);
    return res.status(500).json({ error: 'Failed to fetch history' });
  }
});

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.listen(PORT, () => {
  console.log(`Smart Loan Risk Analyzer running at http://localhost:${PORT}`);

  if (!existsSync(MODEL_PATH)) {
    console.warn('Warning: model.json not found. Run `npm run setup` before predicting.');
  } else {
    try {
      loadModel();
      console.log('ML model loaded successfully.');
    } catch (err) {
      console.warn('Warning: could not load model:', err.message);
    }
  }
});