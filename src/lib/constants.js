/**
 * V4 global constants
 */

// θ → TOEIC Reading score mapping (piecewise linear interpolation)
export const THETA_TO_READING = [
  [-3.0,   5],
  [-2.0,  80],
  [-1.5, 140],
  [-0.5, 220],
  [ 0.0, 280],
  [ 0.5, 340],
  [ 1.0, 390],
  [ 1.5, 430],
  [ 2.0, 460],
  [ 3.0, 495],
];

// Anchor: user's real TOEIC score (loaded from anchor.json at runtime)
export const DEFAULT_ANCHOR = {
  total: 530,
  listening: 310,
  reading: 220,
};

// IRT constants
export const INITIAL_THETA = -0.5;   // corresponds to R=220
export const INITIAL_SE = 1.5;       // wide prior for cold start
export const THETA_MIN = -3.0;
export const THETA_MAX = 3.0;
export const QUADRATURE_POINTS = 21;

// Difficulty scale conversion: diff_10 → logit
// b_logit = (diff - 5.5) * 0.6
export const DIFF_CENTER = 5.5;
export const DIFF_SCALE = 0.6;

// Bayesian difficulty update
export const DIFF_LEARN_RATE_INIT = 0.3;
export const DIFF_LEARN_RATE_MIN = 0.1;
export const DIFF_LEARN_RATE_DECAY = 0.995; // per question answered

// CAT selection
export const EXPOSURE_LIMIT = 0.2;
export const RECENCY_WINDOW_MS = 24 * 60 * 60 * 1000; // 24h
export const RECENCY_PENALTY = 0.3;
export const RANDOMNESS_RANGE = 0.2; // ±20%

// Session defaults
export const DEFAULT_SESSION_LENGTH = 20;

// Listening anchor (fixed in Phase 1)
export const LISTENING_SCORE_FIXED = 310;
