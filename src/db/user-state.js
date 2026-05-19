/**
 * userState store CRUD
 */
import { txn } from './index.js';
import { INITIAL_THETA, INITIAL_SE } from '../lib/constants.js';

const STORE = 'userState';
const KEY = 'current';

/** Default user state (used on first launch) */
function defaultState(anchor) {
  return {
    key: KEY,
    theta: INITIAL_THETA,
    thetaSE: INITIAL_SE,
    thetaHistory: [{
      ts: Date.now(),
      theta: INITIAL_THETA,
      toeicScore: anchor.total || 530,
    }],
    totalAnswered: 0,
    totalCorrect: 0,
    totalSessions: 0,
    streakCurrent: 0,
    streakBest: 0,
    lastSessionTs: null,
    anchorScore: anchor.total || 530,
    anchorL: anchor.listening || 310,
    anchorR: anchor.reading || 220,
    createdAt: Date.now(),
  };
}

/** Get user state. Creates default if not found. */
export async function getUserState(anchor = {}) {
  const existing = await txn(STORE, 'readonly', s => s.get(KEY));
  if (existing) return existing;

  const state = defaultState(anchor);
  await txn(STORE, 'readwrite', s => s.put(state));
  return state;
}

/** Save (update) user state. */
export async function saveUserState(state) {
  await txn(STORE, 'readwrite', s => s.put(state));
}

/** Record a score data point in theta history */
export function pushThetaHistory(state, score) {
  state.thetaHistory.push({
    ts: Date.now(),
    theta: state.theta,
    toeicScore: score,
  });
  // Keep last 1000 points to avoid unbounded growth
  if (state.thetaHistory.length > 1000) {
    state.thetaHistory = state.thetaHistory.slice(-1000);
  }
}
