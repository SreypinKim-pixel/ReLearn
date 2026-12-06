
import { fetchQuizById } from '../utils/quizLoader.js';
import { saveQuizAttempt } from '../utils/storage.js';
import { escapeHtml } from '../utils/dom.js';
import { icon } from '../components/icons.js';

const root = document.getElementById('quiz-runner');
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const PART_SIZE = 15;

let quiz = null;
let currentPart = 1;
let currentIndex = 0;
let answers = [];

function renderError(message) {
  root.innerHTML = `
    <div class="state-card">
      <img src="/assets/images/totoro.jpg" alt="Totoro mascot" />
      <h2>Quiz not found</h2>
      <p>${escapeHtml(message)}</p>
      <div class="state-actions">
        <a class="btn btn-primary" href="/pages/quizzes.html">Choose a Quiz</a>
        <a class="btn btn-ghost" href="/">Back to Home</a>
      </div>
    </div>
  `;
}

function getPartInfo() {
  const total = quiz.questions.length;
  const totalParts = Math.ceil(total / PART_SIZE);

  currentPart = Math.floor(currentIndex / PART_SIZE) + 1;

  const startIndex = (currentPart - 1) * PART_SIZE;
  const endIndex = Math.min(startIndex + PART_SIZE, total);

  const answered = answers.filter(
    (answer, index) =>
      typeof answer === 'number' &&
      index >= startIndex &&
      index < endIndex
  ).length;

  return {
    totalParts,
    startIndex,
    endIndex,
    partQuestionCount: endIndex - startIndex,
    partAnsweredCount: answered,
  };
}

function saveQuizProgress(isComplete = false) {
  if (!quiz) return;

  currentPart = Math.floor(currentIndex / PART_SIZE) + 1;

  const progress = {
    quizId: quiz.id,
    quizTitle: quiz.title,
    currentPart,
    currentIndex,
    answers,
    totalQuestions: quiz.questions.length,
    completedAt: new Date().toISOString(),
    isComplete,
  };

  try {
    localStorage.setItem(
      `relearn_quiz_progress_${quiz.id}`,
      JSON.stringify(progress)
    );
  } catch (error) {
    console.warn('Could not save quiz progress:', error);
  }
}

function restoreQuizProgress() {
  if (!quiz) return;

  try {
    const saved = localStorage.getItem(
      `relearn_quiz_progress_${quiz.id}`
    );

    if (!saved) {
      answers = new Array(quiz.questions.length).fill(null);
      currentIndex = 0;
      return;
    }

    const progress = JSON.parse(saved);

    // Restore answers without losing the original question count.
    answers = new Array(quiz.questions.length).fill(null);

    if (Array.isArray(progress.answers)) {
      progress.answers.forEach((answer, index) => {
        if (
          index < answers.length &&
          Number.isInteger(answer) &&
          answer >= 0 &&
          answer < quiz.questions[index].options.length
        ) {
          answers[index] = answer;
        }
      });
    }

    currentIndex = Math.min(
      Math.max(Number(progress.currentIndex) || 0, 0),
      Math.max(quiz.questions.length - 1, 0)
    );

    currentPart = Math.floor(currentIndex / PART_SIZE) + 1;
  } catch (error) {
    console.warn('Could not restore quiz progress:', error);
    answers = new Array(quiz.questions.length).fill(null);
    currentIndex = 0;
    currentPart = 1;
  }
}

function renderQuestion() {
  const questions = quiz.questions || [];
  const total = questions.length;

  if (!total) {
    renderError('This quiz does not contain any questions yet.');
    return;
  }

  const q = questions[currentIndex];
  const selected = answers[currentIndex];
  const hasAnswered = typeof selected === 'number';
  const isCorrectChoice = hasAnswered && selected === q.correctIndex;

  const answeredCount = answers.filter(
    (answer) => typeof answer === 'number'
  ).length;

  const allAnswered = answeredCount === total;
  const progressPct = Math.round((answeredCount / total) * 100);

  const {
    totalParts,
    startIndex,
    endIndex,
    partQuestionCount,
    partAnsweredCount,
  } = getPartInfo();

  const partProgressPct = Math.round(
    (partAnsweredCount / partQuestionCount) * 100
  );

  const isPartCompleted =
    currentIndex === endIndex - 1 &&
    partAnsweredCount === partQuestionCount;

  const isFinalPart = currentPart === totalParts;

  const sectionOverview = Array.from(
    { length: totalParts },
    (_, index) => {
      const partNumber = index + 1;
      const partStart = index * PART_SIZE;
      const partEnd = Math.min(partStart + PART_SIZE, total);

      const partAnswered = answers.filter(
        (answer, answerIndex) =>
          typeof answer === 'number' &&
          answerIndex >= partStart &&
          answerIndex < partEnd
      ).length;

      const partTotal = partEnd - partStart;
      const completed = partAnswered === partTotal;

      return `
        <div class="quiz-section-chip
          ${partNumber === currentPart ? 'is-current' : ''}
          ${completed ? 'is-completed' : ''}"
        >
          <span class="quiz-section-number">
            ${completed ? '✓' : `0${partNumber}`.slice(-2)}
          </span>

          <span class="quiz-section-info">
            <strong>Part ${partNumber}</strong>
            <small>${partAnswered}/${partTotal} answered</small>
          </span>
        </div>
      `;
    }
  ).join('');

  const optionFeedback = hasAnswered
    ? q.optionExplanations?.[selected]
    : null;

  const feedbackText = optionFeedback || q.explanation || '';

  root.innerHTML = `
    <div class="quiz-shell">

      <div class="quiz-topbar">
        <a class="quiz-back-link" href="/pages/quizzes.html">
          ← Quizzes
        </a>

        <span class="quiz-title-inline">
          ${escapeHtml(quiz.title)}
        </span>
      </div>

      <!-- Overall progress -->
      <div class="quiz-progress-wrap">

        <div class="quiz-progress-meta">
          <span>Question ${currentIndex + 1} of ${total}</span>
          <span>${answeredCount} / ${total} answered</span>
        </div>

        <div
          class="progress-track"
          role="progressbar"
          aria-label="Overall quiz progress"
          aria-valuenow="${progressPct}"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <div
            class="progress-fill"
            style="width: ${progressPct}%"
          ></div>
        </div>

      </div>

      <!-- Section overview -->
      <div class="quiz-sections-panel">

        <div class="quiz-sections-heading">
          <div>
            <span class="quiz-section-kicker">YOUR QUIZ JOURNEY</span>
            <h3>Learning sections</h3>
          </div>

          <span class="quiz-part-count">
            Part ${currentPart} of ${totalParts}
          </span>
        </div>

        <div class="quiz-sections-list">
          ${sectionOverview}
        </div>

        <div class="quiz-part-progress">
          <div class="quiz-part-progress-label">
            <span>Current section progress</span>
            <strong>${partAnsweredCount}/${partQuestionCount}</strong>
          </div>

          <div class="progress-track">
            <div
              class="progress-fill"
              style="width: ${partProgressPct}%"
            ></div>
          </div>
        </div>

      </div>

      <article class="card question-card">

        <div>
          <span class="quiz-subject">
            ${escapeHtml(q.topic || 'Question')}
          </span>
        </div>

        <h1 class="question-title">
          ${escapeHtml(q.question)}
        </h1>

        <div class="options-list" role="radiogroup" aria-label="Answer choices">

          ${q.options
            .map((option, index) => {
              let stateClass = '';

              if (hasAnswered) {
                if (index === q.correctIndex) {
                  stateClass = 'is-correct';
                } else if (index === selected) {
                  stateClass = 'is-wrong';
                }
              }

              return `
                <button
                  type="button"
                  class="option-btn ${stateClass}"
                  data-option-index="${index}"
                  aria-pressed="${selected === index}"
                  ${hasAnswered ? 'disabled' : ''}
                >
                  <span class="option-letter">
                    ${LETTERS[index] || index + 1}
                  </span>

                  <span>${escapeHtml(option)}</span>
                </button>
              `;
            })
            .join('')}

        </div>

        ${
          hasAnswered
            ? `
              <div
                class="notice-banner ${isCorrectChoice ? 'is-success' : 'is-error'}"
                role="status"
                style="margin-bottom:0;"
              >
                ${icon(isCorrectChoice ? 'checkCircle' : 'xCircle')}

                <div>
                  <strong>
                    ${isCorrectChoice ? 'Correct!' : 'Incorrect'}
                  </strong>

                  <p>
                    ${
                      isCorrectChoice
                        ? 'Great job! '
                        : `The correct answer is ${
                            LETTERS[q.correctIndex] || q.correctIndex + 1
                          }: "${escapeHtml(q.options[q.correctIndex])}". `
                    }
                    ${escapeHtml(feedbackText)}
                  </p>
                </div>
              </div>
            `
            : ''
        }

        ${
          isPartCompleted && totalParts > 1
            ? `
              <div class="quiz-milestone" role="status">
                <span class="quiz-milestone-icon">🎉</span>

                <div>
                  <strong>
                    ${isFinalPart ? 'Final section completed!' : 'Section completed!'}
                  </strong>

                  <p>
                    ${
                      isFinalPart
                        ? `Amazing! You have answered all ${total} questions.`
                        : `Great work! You have completed ${endIndex} of ${total} questions. Part ${currentPart + 1} is ready when you are.`
                    }
                  </p>
                </div>
              </div>
            `
            : ''
        }

        <div class="quiz-actions">

          <button
            type="button"
            class="btn btn-ghost"
            id="btn-prev"
            ${currentIndex === 0 ? 'disabled' : ''}
          >
            Previous
          </button>

          ${
            currentIndex < total - 1
              ? `
                <button
                  type="button"
                  class="btn btn-primary"
                  id="btn-next"
                  ${!hasAnswered ? 'disabled' : ''}
                >
                  ${
                    currentIndex === endIndex - 1 && totalParts > 1
                      ? 'Next Section'
                      : 'Next Question'
                  }
                  ${icon('arrow')}
                </button>
              `
              : `
                <button
                  type="button"
                  class="btn btn-primary"
                  id="btn-submit"
                  ${allAnswered ? '' : 'disabled'}
                >
                  Finish &amp; View Results
                </button>
              `
          }

        </div>

        ${
          !hasAnswered
            ? `
              <p class="quiz-answer-reminder">
                Choose an answer to continue to the next question.
              </p>
            `
            : ''
        }

        ${
          currentIndex === total - 1 && !allAnswered
            ? `
              <p class="quiz-answer-reminder">
                Answer all ${total} questions before finishing.
                Use Previous to check unanswered questions.
              </p>
            `
            : ''
        }

      </article>
    </div>
  `;

  // Answer selection
  root.querySelectorAll('[data-option-index]').forEach((button) => {
    button.addEventListener('click', () => {
      if (typeof answers[currentIndex] === 'number') return;

      answers[currentIndex] = Number(button.dataset.optionIndex);

      saveQuizProgress();
      renderQuestion();
    });
  });

  // Previous question
  document.getElementById('btn-prev')?.addEventListener('click', () => {
    if (currentIndex > 0) {
      currentIndex -= 1;
      saveQuizProgress();
      renderQuestion();
    }
  });

  // Next question or section
  document.getElementById('btn-next')?.addEventListener('click', () => {
    if (
      currentIndex < total - 1 &&
      typeof answers[currentIndex] === 'number'
    ) {
      currentIndex += 1;
      saveQuizProgress();
      renderQuestion();
    }
  });

  // Finish quiz
  document.getElementById('btn-submit')?.addEventListener('click', () => {
    if (!allAnswered) return;

    saveQuizProgress(true);

    const attempt = saveQuizAttempt(quiz, answers);
    renderResults(attempt);
  });
}

function renderResults(attempt) {
  const questions = quiz.questions || [];
  const wrongCount = attempt.total - attempt.score;

  root.innerHTML = `
    <div class="quiz-shell results-summary">

      <div class="card">

        <div class="results-hero">
          <div>
            <span class="page-badge">Quiz Complete</span>

            <h1>${escapeHtml(quiz.title)}</h1>

            <p class="lead">
              You answered
              <strong>${attempt.score}</strong> out of
              <strong>${attempt.total}</strong> questions correctly.

              ${
                wrongCount > 0
                  ? `${wrongCount} missed question${wrongCount > 1 ? 's were' : ' was'} added to Relearn My Mistakes.`
                  : 'Perfect score! Every question answered correctly.'
              }
            </p>
          </div>

          <div class="score-circle" aria-label="Score ${attempt.percentage} percent">
            ${attempt.percentage}%
          </div>
        </div>

        <div class="quiz-actions" style="margin-top:20px;">

          <div style="display:flex;gap:10px;flex-wrap:wrap;">

            <button type="button" class="btn btn-primary" id="btn-retake">
              ${icon('refresh')} Retake Quiz
            </button>

            ${
              wrongCount > 0
                ? `
                  <a class="btn btn-ghost" href="/pages/relearn.html">
                    Relearn My Mistakes
                  </a>
                `
                : `
                  <a class="btn btn-ghost" href="/pages/progress.html">
                    View My Progress
                  </a>
                `
            }

          </div>

          <a class="btn btn-ghost" href="/pages/quizzes.html">
            ← Back to Quizzes
          </a>

        </div>
      </div>

      <div class="mistake-list">

        ${questions
          .map((question, index) => {
            const selected = answers[index];
            const isCorrect = selected === question.correctIndex;

            return `
              <article class="card mistake-card">

                <div class="mistake-card-head">

                  <span class="pill ${isCorrect ? 'pill-success' : 'pill-danger'}">
                    ${icon(isCorrect ? 'checkCircle' : 'xCircle')}
                    ${isCorrect ? 'Correct' : 'Incorrect'}
                  </span>

                  <span class="pill pill-neutral">
                    ${escapeHtml(question.topic || 'Question')}
                  </span>

                </div>

                <h3 class="mistake-question" style="white-space:pre-line;">
                  ${index + 1}. ${escapeHtml(question.question)}
                </h3>

                <div class="answer-compare">

                  <div class="answer-box ${isCorrect ? 'is-correct' : 'is-yours'}">
                    <small>Your Answer</small>
                    <span>${escapeHtml(question.options[selected] ?? 'No answer')}</span>
                  </div>

                  <div class="answer-box is-correct">
                    <small>Correct Answer</small>
                    <span>${escapeHtml(question.options[question.correctIndex])}</span>
                  </div>

                </div>

                ${
                  question.explanation
                    ? `
                      <div class="explanation-box">
                        <strong>Explanation</strong>
                        ${escapeHtml(question.explanation)}
                      </div>
                    `
                    : ''
                }

              </article>
            `;
          })
          .join('')}

      </div>
    </div>
  `;

  document.getElementById('btn-retake')?.addEventListener('click', () => {
    currentIndex = 0;
    currentPart = 1;
    answers = new Array(questions.length).fill(null);

    saveQuizProgress();
    renderQuestion();
  });
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const quizId = params.get('id');

  if (!quizId) {
    renderError('No quiz was selected. Pick a quiz from the library to begin.');
    return;
  }

  try {
    quiz = await fetchQuizById(quizId);

    document.title = `${quiz.title} — ReLearn`;

    if (!Array.isArray(quiz.questions) || quiz.questions.length === 0) {
      renderError('This quiz does not contain any questions yet.');
      return;
    }

    restoreQuizProgress();
    renderQuestion();
  } catch (error) {
    renderError(error.message || 'Something went wrong while loading the quiz.');
  }
}

init();
