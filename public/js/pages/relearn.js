import { getMistakes, recordMistakeRetry, formatDate } from '../utils/storage.js';
import { escapeHtml } from '../utils/dom.js';
import { icon } from '../components/icons.js';

const summaryEl = document.getElementById('mistakes-summary');
const filterBar = document.getElementById('mistakes-filter-bar');
const filterTabs = document.getElementById('mistake-filters');
const container = document.getElementById('mistakes-container');

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
let activeFilter = 'needs-review';
let activePracticeKey = null;
let retryFeedback = new Map();

function renderSummary(mistakes) {
  if (mistakes.length === 0) {
    summaryEl.innerHTML = '';
    filterBar.hidden = true;
    return;
  }

  filterBar.hidden = false;
  const needsReview = mistakes.filter((m) => !m.improved).length;
  const improved = mistakes.filter((m) => m.improved).length;

  summaryEl.innerHTML = `
    <div class="mistakes-summary">
      <div class="stat-card">
        <span class="stat-label">Total Logged Mistakes</span>
        <span class="stat-value">${mistakes.length}</span>
        <span class="stat-sub">Saved from your quiz runs</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Still Needs Review</span>
        <span class="stat-value">${needsReview}</span>
        <span class="stat-sub">Practice again to improve</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Improved on Retry</span>
        <span class="stat-value">${improved}</span>
        <span class="stat-sub">Answered correctly later</span>
      </div>
    </div>`;
}

function renderEmptyAll() {
  container.innerHTML = `
    <div class="state-card">
      <img src="/assets/images/totoro.jpg" alt="Totoro mascot" />
      <h2>No mistakes to review yet!</h2>
      <p>
        You haven't missed any quiz questions yet—or you've cleared your progress. Take a quiz and any missed questions will appear here for focused practice.
      </p>
      <div class="state-actions">
        <a class="btn btn-primary" href="/pages/quizzes.html">Start a Quiz</a>
        <a class="btn btn-ghost" href="/pages/progress.html">View My Progress</a>
      </div>
    </div>`;
}

function renderEmptyFilter() {
  const message =
    activeFilter === 'needs-review'
      ? 'Great job! You have improved on every mistake you logged so far.'
      : 'No improved mistakes yet. Click "Practice Again" on a question under Needs Review!';

  container.innerHTML = `
    <div class="state-card">
      <img src="/assets/images/totoro.jpg" alt="Totoro mascot" />
      <h2>Nothing in this view</h2>
      <p>${message}</p>
      <button type="button" class="btn btn-ghost" id="show-all-mistakes">Show All Mistakes</button>
    </div>`;

  document.getElementById('show-all-mistakes')?.addEventListener('click', () => {
    activeFilter = 'all';
    updateFilterButtons();
    render();
  });
}

function renderRetryPanel(item) {
  const feedback = retryFeedback.get(item.key);
  return `
    <div class="retry-panel" data-retry-panel="${escapeHtml(item.key)}">
      <strong style="font-size:0.95rem;">Practice Again — Pick the correct answer:</strong>
      <div class="options-list">
        ${(item.options || [])
          .map((opt, idx) => {
            let extraClass = '';
            if (feedback) {
              if (idx === item.correctIndex) extraClass = 'is-correct';
              else if (idx === feedback.selectedIndex && !feedback.isCorrect) extraClass = 'is-wrong';
            }
            return `
              <button
                type="button"
                class="option-btn ${extraClass}"
                data-retry-choice="${idx}"
                data-mistake-key="${escapeHtml(item.key)}"
              >
                <span class="option-letter">${LETTERS[idx] || idx + 1}</span>
                <span>${escapeHtml(opt)}</span>
              </button>`;
          })
          .join('')}
      </div>
      ${
        feedback
          ? `<div class="notice-banner ${feedback.isCorrect ? 'is-success' : 'is-error'}" style="margin-bottom:0;">
              ${icon(feedback.isCorrect ? 'checkCircle' : 'xCircle')}
              <div>
                <strong>${feedback.isCorrect ? 'Nice improvement!' : 'Not quite yet'}</strong>
                <p>${
                  feedback.isCorrect
                    ? 'You answered correctly and this question is now marked as Improved.'
                    : 'Review the explanation above and give it another try whenever you are ready.'
                }</p>
              </div>
            </div>`
          : ''
      }
    </div>`;
}

function render() {
  const mistakes = getMistakes();
  renderSummary(mistakes);

  if (mistakes.length === 0) {
    renderEmptyAll();
    return;
  }

  const filtered = mistakes.filter((m) => {
    if (activePracticeKey === m.key && retryFeedback.has(m.key)) return true;
    if (activeFilter === 'needs-review') return !m.improved;
    if (activeFilter === 'improved') return m.improved;
    return true;
  });

  if (filtered.length === 0) {
    renderEmptyFilter();
    return;
  }

  container.innerHTML = `
    <div class="mistake-list">
      ${filtered
        .map((item) => {
          const isPracticing = activePracticeKey === item.key;
          const prevText =
            typeof item.previousAnswerIndex === 'number' && item.options?.[item.previousAnswerIndex]
              ? item.options[item.previousAnswerIndex]
              : 'No answer';
          const correctText = item.options?.[item.correctIndex] ?? '';

          return `
            <article class="card mistake-card">
              <div class="mistake-card-head">
                <span class="quiz-subject">${escapeHtml(item.quizTitle)} • ${escapeHtml(item.topic || 'General')}</span>
                <span class="pill ${item.improved ? 'pill-success' : 'pill-warning'}">
                  ${item.improved ? icon('checkCircle') : icon('alert')}
                  ${item.improved ? `Improved (${item.retryCount || 1} retr${item.retryCount === 1 ? 'y' : 'ies'})` : 'Needs Review'}
                </span>
              </div>

              <h2 class="mistake-question">${escapeHtml(item.question)}</h2>

              <div class="answer-compare">
                <div class="answer-box is-yours">
                  <small>Your Previous Answer</small>
                  <span>${escapeHtml(prevText)}</span>
                </div>
                <div class="answer-box is-correct">
                  <small>Correct Answer</small>
                  <span>${escapeHtml(correctText)}</span>
                </div>
              </div>

              ${
                item.explanation
                  ? `<div class="explanation-box"><strong>Explanation</strong>${escapeHtml(item.explanation)}</div>`
                  : ''
              }

              <div class="mistake-actions">
                <span style="font-size:0.84rem;color:var(--muted);">
                  Logged ${formatDate(item.lastAttemptedAt)} • Retries: ${item.retryCount || 0}
                </span>
                <button
                  type="button"
                  class="btn ${isPracticing ? 'btn-ghost' : 'btn-primary'}"
                  data-toggle-practice="${escapeHtml(item.key)}"
                >
                  ${icon('refresh')} ${isPracticing ? 'Hide Practice' : 'Practice Again'}
                </button>
              </div>

              ${isPracticing ? renderRetryPanel(item) : ''}
            </article>`;
        })
        .join('')}
    </div>`;

  container.querySelectorAll('[data-toggle-practice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.togglePractice;
      activePracticeKey = activePracticeKey === key ? null : key;
      render();
    });
  });

  container.querySelectorAll('[data-retry-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.mistakeKey;
      const selectedIndex = Number(btn.dataset.retryChoice);
      const updated = recordMistakeRetry(key, selectedIndex);
      if (updated) {
        retryFeedback.set(key, {
          selectedIndex,
          isCorrect: selectedIndex === updated.correctIndex,
        });
      }
      render();
    });
  });
}

function updateFilterButtons() {
  filterTabs?.querySelectorAll('.filter-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.filter === activeFilter);
  });
}

filterTabs?.addEventListener('click', (e) => {
  const btn = e.target.closest('.filter-tab');
  if (!btn) return;
  activeFilter = btn.dataset.filter;
  updateFilterButtons();
  render();
});

render();
