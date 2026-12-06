import { fetchQuizCatalog } from '../utils/quizLoader.js';
import {
  getAttempts,
  getMistakes,
  getProgressStats,
  getQuizSummary,
  clearAllProgress,
  formatDate,
} from '../utils/storage.js';
import { escapeHtml } from '../utils/dom.js';
import { icon } from '../components/icons.js';

const root = document.getElementById('progress-root');
const headerActions = document.getElementById('progress-header-actions');

let confirmReset = false;

function renderEmptyState() {
  root.innerHTML = `
    <div class="state-card">
      <img src="/assets/images/totoro.jpg" alt="Totoro mascot" />
      <h2>Welcome! Ready for your first quiz?</h2>
      <p>
        You haven't completed any quizzes in this browser yet. Once you finish your first quiz, your scores, chart, focus areas, and history will show up right here.
      </p>
      <div class="state-actions">
        <a class="btn btn-primary" href="/pages/quizzes.html">Choose a Quiz</a>
        <a class="btn btn-ghost" href="/">Back to Home</a>
      </div>
    </div>`;
}

function getWeakAreas(catalog, mistakes) {
  const areas = [];

  // Quizzes with best score under 80%
  catalog.forEach((quiz) => {
    const summary = getQuizSummary(quiz.id);
    if (summary.attempted && summary.bestScore < 80) {
      areas.push({
        label: quiz.title,
        detail: `Best score: ${summary.bestScore}%`,
        href: `/pages/quiz.html?id=${encodeURIComponent(quiz.id)}`,
        action: 'Practice Quiz',
      });
    }
  });

  // Topics with unimproved mistakes
  const topicCounts = new Map();
  mistakes
    .filter((m) => !m.improved)
    .forEach((m) => {
      const topic = m.topic || m.quizTitle;
      topicCounts.set(topic, (topicCounts.get(topic) || 0) + 1);
    });

  topicCounts.forEach((count, topic) => {
    areas.push({
      label: topic,
      detail: `${count} unreviewed mistake${count > 1 ? 's' : ''}`,
      href: '/pages/relearn.html',
      action: 'Review',
    });
  });

  return areas;
}

function renderDashboard(catalog) {
  const attempts = getAttempts();
  const mistakes = getMistakes();
  const stats = getProgressStats();

  // Remove any previously added reset button
  document.getElementById('reset-progress-btn')?.remove();

  if (attempts.length === 0) {
    renderEmptyState();
    return;
  }

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.id = 'reset-progress-btn';
  resetBtn.className = 'btn btn-ghost';
  resetBtn.innerHTML = `${icon('trash')} Reset Progress`;
  resetBtn.addEventListener('click', () => {
    confirmReset = !confirmReset;
    renderDashboard(catalog);
  });
  headerActions.append(resetBtn);

  const weakAreas = getWeakAreas(catalog, mistakes);

  root.innerHTML = `
    ${
      confirmReset
        ? `<div class="notice-banner is-warning" role="alert">
            ${icon('alert')}
            <div style="flex:1;">
              <strong>Clear all saved progress in this browser?</strong>
              <p>This removes your quiz history (${attempts.length} attempt${attempts.length === 1 ? '' : 's'}) and logged mistakes (${mistakes.length}) from localStorage. This cannot be undone.</p>
              <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;">
                <button type="button" class="btn btn-primary" id="confirm-clear-btn">Yes, Clear My Data</button>
                <button type="button" class="btn btn-ghost" id="cancel-clear-btn">Cancel</button>
              </div>
            </div>
          </div>`
        : ''
    }

    <div class="stats-grid">
      <div class="stat-card">
        <span class="stat-label">Quizzes Attempted</span>
        <span class="stat-value">${stats.totalAttempts}</span>
        <span class="stat-sub">Total completed runs</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Completed Quizzes</span>
        <span class="stat-value">${stats.uniqueQuizzesCompleted} / ${catalog.length}</span>
        <span class="stat-sub">Unique quizzes finished</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Average Score</span>
        <span class="stat-value">${stats.averageScore}%</span>
        <span class="stat-sub">Across all attempts</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Questions Answered</span>
        <span class="stat-value">${stats.totalQuestionsAnswered}</span>
        <span class="stat-sub">${stats.activeMistakesCount} active mistake${stats.activeMistakesCount === 1 ? '' : 's'} to review</span>
      </div>
    </div>

    <div class="dashboard-grid">
      <section class="card" aria-labelledby="chart-title">
        <h2 id="chart-title">Best Score by Quiz</h2>
        <p style="color:var(--muted);font-size:0.9rem;margin-top:4px;">Progress across the ${catalog.length} available quizzes.</p>
        <div class="bar-chart">
          ${catalog
            .map((quiz) => {
              const summary = getQuizSummary(quiz.id);
              const pct = summary.attempted ? summary.bestScore : 0;
              return `
                <div class="bar-row">
                  <div class="bar-row-head">
                    <span>${escapeHtml(quiz.title)}</span>
                    <span>${summary.attempted ? `${pct}%` : 'Not attempted'}</span>
                  </div>
                  <div class="progress-track" aria-label="${escapeHtml(quiz.title)}: ${pct}%">
                    <div class="progress-fill" style="width:${pct}%"></div>
                  </div>
                </div>`;
            })
            .join('')}
        </div>
      </section>

      <section class="card" aria-labelledby="focus-title">
        <h2 id="focus-title">Areas Needing Practice</h2>
        <p style="color:var(--muted);font-size:0.9rem;margin-top:4px;">Topics with mistakes or quizzes below 80%.</p>
        ${
          weakAreas.length > 0
            ? `<div class="focus-list">
                ${weakAreas
                  .map(
                    (area) => `
                    <div class="focus-item">
                      <div>
                        <div style="font-weight:700;font-size:0.95rem;">${escapeHtml(area.label)}</div>
                        <div style="font-size:0.84rem;color:var(--muted);">${escapeHtml(area.detail)}</div>
                      </div>
                      <a class="btn btn-ghost" style="min-height:38px;padding:0 14px;font-size:0.85rem;" href="${area.href}">${area.action}</a>
                    </div>`
                  )
                  .join('')}
              </div>`
            : `<div class="notice-banner is-success" style="margin-top:16px;margin-bottom:0;">
                ${icon('award')}
                <div>
                  <strong>Looking strong!</strong>
                  <p>No weak areas flagged right now. Try another quiz or keep your streak going.</p>
                </div>
              </div>`
        }
      </section>
    </div>

    <section class="card" aria-labelledby="history-title">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <h2 id="history-title">Quiz History</h2>
        <span class="pill">${attempts.length} recorded run${attempts.length === 1 ? '' : 's'}</span>
      </div>
      <div class="history-list">
        ${attempts
          .map(
            (attempt) => `
            <div class="history-item">
              <div>
                <div style="font-weight:700;">${escapeHtml(attempt.quizTitle)}</div>
                <div class="history-item-meta">Completed on ${formatDate(attempt.completedAt)} • ${attempt.score} / ${attempt.total} correct</div>
              </div>
              <div style="display:flex;align-items:center;gap:10px;">
                <span class="pill ${attempt.percentage >= 80 ? 'pill-success' : attempt.percentage >= 50 ? 'pill-warning' : 'pill-danger'}">
                  ${attempt.percentage}%
                </span>
                <a class="btn btn-ghost" style="min-height:38px;padding:0 14px;font-size:0.85rem;" href="/pages/quiz.html?id=${encodeURIComponent(attempt.quizId)}">Retake</a>
              </div>
            </div>`
          )
          .join('')}
      </div>
    </section>`;

  document.getElementById('confirm-clear-btn')?.addEventListener('click', () => {
    clearAllProgress();
    confirmReset = false;
    renderDashboard(catalog);
  });

  document.getElementById('cancel-clear-btn')?.addEventListener('click', () => {
    confirmReset = false;
    renderDashboard(catalog);
  });
}

async function init() {
  try {
    const catalog = await fetchQuizCatalog();
    renderDashboard(catalog);
  } catch (err) {
    root.innerHTML = `
      <div class="notice-banner is-error" role="alert">
        ${icon('alert')}
        <div>
          <strong>Could not load quiz catalog</strong>
          <p>${escapeHtml(err.message)}</p>
        </div>
      </div>`;
  }
}

init();
