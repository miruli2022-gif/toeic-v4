/**
 * CAT — Computerized Adaptive Testing question selector
 *
 * Selects the next question that maximizes Fisher information
 * at the current ability estimate, with exposure control and
 * recency penalty.
 */

import { pCorrect, diffToLogit } from './irt.js';
import {
  EXPOSURE_LIMIT, RECENCY_WINDOW_MS,
  RECENCY_PENALTY, RANDOMNESS_RANGE,
} from '../lib/constants.js';

/**
 * Select the next question from the pool.
 *
 * @param {number} theta           — current ability estimate (logits)
 * @param {Array}  pool            — full question array (from JSON)
 * @param {Set}    sessionAnswered — qids already answered this session
 * @param {Object} questionStates  — map of qid → { timesShown, lastShownTs }
 * @param {number} totalSessions   — total sessions completed so far
 * @param {Object} [options]
 * @param {number} [options.partFilter]    — restrict to TOEIC part number
 * @param {string} [options.moduleFilter]  — restrict to module name
 * @param {string} [options.typeFilter]    — restrict to canonical type
 * @returns {Object|null} selected question, or null if pool exhausted
 */
export function selectNextQuestion(
  theta,
  pool,
  sessionAnswered,
  questionStates = {},
  totalSessions = 1,
  options = {}
) {
  const { partFilter, moduleFilter, typeFilter } = options;
  const now = Date.now();

  // Step 1: Filter eligible questions
  let candidates = pool.filter(q => {
    if (sessionAnswered.has(q.id)) return false;
    if (partFilter != null && q.part !== partFilter) return false;
    if (moduleFilter && q.module !== moduleFilter) return false;
    if (typeFilter && q.type !== typeFilter) return false;
    return true;
  });

  if (candidates.length === 0) return null;

  // Step 2: Score each candidate
  const scored = candidates.map(q => {
    const bLogit = diffToLogit(q.difficulty);
    const p = pCorrect(theta, bLogit);
    let info = p * (1 - p); // Fisher information (max at p=0.5)

    // Step 3: Exposure control
    const qs = questionStates[q.id];
    if (qs && totalSessions > 0) {
      const exposureRate = qs.timesShown / totalSessions;
      if (exposureRate > EXPOSURE_LIMIT) {
        info *= 0.1; // heavy penalty for overexposed items
      }
    }

    // Step 4: Recency penalty
    if (qs?.lastShownTs && (now - qs.lastShownTs) < RECENCY_WINDOW_MS) {
      info *= RECENCY_PENALTY;
    }

    // Step 5: Controlled randomness
    const jitter = 1 + (Math.random() * 2 - 1) * RANDOMNESS_RANGE;
    info *= jitter;

    return { question: q, info };
  });

  // Step 6: Select highest information
  scored.sort((a, b) => b.info - a.info);
  return scored[0].question;
}
