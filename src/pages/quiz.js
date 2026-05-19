/**
 * Quiz page — Core adaptive quiz loop
 *
 * States: config → answering → results
 */
import { renderTopbar } from '../components/topbar.js';
import { renderQuestionCard } from '../components/question-card.js';
import { renderSessionSummary } from '../components/session-summary.js';
import { renderTrendChart } from '../components/score-chart.js';
import { animateNumber, showDelta } from '../components/score-display.js';
import { getUserState, saveUserState, pushThetaHistory } from '../db/user-state.js';
import { initQuestionStates, getAllQuestionStates, updateQuestionState } from '../db/question-state.js';
import { createSession, addAnswer, saveSession } from '../db/session-log.js';
import { updateTheta, thetaToScore, diffToLogit } from '../engine/irt.js';
import { updateDifficulty } from '../engine/difficulty.js';
import { selectNextQuestion } from '../engine/cat.js';
import { DEFAULT_SESSION_LENGTH } from '../lib/constants.js';

// Module-level state
let pool = null;
let userState = null;
let questionStates = {};
let session = null;
let currentQuestion = null;
let sessionAnswered = new Set();
let questionStartTime = 0;
let sessionLength = DEFAULT_SESSION_LENGTH;
let partFilter = null;
let phase = 'config'; // 'config' | 'answering' | 'results'
let scoreHistory = []; // Track scores for trend chart

/**
 * Load the question pool (cached after first load)
 */
async function loadPool() {
  if (pool) return pool;
  const res = await fetch('/data/grammar-pool.json');
  pool = await res.json();
  return pool;
}

/**
 * Render the quiz page
 */
export async function renderQuiz(container, params) {
  phase = 'config';
  sessionAnswered = new Set();
  session = null;
  currentQuestion = null;
  scoreHistory = [];

  container.innerHTML = `
    ${renderTopbar('/quiz')}
    <div class="wrap" id="quizRoot">
      <div class="card">
        <div class="eyebrow">Loading...</div>
      </div>
    </div>
  `;

  // Load data in parallel
  const [poolData, us] = await Promise.all([
    loadPool(),
    getUserState(),
  ]);
  pool = poolData;
  userState = us;

  // Initialize question states on first use
  await initQuestionStates(pool);
  questionStates = await getAllQuestionStates();

  // Apply URL params
  if (params.part) partFilter = parseInt(params.part);

  renderConfig();
}

// ─── Config Phase ───────────────────────────────────────────

function renderConfig() {
  phase = 'config';
  const root = document.getElementById('quizRoot');
  const score = thetaToScore(userState.theta);

  root.innerHTML = `
    <div class="card hero" style="text-align:center">
      <div class="eyebrow">Current Estimated Score</div>
      <div class="score-number" style="font-size:56px">${score.total}</div>
      <div class="score-sub">
        <span>L ${score.listening}</span> / <span>R ${score.reading}</span>
      </div>
    </div>

    <div class="card">
      <h3>Session Settings</h3>

      <h4>Questions</h4>
      <div class="chip-group" id="lengthChips">
        <span class="chip" data-len="10">10</span>
        <span class="chip active" data-len="20">20</span>
        <span class="chip" data-len="30">30</span>
      </div>

      <h4>Content</h4>
      <div class="chip-group" id="partChips">
        <span class="chip active" data-part="5">Grammar (Part 5)</span>
        <span class="chip disabled" data-part="listen">Listening (soon)</span>
      </div>

      <button class="btn primary full" id="startBtn" style="margin-top:14px;font-size:16px;padding:16px">
        Start Practice
      </button>
    </div>
  `;

  // Length chips
  root.querySelectorAll('#lengthChips .chip').forEach(c => {
    c.addEventListener('click', () => {
      root.querySelectorAll('#lengthChips .chip').forEach(x => x.classList.remove('active'));
      c.classList.add('active');
      sessionLength = parseInt(c.dataset.len);
    });
  });

  // Start button
  root.querySelector('#startBtn').addEventListener('click', startSession);
}

// ─── Answering Phase ────────────────────────────────────────

function startSession() {
  phase = 'answering';
  const score = thetaToScore(userState.theta);
  session = createSession('adaptive', partFilter, userState.theta, score.total);
  sessionAnswered = new Set();
  scoreHistory = [score.total]; // Initial score as first data point
  showNextQuestion();
}

function showNextQuestion() {
  const root = document.getElementById('quizRoot');
  const qNum = sessionAnswered.size + 1;

  // Check if session is complete
  if (qNum > sessionLength) {
    finishSession();
    return;
  }

  // Select next question
  currentQuestion = selectNextQuestion(
    userState.theta,
    pool,
    sessionAnswered,
    questionStates,
    userState.totalSessions || 1,
    { partFilter }
  );

  if (!currentQuestion) {
    finishSession();
    return;
  }

  const score = thetaToScore(userState.theta);

  root.innerHTML = `
    <div class="quiz-topbar">
      <div class="progress-label">${qNum} / ${sessionLength}</div>
      <div class="live-score" id="liveScore">${score.total}</div>
    </div>
    <div class="pbar"><div class="fill" style="width:${(qNum - 1) / sessionLength * 100}%"></div></div>
    <div id="chartArea" style="margin-top:10px"></div>
    <div id="questionArea" style="margin-top:10px"></div>
    <div id="nextBtnArea" style="margin-top:12px"></div>
  `;

  // Render trend chart
  const chartArea = root.querySelector('#chartArea');
  chartArea.innerHTML = renderTrendChart(scoreHistory, sessionLength + 1);

  const qArea = root.querySelector('#questionArea');
  const { el, onAnswer } = renderQuestionCard(currentQuestion, qNum, sessionLength);
  qArea.appendChild(el);
  questionStartTime = Date.now();

  onAnswer(({ picked, correct, isCorrect }) => {
    handleAnswer(picked, correct, isCorrect);
  });
}

async function handleAnswer(picked, correctIdx, isCorrect) {
  const responseTimeMs = Date.now() - questionStartTime;
  const q = currentQuestion;

  // 1. Update IRT theta
  const bLogit = diffToLogit(q.difficulty);
  const oldScore = thetaToScore(userState.theta);
  const { theta: newTheta, se: newSE } = updateTheta(
    userState.theta, userState.thetaSE, bLogit, isCorrect
  );
  userState.theta = newTheta;
  userState.thetaSE = newSE;

  const newScore = thetaToScore(newTheta);
  const delta = newScore.total - oldScore.total;

  // 2. Update difficulty via Bayesian update
  const qs = questionStates[q.id];
  const timesAnswered = qs ? qs.timesShown : 0;
  const newDiff = updateDifficulty(q.difficulty, newTheta, isCorrect, timesAnswered);

  // 3. Update user state
  userState.totalAnswered += 1;
  if (isCorrect) {
    userState.totalCorrect += 1;
    userState.streakCurrent += 1;
    userState.streakBest = Math.max(userState.streakBest, userState.streakCurrent);
  } else {
    userState.streakCurrent = 0;
  }

  // 4. Record in session
  addAnswer(session, {
    qid: q.id,
    correct: isCorrect,
    picked,
    responseTimeMs,
    thetaAfter: newTheta,
    scoreAfter: newScore.total,
  });
  sessionAnswered.add(q.id);

  // 5. Track score for trend chart
  scoreHistory.push(newScore.total);

  // 6. Persist to IndexedDB (fire-and-forget for speed)
  saveUserState(userState);
  updateQuestionState(q.id, isCorrect, newDiff, responseTimeMs);

  // Update local questionStates cache
  if (questionStates[q.id]) {
    questionStates[q.id].timesShown += 1;
    questionStates[q.id].lastShownTs = Date.now();
    questionStates[q.id].difficulty = newDiff;
  }

  // 7. Animate score
  const liveScoreEl = document.getElementById('liveScore');
  if (liveScoreEl) {
    animateNumber(liveScoreEl, oldScore.total, newScore.total, 500);
    showDelta(liveScoreEl.parentElement, delta);
  }

  // 8. Update trend chart with new data point
  const chartArea = document.getElementById('chartArea');
  if (chartArea) {
    chartArea.innerHTML = renderTrendChart(scoreHistory, sessionLength + 1);
  }

  // Update progress bar
  const fillEl = document.querySelector('.pbar .fill');
  if (fillEl) {
    fillEl.style.width = `${sessionAnswered.size / sessionLength * 100}%`;
  }

  // 9. Show "Next" button
  const nextArea = document.getElementById('nextBtnArea');
  if (nextArea) {
    nextArea.innerHTML = `
      <button class="btn primary full" id="nextBtn">
        ${sessionAnswered.size >= sessionLength ? 'Finish' : 'Next Question'}
      </button>
    `;
    nextArea.querySelector('#nextBtn').addEventListener('click', showNextQuestion);
  }
}

// ─── Results Phase ──────────────────────────────────────────

async function finishSession() {
  phase = 'results';
  const score = thetaToScore(userState.theta);

  // Increment session count
  userState.totalSessions = (userState.totalSessions || 0) + 1;
  userState.lastSessionTs = Date.now();
  pushThetaHistory(userState, score.total);
  await saveUserState(userState);

  // Save session log
  const saved = await saveSession(session, userState.theta, score.total);

  const root = document.getElementById('quizRoot');
  root.innerHTML = renderSessionSummary(saved, session.scoreStart, score.total, scoreHistory);
}
