/**
 * IRT Engine — 1PL (Rasch) model with EAP ability estimation
 *
 * Core functions:
 *   pCorrect(theta, b)       — probability of correct response
 *   updateTheta(prior, se, b, isCorrect) — Bayesian ability update
 *   thetaToScore(theta)      — map ability to TOEIC score
 *   scoreToTheta(reading)    — inverse mapping
 *   diffToLogit(diff10)      — convert 1-10 difficulty to logit scale
 */

import {
  THETA_TO_READING,
  DIFF_CENTER, DIFF_SCALE,
  QUADRATURE_POINTS, THETA_MIN, THETA_MAX,
  LISTENING_SCORE_FIXED,
} from '../lib/constants.js';
import { clamp } from '../lib/utils.js';

// ─── Core IRT ───────────────────────────────────────────────

/** Convert difficulty from 1-10 scale to logit scale */
export function diffToLogit(diff10) {
  return (diff10 - DIFF_CENTER) * DIFF_SCALE;
}

/** 1PL probability of correct response */
export function pCorrect(theta, bLogit) {
  return 1.0 / (1.0 + Math.exp(-(theta - bLogit)));
}

// ─── EAP Estimation ─────────────────────────────────────────

/** Normal PDF (unnormalized is fine since we normalize posterior) */
function normalPDF(x, mu, sigma) {
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z);
}

/** Quadrature points evenly spaced over [THETA_MIN, THETA_MAX] */
function getQuadPoints() {
  const pts = [];
  const step = (THETA_MAX - THETA_MIN) / (QUADRATURE_POINTS - 1);
  for (let i = 0; i < QUADRATURE_POINTS; i++) {
    pts.push(THETA_MIN + i * step);
  }
  return pts;
}

const QUAD_POINTS = getQuadPoints();

/**
 * Bayesian EAP ability update after a single response.
 * @param {number} thetaPrior - prior ability estimate
 * @param {number} sePrior    - prior standard error
 * @param {number} bLogit     - item difficulty in logits
 * @param {boolean} isCorrect - whether the response was correct
 * @returns {{ theta: number, se: number }}
 */
export function updateTheta(thetaPrior, sePrior, bLogit, isCorrect) {
  let sumWeighted = 0;
  let sumWeightedSq = 0;
  let sumPosterior = 0;

  for (const q of QUAD_POINTS) {
    const prior = normalPDF(q, thetaPrior, sePrior);
    const p = pCorrect(q, bLogit);
    const likelihood = isCorrect ? p : (1 - p);
    const post = prior * likelihood;

    sumWeighted += q * post;
    sumWeightedSq += q * q * post;
    sumPosterior += post;
  }

  if (sumPosterior === 0) {
    return { theta: thetaPrior, se: sePrior };
  }

  const eap = sumWeighted / sumPosterior;
  const variance = (sumWeightedSq / sumPosterior) - eap * eap;
  const se = Math.sqrt(Math.max(variance, 0.01)); // floor at 0.1

  return {
    theta: clamp(eap, THETA_MIN, THETA_MAX),
    se: clamp(se, 0.1, 2.0),
  };
}

/**
 * Batch update: process multiple responses sequentially.
 */
export function updateThetaBatch(thetaPrior, sePrior, responses) {
  let theta = thetaPrior;
  let se = sePrior;
  for (const { bLogit, isCorrect } of responses) {
    const result = updateTheta(theta, se, bLogit, isCorrect);
    theta = result.theta;
    se = result.se;
  }
  return { theta, se };
}

// ─── Score Mapping ──────────────────────────────────────────

/**
 * Map theta to TOEIC Reading score using piecewise linear interpolation.
 * @returns {number} Reading score (5-495), rounded to nearest 5
 */
export function thetaToReading(theta) {
  const t = clamp(theta, THETA_MIN, THETA_MAX);
  const table = THETA_TO_READING;

  // Below first point
  if (t <= table[0][0]) return table[0][1];
  // Above last point
  if (t >= table[table.length - 1][0]) return table[table.length - 1][1];

  // Find surrounding breakpoints
  for (let i = 0; i < table.length - 1; i++) {
    const [t0, s0] = table[i];
    const [t1, s1] = table[i + 1];
    if (t >= t0 && t <= t1) {
      const frac = (t - t0) / (t1 - t0);
      const score = s0 + frac * (s1 - s0);
      return Math.round(score / 5) * 5; // round to nearest 5
    }
  }

  return 280; // fallback (should never reach)
}

/**
 * Map theta to full TOEIC score.
 * Phase 1: Listening is fixed at anchor value.
 */
export function thetaToScore(theta) {
  const reading = thetaToReading(theta);
  const listening = LISTENING_SCORE_FIXED;
  return {
    total: listening + reading,
    reading,
    listening,
  };
}

/**
 * Inverse mapping: Reading score → theta.
 */
export function scoreToTheta(readingScore) {
  const table = THETA_TO_READING;
  const s = clamp(readingScore, 5, 495);

  if (s <= table[0][1]) return table[0][0];
  if (s >= table[table.length - 1][1]) return table[table.length - 1][0];

  for (let i = 0; i < table.length - 1; i++) {
    const [t0, s0] = table[i];
    const [t1, s1] = table[i + 1];
    if (s >= s0 && s <= s1) {
      const frac = (s - s0) / (s1 - s0);
      return t0 + frac * (t1 - t0);
    }
  }

  return 0; // fallback
}
