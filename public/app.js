/**
 * Smart Loan Risk Analyzer – Frontend Application
 */

import { drawGauge, drawFactorChart, refreshCharts } from './chart.js';

const TOTAL_STEPS = 4;

// Live Server (port 5500) serves static files only — API runs on Express (port 3000)
function getApiBase() {
  const { hostname, port, protocol } = window.location;
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
  if (isLocal && port && port !== '3000') {
    return `${protocol}//${hostname}:3000`;
  }
  return '';
}

const API_BASE = getApiBase();

const form = document.getElementById('assessmentForm');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const submitBtn = document.getElementById('submitBtn');
const stepIndicator = document.getElementById('stepIndicator');
const reviewSummary = document.getElementById('reviewSummary');
const themeToggle = document.getElementById('themeToggle');
const refreshHistoryBtn = document.getElementById('refreshHistory');
const historyBody = document.getElementById('historyBody');
const resultsPlaceholder = document.getElementById('resultsPlaceholder');
const resultsContent = document.getElementById('resultsContent');
const probabilityValue = document.getElementById('probabilityValue');
const riskBadge = document.getElementById('riskBadge');
const riskStatusText = document.getElementById('riskStatusText');
const suggestionsList = document.getElementById('suggestionsList');
const gaugeCanvas = document.getElementById('gaugeCanvas');
const factorChart = document.getElementById('factorChart');
const toast = document.getElementById('toast');

let currentStep = 1;

const FIELD_RULES = {
  income: { min: 10000, max: 500000, label: 'Annual Income' },
  employmentLength: { min: 0, max: 50, label: 'Employment Length' },
  creditScore: { min: 300, max: 850, label: 'Credit Score', integer: true },
  debtToIncomeRatio: { min: 0, max: 1, label: 'Debt-to-Income Ratio' },
  loanAmount: { min: 1000, max: 500000, label: 'Loan Amount' },
  loanTerm: { min: 6, max: 360, label: 'Loan Term', integer: true },
};

const STEP_FIELDS = {
  1: ['income', 'employmentLength'],
  2: ['creditScore', 'debtToIncomeRatio'],
  3: ['loanAmount', 'loanTerm'],
  4: [],
};

/* ── Theme ── */
function initTheme() {
  const saved = localStorage.getItem('slra-theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = saved || (prefersDark ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', theme);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('slra-theme', next);

  if (!resultsContent.classList.contains('hidden')) {
    const prob = Number(probabilityValue.textContent) || 0;
    refreshChartsFromDom(prob);
  }
}

function refreshChartsFromDom(probability) {
  const factors = Array.from(suggestionsList.dataset.factors ? JSON.parse(suggestionsList.dataset.factors) : []);
  refreshCharts(gaugeCanvas, factorChart, probability, factors);
}

/* ── Form navigation ── */
function showStep(step) {
  currentStep = step;

  document.querySelectorAll('.form-step').forEach((el) => {
    el.classList.toggle('active', Number(el.dataset.step) === step);
  });

  document.querySelectorAll('.step-indicator .step').forEach((el) => {
    const s = Number(el.dataset.step);
    el.classList.toggle('active', s === step);
    el.classList.toggle('completed', s < step);
  });

  prevBtn.disabled = step === 1;
  nextBtn.classList.toggle('hidden', step === TOTAL_STEPS);
  submitBtn.classList.toggle('hidden', step !== TOTAL_STEPS);

  if (step === TOTAL_STEPS) {
    renderReview();
  }
}

function validateField(name) {
  const input = form.elements[name];
  const rules = FIELD_RULES[name];
  const errorEl = document.querySelector(`.field-error[data-for="${name}"]`);
  let message = '';

  const raw = input.value.trim();
  if (!raw) {
    message = `${rules.label} is required`;
  } else {
    const num = Number(raw);
    if (Number.isNaN(num)) {
      message = 'Must be a valid number';
    } else if (rules.integer && !Number.isInteger(num)) {
      message = 'Must be a whole number';
    } else if (num < rules.min || num > rules.max) {
      message = `Must be between ${rules.min} and ${rules.max}`;
    }
  }

  input.classList.toggle('invalid', Boolean(message));
  if (errorEl) errorEl.textContent = message;
  return !message;
}

function validateStep(step) {
  const fields = STEP_FIELDS[step] || [];
  let valid = true;
  fields.forEach((field) => {
    if (!validateField(field)) valid = false;
  });
  return valid;
}

function getFormData() {
  const data = {};
  Object.keys(FIELD_RULES).forEach((name) => {
    data[name] = form.elements[name].value;
  });
  return data;
}

function renderReview() {
  const data = getFormData();
  const items = [
    ['Annual Income', formatCurrency(data.income)],
    ['Employment', `${data.employmentLength} years`],
    ['Credit Score', data.creditScore],
    ['Debt-to-Income', `${(Number(data.debtToIncomeRatio) * 100).toFixed(1)}%`],
    ['Loan Amount', formatCurrency(data.loanAmount)],
    ['Loan Term', `${data.loanTerm} months`],
  ];

  reviewSummary.innerHTML = items
    .map(
      ([label, value]) =>
        `<div class="review-item"><span>${label}</span><span>${value}</span></div>`
    )
    .join('');
}

function formatCurrency(value) {
  return `$${Number(value).toLocaleString()}`;
}

function apiErrorMessage(err) {
  if (err.message === 'Failed to fetch' || err.name === 'TypeError') {
    return 'Backend not running. Open terminal, run: npm start — then use http://localhost:3000';
  }
  return err.message;
}

/* ── API ── */
async function submitAssessment(event) {
  event.preventDefault();

  if (!validateStep(4)) return;

  const payload = getFormData();
  Object.keys(payload).forEach((k) => {
    payload[k] = Number(payload[k]);
  });

  submitBtn.disabled = true;
  submitBtn.textContent = 'Analyzing…';

  try {
    const res = await fetch(`${API_BASE}/api/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.details?.join(', ') || data.error || 'Prediction failed');
    }

    displayResults(data);
    loadHistory();
    showToast('Risk assessment complete');
  } catch (err) {
    showToast(apiErrorMessage(err), true);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Analyze Risk';
  }
}

function displayResults(data) {
  resultsPlaceholder.classList.add('hidden');
  resultsContent.classList.remove('hidden');

  probabilityValue.textContent = data.defaultProbability.toFixed(1);

  const risk = data.riskStatus.toLowerCase();
  riskBadge.className = `risk-badge risk-${risk}`;
  riskStatusText.textContent = `${data.riskStatus} Risk`;

  suggestionsList.dataset.factors = JSON.stringify(data.topFactors);
  suggestionsList.innerHTML = data.suggestions
    .map((s) => `<li>${escapeHtml(s)}</li>`)
    .join('');

  refreshCharts(gaugeCanvas, factorChart, data.defaultProbability, data.topFactors);
}

async function loadHistory() {
  historyBody.innerHTML = '<tr><td colspan="7" class="empty-row">Loading…</td></tr>';

  try {
    const res = await fetch(`${API_BASE}/api/history?limit=25`);
    const data = await res.json();

    if (!res.ok) throw new Error(data.error);

    if (!data.records.length) {
      historyBody.innerHTML =
        '<tr><td colspan="7" class="empty-row">No assessments yet. Submit a form to get started.</td></tr>';
      return;
    }

    historyBody.innerHTML = data.records
      .map((row) => {
        const date = new Date(row.createdAt).toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        const riskClass = row.riskStatus.toLowerCase();

        return `<tr>
          <td>${date}</td>
          <td>${formatCurrency(row.income)}</td>
          <td>${row.creditScore}</td>
          <td>${formatCurrency(row.loanAmount)}</td>
          <td>${(row.debtToIncome * 100).toFixed(1)}%</td>
          <td>${row.defaultProbability.toFixed(1)}%</td>
          <td><span class="risk-pill ${riskClass}">${row.riskStatus}</span></td>
        </tr>`;
      })
      .join('');
  } catch (err) {
    historyBody.innerHTML = `<tr><td colspan="7" class="empty-row">${escapeHtml(apiErrorMessage(err))}</td></tr>`;
  }
}

function showToast(message, isError = false) {
  toast.textContent = message;
  toast.classList.toggle('error', isError);
  toast.classList.remove('hidden');

  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.classList.add('hidden');
  }, 3500);
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/* ── Event listeners ── */
prevBtn.addEventListener('click', () => {
  if (currentStep > 1) showStep(currentStep - 1);
});

nextBtn.addEventListener('click', () => {
  if (validateStep(currentStep) && currentStep < TOTAL_STEPS) {
    showStep(currentStep + 1);
  }
});

form.addEventListener('submit', submitAssessment);

Object.keys(FIELD_RULES).forEach((name) => {
  form.elements[name]?.addEventListener('blur', () => validateField(name));
});

themeToggle.addEventListener('click', toggleTheme);
refreshHistoryBtn.addEventListener('click', loadHistory);

window.addEventListener('resize', () => {
  if (!resultsContent.classList.contains('hidden')) {
    const prob = Number(probabilityValue.textContent) || 0;
    refreshChartsFromDom(prob);
  }
});

/* ── Init ── */
initTheme();
showStep(1);
loadHistory();
