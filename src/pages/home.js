/**
 * Home page — Score display + stats + quick actions
 */
import { renderTopbar } from '../components/topbar.js';
import { getUserState } from '../db/user-state.js';
import { getRecentSessions } from '../db/session-log.js';
import { thetaToScore } from '../engine/irt.js';
import { formatDelta } from '../lib/utils.js';
import { animateNumber } from '../components/score-display.js';

export async function renderHome(container) {
  // Show skeleton immediately
  container.innerHTML = `
    ${renderTopbar('/')}
    <div class="wrap">
      <div class="card hero">
        <div class="score-hero">
          <div class="eyebrow">TOEIC Estimated Score</div>
          <div class="score-number" id="homeScore">---</div>
          <div class="score-sub" id="homeSub">Loading...</div>
        </div>
      </div>
      <div id="homeStats"></div>
      <div id="homeActions"></div>
      <div id="homeSessions"></div>
    </div>
  `;

  // Load data
  const [userState, sessions] = await Promise.all([
    getUserState(),
    getRecentSessions(5),
  ]);

  const score = thetaToScore(userState.theta);

  // Animate score
  const scoreEl = document.getElementById('homeScore');
  animateNumber(scoreEl, 0, score.total, 800);

  document.getElementById('homeSub').innerHTML = `
    <span>L ${score.listening}</span> / <span>R ${score.reading}</span>
  `;

  // Stats
  const accuracy = userState.totalAnswered > 0
    ? Math.round(userState.totalCorrect / userState.totalAnswered * 100)
    : 0;

  document.getElementById('homeStats').innerHTML = `
    <div class="grid cols-3" style="margin-bottom:14px">
      <div class="stat-box">
        <div class="label">Total Done</div>
        <div class="value">${userState.totalAnswered}</div>
      </div>
      <div class="stat-box">
        <div class="label">Accuracy</div>
        <div class="value">${accuracy}%</div>
      </div>
      <div class="stat-box">
        <div class="label">Best Streak</div>
        <div class="value">${userState.streakBest}</div>
      </div>
    </div>
  `;

  // Quick actions
  document.getElementById('homeActions').innerHTML = `
    <a href="#/quiz" class="btn primary full" style="font-size:16px;padding:16px">
      Start Adaptive Practice
    </a>
  `;

  // Recent sessions
  if (sessions.length > 0) {
    const sessionHtml = sessions.map(s => {
      const delta = (s.scoreEnd || 0) - (s.scoreStart || 0);
      const deltaClass = delta >= 0 ? 'up' : 'down';
      const date = new Date(s.startTs).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
      const time = new Date(s.startTs).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
      return `
        <div class="session-item">
          <div>
            <div class="date">${date} ${time}</div>
            <div class="muted">${s.summary?.total || 0} questions, ${s.summary?.accuracy || 0}% acc</div>
          </div>
          <div class="delta ${deltaClass}">${formatDelta(delta)}</div>
        </div>
      `;
    }).join('');

    document.getElementById('homeSessions').innerHTML = `
      <h4 style="margin-top:18px">Recent Sessions</h4>
      ${sessionHtml}
    `;
  }
}
