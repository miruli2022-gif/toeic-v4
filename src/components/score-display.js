/**
 * Animated score counter using requestAnimationFrame
 */

/**
 * Animate a number from `from` to `to` in an element.
 * @param {HTMLElement} el    — element to update textContent
 * @param {number} from       — starting value
 * @param {number} to         — target value
 * @param {number} durationMs — animation duration (default 600ms)
 */
export function animateNumber(el, from, to, durationMs = 600) {
  const start = performance.now();
  const diff = to - from;

  function frame(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / durationMs, 1);
    // Ease-out cubic
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(from + diff * eased);
    el.textContent = current;

    if (progress < 1) {
      requestAnimationFrame(frame);
    }
  }

  requestAnimationFrame(frame);
}

/**
 * Show a floating score delta that fades out.
 * @param {HTMLElement} container — parent element
 * @param {number} delta          — score change (+15, -8, etc.)
 */
export function showDelta(container, delta) {
  const el = document.createElement('span');
  el.className = `score-delta ${delta >= 0 ? 'positive' : 'negative'}`;
  el.textContent = delta >= 0 ? `+${delta}` : `${delta}`;

  // Position relative to container
  el.style.position = 'relative';
  el.style.display = 'inline-block';
  el.style.marginLeft = '8px';

  container.appendChild(el);

  // Trigger animation
  requestAnimationFrame(() => {
    el.classList.add('show');
    el.style.transition = 'opacity 0.3s ease, transform 1s ease';
    el.style.transform = 'translateY(-20px)';
  });

  // Fade out and remove
  setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 400);
  }, 1200);
}
