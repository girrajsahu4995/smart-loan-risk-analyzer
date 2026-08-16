/**
 * Canvas chart utilities for gauge and feature breakdown.
 */

function getThemeColors() {
  const theme = document.documentElement.getAttribute('data-theme') || 'dark';
  const isDark = theme === 'dark';

  return {
    accent: isDark ? '#3b82f6' : '#2563eb',
    success: isDark ? '#22c55e' : '#16a34a',
    warning: isDark ? '#eab308' : '#ca8a04',
    danger: isDark ? '#ef4444' : '#dc2626',
    text: isDark ? '#8b9cb3' : '#475569',
    textMuted: isDark ? '#5c6d85' : '#94a3b8',
    grid: isDark ? '#243044' : '#dbe3ef',
    bg: isDark ? '#161d27' : '#ffffff',
  };
}

/**
 * Draw semicircular probability gauge (0–100%).
 */
export function drawGauge(canvas, probability) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth || 240;
  const height = canvas.clientHeight || 140;

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);

  const colors = getThemeColors();
  const cx = width / 2;
  const cy = height - 10;
  const radius = Math.min(width, height * 2) / 2 - 16;
  const startAngle = Math.PI;
  const endAngle = 2 * Math.PI;

  ctx.clearRect(0, 0, width, height);

  // Background arc
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAngle, endAngle);
  ctx.lineWidth = 14;
  ctx.strokeStyle = colors.grid;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Value arc with gradient
  const pct = Math.min(100, Math.max(0, probability)) / 100;
  const valueAngle = startAngle + pct * Math.PI;

  const gradient = ctx.createLinearGradient(0, 0, width, 0);
  gradient.addColorStop(0, colors.success);
  gradient.addColorStop(0.45, colors.warning);
  gradient.addColorStop(1, colors.danger);

  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAngle, valueAngle);
  ctx.lineWidth = 14;
  ctx.strokeStyle = gradient;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Tick marks
  for (let i = 0; i <= 10; i += 1) {
    const angle = startAngle + (i / 10) * Math.PI;
    const innerR = radius - 22;
    const outerR = radius - 16;
    ctx.beginPath();
    ctx.moveTo(cx + innerR * Math.cos(angle), cy + innerR * Math.sin(angle));
    ctx.lineTo(cx + outerR * Math.cos(angle), cy + outerR * Math.sin(angle));
    ctx.strokeStyle = colors.textMuted;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Labels
  ctx.fillStyle = colors.textMuted;
  ctx.font = '11px DM Sans, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('0%', cx - radius + 8, cy + 18);
  ctx.fillText('100%', cx + radius - 8, cy + 18);
}

/**
 * Draw horizontal bar chart for top risk factors.
 */
export function drawFactorChart(canvas, factors) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth || 400;
  const height = canvas.clientHeight || 220;

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);

  const colors = getThemeColors();
  ctx.clearRect(0, 0, width, height);

  if (!factors || factors.length === 0) {
    ctx.fillStyle = colors.textMuted;
    ctx.font = '14px DM Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('No factor data available', width / 2, height / 2);
    return;
  }

  const padding = { top: 8, right: 16, bottom: 8, left: 8 };
  const labelWidth = 130;
  const barHeight = 28;
  const gap = 12;
  const maxImpact = Math.max(...factors.map((f) => f.impact), 1);

  factors.forEach((factor, i) => {
    const y = padding.top + i * (barHeight + gap);
    const barMaxWidth = width - labelWidth - padding.right - 50;
    const barWidth = (factor.impact / maxImpact) * barMaxWidth;
    const isRisk = factor.direction === 'increases_risk';
    const barColor = isRisk ? colors.danger : colors.success;

    // Label
    ctx.fillStyle = colors.text;
    ctx.font = '12px DM Sans, sans-serif';
    ctx.textAlign = 'left';
    const label = truncateLabel(factor.label, 16);
    ctx.fillText(label, padding.left, y + barHeight / 2 + 4);

    // Bar background
    const barX = labelWidth;
    ctx.fillStyle = colors.grid;
    ctx.beginPath();
    roundRect(ctx, barX, y, barMaxWidth, barHeight, 6);
    ctx.fill();

    // Bar value
    if (barWidth > 0) {
      ctx.fillStyle = barColor;
      ctx.beginPath();
      roundRect(ctx, barX, y, Math.max(barWidth, 4), barHeight, 6);
      ctx.fill();
    }

    // Impact value
    ctx.fillStyle = colors.textMuted;
    ctx.font = '11px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${factor.impact}`, barX + barMaxWidth + 8, y + barHeight / 2 + 4);

    // Direction indicator
    ctx.fillStyle = barColor;
    ctx.font = '10px DM Sans, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(isRisk ? '↑ risk' : '↓ risk', width - padding.right, y + barHeight / 2 + 4);
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncateLabel(text, maxLen) {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

export function refreshCharts(gaugeCanvas, factorCanvas, probability, factors) {
  drawGauge(gaugeCanvas, probability);
  drawFactorChart(factorCanvas, factors);
}
