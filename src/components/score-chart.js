/**
 * Score trend chart — SVG sparkline for live quiz score tracking
 *
 * Renders a mini chart showing score changes after each question.
 */

const CHART_W = 640;
const CHART_H = 80;
const PAD_X = 20;
const PAD_Y = 10;

/**
 * Build SVG path data from score history array
 */
function buildPath(scores, maxSlots) {
  if (scores.length < 2) return { line: '', area: '', dots: [] };

  const min = Math.min(...scores) - 10;
  const max = Math.max(...scores) + 10;
  const range = max - min || 1;

  const plotW = CHART_W - PAD_X * 2;
  const plotH = CHART_H - PAD_Y * 2;
  const step = plotW / Math.max(maxSlots - 1, 1);

  const points = scores.map((s, i) => ({
    x: PAD_X + i * step,
    y: PAD_Y + plotH - ((s - min) / range) * plotH,
    score: s,
  }));

  // Line path
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');

  // Area path (filled below line)
  const areaBottom = CHART_H - PAD_Y + 4;
  const area = line
    + ` L${points[points.length - 1].x},${areaBottom}`
    + ` L${points[0].x},${areaBottom} Z`;

  return { line, area, dots: points, min, max };
}

/**
 * Render the trend chart HTML
 * @param {number[]} scores — array of scores [initial, afterQ1, afterQ2, ...]
 * @param {number} maxSlots — total expected data points (sessionLength + 1)
 * @returns {string} HTML string
 */
export function renderTrendChart(scores, maxSlots) {
  if (scores.length < 1) return '';

  const { line, area, dots, min, max } = buildPath(scores, maxSlots);
  const latest = scores[scores.length - 1];
  const initial = scores[0];
  const delta = latest - initial;
  const deltaStr = delta >= 0 ? `+${delta}` : `${delta}`;
  const deltaColor = delta >= 0 ? 'var(--ok)' : 'var(--bad)';

  // Grid lines (min and max)
  const plotH = CHART_H - PAD_Y * 2;
  const range = (max || 0) - (min || 0) || 1;

  const gridLines = scores.length >= 2 ? `
    <line class="trend-grid-line" x1="${PAD_X}" y1="${PAD_Y}" x2="${CHART_W - PAD_X}" y2="${PAD_Y}" />
    <line class="trend-grid-line" x1="${PAD_X}" y1="${CHART_H - PAD_Y}" x2="${CHART_W - PAD_X}" y2="${CHART_H - PAD_Y}" />
  ` : '';

  const gridLabels = scores.length >= 2 ? `
    <text x="${CHART_W - PAD_X + 4}" y="${PAD_Y + 3}" fill="var(--muted)" font-size="9" font-family="Outfit" font-weight="500">${max}</text>
    <text x="${CHART_W - PAD_X + 4}" y="${CHART_H - PAD_Y + 3}" fill="var(--muted)" font-size="9" font-family="Outfit" font-weight="500">${min}</text>
  ` : '';

  const dotsHtml = dots.map((d, i) => {
    const isLast = i === dots.length - 1;
    const r = isLast ? 5 : 3.5;
    const cls = isLast ? 'trend-dot latest' : 'trend-dot';
    return `<circle class="${cls}" cx="${d.x}" cy="${d.y}" r="${r}" />`;
  }).join('');

  const pathsHtml = scores.length >= 2 ? `
    <defs>
      <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.3"/>
        <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.02"/>
      </linearGradient>
    </defs>
    ${gridLines}
    <path class="trend-area" d="${area}" />
    <path class="trend-line" d="${line}" />
  ` : '';

  // Single dot for just the initial score
  const singleDot = scores.length === 1
    ? `<circle class="trend-dot latest" cx="${CHART_W / 2}" cy="${CHART_H / 2}" r="5" />`
    : '';

  return `
    <div class="trend-chart-wrap">
      <div class="chart-header">
        <span class="chart-label">Score Trend</span>
        <span class="chart-value" style="color:${scores.length > 1 ? deltaColor : 'var(--accent)'}">
          ${scores.length > 1 ? deltaStr : latest}
        </span>
      </div>
      <div class="trend-chart">
        <svg viewBox="0 0 ${CHART_W + 30} ${CHART_H}" preserveAspectRatio="none">
          ${pathsHtml}
          ${singleDot}
          ${dotsHtml}
          ${gridLabels}
        </svg>
      </div>
    </div>
  `;
}
