/**
 * sessionLog store CRUD
 */
import { txn, openDB } from './index.js';
import { genId } from '../lib/utils.js';

const STORE = 'sessionLog';

/** Create a new session log entry */
export function createSession(mode, partFilter, thetaStart, scoreStart) {
  return {
    id: genId('sess'),
    startTs: Date.now(),
    endTs: null,
    mode: mode || 'adaptive',
    partFilter: partFilter ?? null,
    thetaStart,
    thetaEnd: thetaStart,
    scoreStart,
    scoreEnd: scoreStart,
    answers: [],
    summary: null,
  };
}

/** Add an answer record to the session */
export function addAnswer(session, answer) {
  session.answers.push(answer);
}

/** Finalize and save session */
export async function saveSession(session, thetaEnd, scoreEnd) {
  session.endTs = Date.now();
  session.thetaEnd = thetaEnd;
  session.scoreEnd = scoreEnd;

  const answers = session.answers;
  const correct = answers.filter(a => a.correct).length;
  const avgMs = answers.length > 0
    ? Math.round(answers.reduce((s, a) => s + (a.responseTimeMs || 0), 0) / answers.length)
    : 0;

  session.summary = {
    total: answers.length,
    correct,
    accuracy: answers.length > 0 ? Math.round(correct / answers.length * 100) : 0,
    avgResponseMs: avgMs,
  };

  await txn(STORE, 'readwrite', s => s.put(session));
  return session;
}

/** Get recent sessions (newest first) */
export async function getRecentSessions(limit = 5) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const store = tx.objectStore(STORE);
    const idx = store.index('by-startTs');
    const req = idx.openCursor(null, 'prev'); // newest first
    const results = [];

    req.onsuccess = (e) => {
      const cursor = e.target.result;
      if (cursor && results.length < limit) {
        results.push(cursor.value);
        cursor.continue();
      } else {
        resolve(results);
      }
    };
    req.onerror = () => reject(req.error);
  });
}
