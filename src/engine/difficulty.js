/**
 * Bayesian difficulty update
 *
 * After each answer, adjusts the question's stored difficulty
 * based on whether the response was expected or surprising.
 */

import { pCorrect, diffToLogit } from './irt.js';
import { clamp } from '../lib/utils.js';
import {
  DIFF_LEARN_RATE_INIT,
  DIFF_LEARN_RATE_MIN,
  DIFF_LEARN_RATE_DECAY,
} from '../lib/constants.js';

/**
 * Compute the learning rate based on how many times this question
 * has been answered. More data → smaller updates.
 * @param {number} timesAnswered
 * @returns {number}
 */
function getLearningRate(timesAnswered) {
  const rate = DIFF_LEARN_RATE_INIT * Math.pow(DIFF_LEARN_RATE_DECAY, timesAnswered);
  return Math.max(rate, DIFF_LEARN_RATE_MIN);
}

/**
 * Update a question's difficulty after a response.
 *
 * @param {number} currentDifficulty — current difficulty on 1-10 scale
 * @param {number} theta             — user's current ability (logits)
 * @param {boolean} isCorrect        — whether the user got it right
 * @param {number} timesAnswered     — how many times this question was answered before
 * @returns {number} updated difficulty (1-10 scale)
 */
export function updateDifficulty(currentDifficulty, theta, isCorrect, timesAnswered) {
  const bLogit = diffToLogit(currentDifficulty);
  const expected = pCorrect(theta, bLogit);
  const actual = isCorrect ? 1.0 : 0.0;
  const alpha = getLearningRate(timesAnswered);

  // If user got it right when expected to fail → difficulty decreases
  // If user got it wrong when expected to succeed → difficulty increases
  const newDiff = currentDifficulty + alpha * (expected - actual);
  return clamp(Math.round(newDiff * 10) / 10, 1.0, 10.0);
}
