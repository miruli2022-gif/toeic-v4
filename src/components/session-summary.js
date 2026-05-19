/**
 * Session summary card — shown after finishing a quiz session
 */
import { formatDelta } from '../lib/utils.js';
import { renderTrendChart } from './score-chart.js';

/**
 * Render session summary HTML
 * @param {Object} session — session log with summary
 * @param {number} scoreStart
 * @param {number} scoreEnd
 * @param {number[]} scoreHistory — score trend data for chart
 */
export function renderSessionSummary(session, scoreStart, scoreEnd, scoreHistory = []) {
  const s = session.summary;
  const delta = scoreEnd - scoreStart;
  const deltaColor = delta >= 0 ? 'var(--ok)' : 'var(--bad)';

  // Find best streak in answers
  let bestStreak = 0, currentStreak = 0;
  for (const a of session.answers) {
    if (a.correct) { currentStreak++; bestStreak = Math.max(bestStreak, currentStreak); }
    else { currentStreak = 0; }
  }

  const chartHtml = scoreHistory.length > 1
    ? renderTrendChart(scoreHistory, scoreHistory.length)
    : '';

  return `
    <div class="card">
      <div class="eyebrow">Session Complete</div>

      <div style="text-align:center;margin:20px 0">
        <div style="font-size:13px;color:var(--muted);font-weight:500">TOEIC Estimated</div>
        <div style="font-size:56px;font-weight:900;color:var(--accent);letter-spacing:-1px">${scoreEnd}</div>
        <div style="font-size:22px;font-weight:800;color:${deltaColor}">${formatDelta(delta)}</div>
      </div>

      ${chartHtml}

      <div class="summary-grid">
        <div class="summary-stat">
          <div class="num">${s.total}</div>
          <div class="lbl">Questions</div>
        </div>
        <div class="summary-stat">
          <div class="num">${s.accuracy}%</div>
          <div class="lbl">Accuracy</div>
        </div>
        <div class="summary-stat">
          <div class="num">${bestStreak}</div>
          <div class="lbl">Best Streak</div>
        </div>
        <div class="summary-stat">
          <div class="num">${Math.round(s.avgResponseMs / 1000)}s</div>
          <div class="lbl">Avg Time</div>
        </div>
      </div>

      <div style="display:flex;gap:8px;margin-top:18px">
        <a href="#/quiz" class="btn primary full">Continue Practice</a>
        <a href="#/" class="btn ghost full">Home</a>
      </div>
    </div>
  `;
}
