/**
 * TOEIC v4 — App entry point
 *
 * Initializes IndexedDB, registers routes, starts router.
 */
import { openDB } from './db/index.js';
import { route, startRouter } from './router.js';
import { renderHome } from './pages/home.js';
import { renderQuiz } from './pages/quiz.js';

async function init() {
  // Open DB first (creates stores if needed)
  await openDB();

  // Register routes
  route('/', (container) => { renderHome(container); });
  route('/quiz', (container, params) => { renderQuiz(container, params); });

  // Start router
  startRouter('app');
}

init().catch(err => {
  console.error('Failed to initialize:', err);
  document.getElementById('app').innerHTML = `
    <div class="wrap" style="padding-top:40px;text-align:center">
      <h2>Failed to load</h2>
      <p>${err.message}</p>
    </div>
  `;
});
