/**
 * questionState store CRUD
 *
 * One row per question: tracks answer history + calibrated difficulty.
 */
import { txn, txnBatchPut, openDB } from './index.js';

const STORE = 'questionState';

/** Initialize question states from pool (first launch only) */
export async function initQuestionStates(pool) {
  const db = await openDB();

  // Check if already initialized
  const count = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).count();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  if (count > 0) return; // already initialized

  const items = pool.map(q => ({
    qid: q.id,
    difficulty: q.difficulty,
    difficultyInit: q.difficulty,
    timesShown: 0,
    timesCorrect: 0,
    lastShownTs: null,
    lastCorrect: null,
    responseTimeMs: null,
  }));

  await txnBatchPut(STORE, items);
}

/** Get a single question state */
export async function getQuestionState(qid) {
  return txn(STORE, 'readonly', s => s.get(qid));
}

/** Update a question state after answering */
export async function updateQuestionState(qid, isCorrect, newDifficulty, responseTimeMs) {
  const existing = await getQuestionState(qid);
  if (!existing) return;

  existing.timesShown += 1;
  if (isCorrect) existing.timesCorrect += 1;
  existing.lastShownTs = Date.now();
  existing.lastCorrect = isCorrect;
  existing.difficulty = newDifficulty;
  existing.responseTimeMs = responseTimeMs;

  await txn(STORE, 'readwrite', s => s.put(existing));
}

/** Load all question states into a map { qid → state } */
export async function getAllQuestionStates() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => {
      const map = {};
      for (const qs of req.result) {
        map[qs.qid] = qs;
      }
      resolve(map);
    };
    req.onerror = () => reject(req.error);
  });
}
