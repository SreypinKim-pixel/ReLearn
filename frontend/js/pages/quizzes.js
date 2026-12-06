
import { fetchQuizCatalog } from '../utils/quizLoader.js';
import { getQuizSummary, formatDate } from '../utils/storage.js';
import { escapeHtml } from '../utils/dom.js';
import { icon } from '../components/icons.js';

const container = document.getElementById('quizzes-container');
const filterTabs = document.getElementById('quiz-filters');

let allQuizzes = [];
let activeFilter = 'all';

// ---------- Smooth Page Transition ----------

function showPageTransition(url) {
  let transition = document.querySelector('.page-transition');

  if (!transition) {
    transition = document.createElement('div');
    transition.className = 'page-transition';

    transition.innerHTML = `
      <img src="/assets/images/totoro.jpg" alt="ReLearn mascot">
      <p>Preparing your learning adventure...</p>
      <div class="loading-dots">
        <span></span>
        <span></span>
        <span></span>
      </div>
      <span>Getting everything ready for you</span>
    `;

    document.body.appendChild(transition);
  }

  // Prevent repeated navigation clicks.
  transition.classList.add('is-visible');

  setTimeout(() => {
    window.location.href = url;
  }, 450);
}

// ---------- Quiz Helpers ----------

function difficultyClass(difficulty) {
  const normalized = (difficulty || '').toLowerCase();
  if (normalized === 'beginner' || normalized === 'easy') return 'pill-success';
  if (normalized === 'intermediate' || normalized === 'medium') return 'pill-warning';
  if (normalized === 'advanced' || normalized === 'hard') return 'pill-danger';
  return 'pill-neutral';
}

function getQuizPartInfo(quiz) {
  const questions = quiz.chunks || quiz.questions || [];

  if (!questions.length || (quiz.chunks && quiz.chunks.length <= 1)) {
    return null;
  }

  const totalQuestions = quiz.chunks
    ? quiz.chunks.reduce((sum, chunk) => sum + chunk.questions.length, 0)
    : questions.length;

  const firstPart = quiz.chunks[0];
  const lastPart = quiz.chunks[quiz.chunks.length - 1];

  return {
    totalParts: quiz.chunks.length,
    totalQuestions,
    firstPartQuestions: firstPart ? firstPart.questions.length : 0,
    lastPartQuestions: lastPart ? lastPart.questions.length : 0,
  };
}

// ---------- Render Quizzes ----------

function renderQuizzes() {
  const enriched = allQuizzes.map((quiz) => ({
    ...quiz,
    summary: getQuizSummary(quiz.id),
  }));

  const filtered = enriched.filter((q) => {
    if (activeFilter === 'completed') return q.summary.attempted;
    if (activeFilter === 'not-started') return !q.summary.attempted;
    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="state-card">
        <img src="/assets/images/totoro.jpg" alt="Totoro mascot" />
        <h2>No quizzes match this filter</h2>
        <p>Try switching back to "All Quizzes" to view all available practice sets.</p>
        <button class="btn btn-primary" type="button" id="reset-quiz-filter">Show All Quizzes</button>
      </div>`;

    document.getElementById('reset-quiz-filter')?.addEventListener('click', () => {
      activeFilter = 'all';
      updateFilterButtons();
      renderQuizzes();
    });

    return;
  }

  container.innerHTML = `
    <div class="quiz-grid">
      ${filtered.map((quiz) => {
        const partInfo = getQuizPartInfo(quiz);
        const { summary } = quiz;
        const quizUrl = `/pages/quiz.html?id=${encodeURIComponent(quiz.id)}`;

        const statusBadge = summary.attempted
          ? `<span class="pill pill-success">${icon('checkCircle')} Best ${summary.bestScore}%</span>`
          : `<span class="pill ${difficultyClass(quiz.difficulty)}">${escapeHtml(quiz.difficulty || 'Standard')}</span>`;

        const attemptNote = summary.attempted
          ? `<span>${escapeHtml(quiz.difficulty || 'Standard')} • Last ${summary.latestScore}% (${formatDate(summary.lastCompletedAt)})</span>`
          : `<span>Not started</span>`;

        const partBadge = partInfo
          ? `<span class="pill pill-neutral" style="font-size:0.72rem; margin-top:4px;">Part of ${partInfo.totalParts} parts (${partInfo.totalQuestions} questions)</span>`
          : '';

        return `
          <article class="quiz-card" data-quiz-url="${quizUrl}" tabindex="0" role="link" aria-label="Open ${escapeHtml(quiz.title)} quiz">
            <div class="quiz-card-top">
              <span class="quiz-subject">${escapeHtml(quiz.subject || 'General')}</span>
              ${statusBadge}
              ${partBadge}
            </div>

            <h2>${escapeHtml(quiz.title)}</h2>
            <p>${escapeHtml(quiz.description)}</p>

            <div class="quiz-meta">
              <span>${quiz.questionCount} Questions</span>
              ${attemptNote}
            </div>

            <div class="quiz-card-footer">
              <a class="btn btn-primary" href="${quizUrl}">
                ${summary.attempted ? 'Practice Again' : 'Start Quiz'} ${icon('arrow')}
              </a>
            </div>
          </article>`;
      }).join('')}
    </div>`;

  // Clicking anywhere on the card opens the quiz with a transition.
  container.querySelectorAll('.quiz-card[data-quiz-url]').forEach((card) => {
    card.addEventListener('click', (e) => {
      // Let the Start Quiz link handle its own click.
      if (e.target.closest('a, button')) return;

      showPageTransition(card.dataset.quizUrl);
    });

    // Keyboard accessibility.
    card.addEventListener('keydown', (e) => {
      if (e.target !== card) return;

      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        showPageTransition(card.dataset.quizUrl);
      }
    });
  });
}

// ---------- Filter Buttons ----------

function updateFilterButtons() {
  if (!filterTabs) return;

  filterTabs.querySelectorAll('.filter-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.filter === activeFilter);
  });
}

// ---------- Initialize ----------

async function init() {
  if (!container) return;

  filterTabs?.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-tab');
    if (!btn) return;

    activeFilter = btn.dataset.filter;
    updateFilterButtons();
    renderQuizzes();
  });

  try {
    allQuizzes = await fetchQuizCatalog();
    renderQuizzes();
  } catch (err) {
    container.innerHTML = `
      <div class="notice-banner is-error" role="alert">
        ${icon('alert')}
        <div>
          <strong>Unable to load quizzes</strong>
          <p>${escapeHtml(err.message)} Please refresh the page or check that the quiz JSON files exist in <code>/data/quizzes/</code>.</p>
        </div>
      </div>`;
  }
}

init();
