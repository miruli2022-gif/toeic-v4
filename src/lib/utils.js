/**
 * Shared utility functions (ported from V3 app.js + new helpers)
 */

/** Convert answer letter/string to 0-based index */
export function answerToIndex(ans) {
  if (typeof ans === 'number') return ans;
  const map = { A: 0, B: 1, C: 2, D: 3, a: 0, b: 1, c: 2, d: 3 };
  return map[String(ans)] ?? 0;
}

/** HTML entity encoding for XSS protection */
export function escHtml(s) {
  if (!s) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Fisher-Yates shuffle (returns new array) */
export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Clamp value to [lo, hi] */
export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** ISO date string for today */
export function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

/** Generate a short random ID */
export function genId(prefix = '') {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return prefix ? `${prefix}_${ts}${rand}` : `${ts}${rand}`;
}

/** Format number with sign: +15 or -8 */
export function formatDelta(n) {
  const rounded = Math.round(n);
  return rounded >= 0 ? `+${rounded}` : `${rounded}`;
}

/** Replace ______ in question text with styled blank */
export function renderBlank(text) {
  return escHtml(text).replace(
    /_{2,}/g,
    '<span class="blank">______</span>'
  );
}

/** Lerp (linear interpolation) */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
