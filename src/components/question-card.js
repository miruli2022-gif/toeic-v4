/**
 * Question card component
 *
 * Renders a single TOEIC question with options.
 * After answering, shows correct/wrong + explanation.
 */
import { escHtml, renderBlank } from '../lib/utils.js';

const LETTERS = ['A', 'B', 'C', 'D'];

/**
 * Get difficulty badge color based on 1-10 scale
 */
function diffColor(diff) {
  if (diff <= 3.5) return '#10b981'; // easy — green
  if (diff <= 5.5) return '#dd5da2'; // medium — rose
  if (diff <= 7.5) return '#d97706'; // hard — amber
  return '#dc2626'; // very hard — red
}

/**
 * Render a question card into a container element.
 * Returns an object with { el, onAnswer(callback) }
 *
 * @param {Object} question — question object from pool
 * @param {number} questionNum — display index (1-based)
 * @param {number} total — total questions in session
 */
export function renderQuestionCard(question, questionNum, total) {
  const el = document.createElement('div');
  let answerCallback = null;
  let answered = false;

  const dc = diffColor(question.difficulty);
  const meta = `
    <div class="q-meta">
      <span class="diff-badge" style="background:${dc}20;color:${dc}">
        D${question.difficulty}
      </span>
      <span>${escHtml(question.typeOriginal || question.type)}</span>
      <span>${escHtml(question.module)}</span>
    </div>
  `;

  const stem = `<div class="q-text">${renderBlank(question.question)}</div>`;

  const opts = question.options.map((opt, i) => `
    <button class="opt" data-idx="${i}">
      <span class="opt-letter">${LETTERS[i]}</span>${escHtml(opt)}
    </button>
  `).join('');

  const explanation = question.explanation
    ? `<div class="q-explain" id="qexplain">
        ${escHtml(question.explanation)}
        ${question.translation ? `<div class="q-translation">${escHtml(question.translation)}</div>` : ''}
        ${question.vocabulary?.length ? `<div class="q-vocab">${question.vocabulary.map(v => `<span><b>${escHtml(v.word)}</b> ${escHtml(v.meaning)}</span>`).join('')}</div>` : ''}
       </div>`
    : '';

  el.innerHTML = `
    <div class="q-card">
      ${meta}
      ${stem}
      <div class="opt-list">${opts}</div>
      ${explanation}
    </div>
  `;

  // Bind option clicks
  el.querySelectorAll('.opt').forEach(btn => {
    btn.addEventListener('click', () => {
      if (answered) return;
      answered = true;

      const picked = parseInt(btn.dataset.idx);
      const correct = question.answer;
      const isCorrect = picked === correct;

      // Style all buttons
      el.querySelectorAll('.opt').forEach((b, i) => {
        if (i === correct) b.classList.add('correct');
        else if (i === picked) b.classList.add('wrong');
        else b.classList.add('disabled');
      });

      // Show explanation
      const explEl = el.querySelector('#qexplain');
      if (explEl) {
        explEl.classList.add('show');
        if (!isCorrect) explEl.classList.add('wrong');
      }

      if (answerCallback) {
        answerCallback({ picked, correct, isCorrect });
      }
    });
  });

  return {
    el,
    onAnswer(cb) { answerCallback = cb; },
  };
}
