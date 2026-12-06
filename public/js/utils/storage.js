// Browser storage helper for student progress, quiz attempts, and mistake review.
// All data stays in this browser's localStorage (no backend database yet).

const ATTEMPTS_KEY = 'relearn_attempts_v1';
const MISTAKES_KEY = 'relearn_mistakes_v1';

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function getAttempts() {
  const attempts = readJson(ATTEMPTS_KEY, []);
  return Array.isArray(attempts) ? attempts : [];
}

export function getMistakes() {
  const mistakes = readJson(MISTAKES_KEY, []);
  return Array.isArray(mistakes) ? mistakes : [];
}

/**
 * Saves a completed quiz attempt and updates the student's mistakes list.
 * @param {object} quiz - Full quiz object loaded from /data/quizzes/
 * @param {number[]} selectedIndices - Selected option index per question
 */
export function saveQuizAttempt(quiz, selectedIndices) {
  const questions = Array.isArray(quiz.questions) ? quiz.questions : [];
  let correctCount = 0;

  const mistakes = getMistakes();
  const mistakesByKey = new Map(mistakes.map((m) => [m.key, m]));
  const now = new Date().toISOString();

  const answerRecords = questions.map((q, idx) => {
    const selectedIndex = selectedIndices[idx];
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) correctCount += 1;

    const key = `${quiz.id}::${q.id}`;
    const existing = mistakesByKey.get(key);

    if (!isCorrect) {
      mistakesByKey.set(key, {
        key,
        quizId: quiz.id,
        quizTitle: quiz.title,
        questionId: q.id,
        topic: q.topic || quiz.subject || 'General',
        question: q.question,
        options: q.options,
        previousAnswerIndex: selectedIndex,
        correctIndex: q.correctIndex,
        explanation: q.explanation || '',
        retryCount: existing ? existing.retryCount : 0,
        improved: false,
        lastAttemptedAt: now,
      });
    } else if (existing && !existing.improved) {
      // Answering it correctly in a fresh quiz run marks it improved too
      mistakesByKey.set(key, {
        ...existing,
        improved: true,
        retryCount: existing.retryCount + 1,
        lastPracticedAt: now,
      });
    }

    return {
      questionId: q.id,
      selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
    };
  });

  const total = questions.length;
  const percentage = total > 0 ? Math.round((correctCount / total) * 100) : 0;

  const attempt = {
    id: `attempt_${Date.now()}`,
    quizId: quiz.id,
    quizTitle: quiz.title,
    subject: quiz.subject || 'General',
    score: correctCount,
    total,
    percentage,
    completedAt: now,
    answers: answerRecords,
  };

  const attempts = [attempt, ...getAttempts()];
  writeJson(ATTEMPTS_KEY, attempts);
  writeJson(MISTAKES_KEY, Array.from(mistakesByKey.values()));

  return attempt;
}

/**
 * Records a retry attempt from the Relearn My Mistakes page.
 */
export function recordMistakeRetry(key, selectedIndex) {
  const mistakes = getMistakes();
  const now = new Date().toISOString();
  let updatedItem = null;

  const next = mistakes.map((item) => {
    if (item.key !== key) return item;
    const isCorrect = selectedIndex === item.correctIndex;
    updatedItem = {
      ...item,
      retryCount: (item.retryCount || 0) + 1,
      improved: isCorrect ? true : item.improved,
      lastRetryCorrect: isCorrect,
      lastRetryAnswerIndex: selectedIndex,
      lastPracticedAt: now,
    };
    return updatedItem;
  });

  writeJson(MISTAKES_KEY, next);
  return updatedItem;
}

export function getQuizSummary(quizId) {
  const attempts = getAttempts().filter((a) => a.quizId === quizId);
  if (attempts.length === 0) {
    return { attempted: false, attemptsCount: 0, bestScore: null, latestScore: null, lastCompletedAt: null };
  }
  const best = attempts.reduce((acc, cur) => (cur.percentage > acc.percentage ? cur : acc), attempts[0]);
  return {
    attempted: true,
    attemptsCount: attempts.length,
    bestScore: best.percentage,
    latestScore: attempts[0].percentage,
    lastCompletedAt: attempts[0].completedAt,
  };
}

export function getProgressStats() {
  const attempts = getAttempts();
  const mistakes = getMistakes();

  const totalAttempts = attempts.length;
  const uniqueQuizzesCompleted = new Set(attempts.map((a) => a.quizId)).size;
  const totalQuestionsAnswered = attempts.reduce((sum, a) => sum + (a.total || 0), 0);
  const averageScore =
    totalAttempts > 0
      ? Math.round(attempts.reduce((sum, a) => sum + (a.percentage || 0), 0) / totalAttempts)
      : 0;

  return {
    totalAttempts,
    uniqueQuizzesCompleted,
    totalQuestionsAnswered,
    averageScore,
    activeMistakesCount: mistakes.filter((m) => !m.improved).length,
    improvedMistakesCount: mistakes.filter((m) => m.improved).length,
  };
}

export function clearAllProgress() {
  try {
    window.localStorage.removeItem(ATTEMPTS_KEY);
    window.localStorage.removeItem(MISTAKES_KEY);
    return true;
  } catch {
    return false;
  }
}

export function formatDate(isoString) {
  if (!isoString) return '—';
  try {
    return new Date(isoString).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return isoString;
  }
}
