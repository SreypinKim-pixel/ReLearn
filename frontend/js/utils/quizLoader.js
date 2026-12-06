// Loads quiz metadata and full quiz JSON files from /data/quizzes/

export async function fetchQuizCatalog() {
  const res = await fetch('/data/quizzes/index.json');
  if (!res.ok) {
    throw new Error(`Could not load quiz list (HTTP ${res.status}).`);
  }
  const data = await res.json();
  return Array.isArray(data.quizzes) ? data.quizzes : [];
}

function normalizeQuestion(q) {
  const correctIndex = typeof q.correctIndex === 'number' ? q.correctIndex : q.answer;
  return {
    ...q,
    correctIndex,
  };
}

// Chunk a quiz into parts of 15 questions each
function chunkQuiz(quiz) {
  const questions = quiz.questions || [];
  const chunkSize = 15;
  const chunks = [];
  for (let i = 0; i < questions.length; i += chunkSize) {
    chunks.push({
      partNumber: Math.floor(i / chunkSize) + 1,
      totalParts: Math.ceil(questions.length / chunkSize),
      startIndex: i,
      endIndex: Math.min(i + chunkSize, questions.length),
      questions: questions.slice(i, i + chunkSize),
    });
  }
  return {
    ...quiz,
    chunks,
    currentPart: 1,
    answeredPerPart: new Array(chunks.length).fill(0),
    scoresPerPart: new Array(chunks.length).fill(0),
  };
}

export async function fetchQuizById(quizId) {
  const catalog = await fetchQuizCatalog();
  const entry = catalog.find((q) => q.id === quizId);
  if (!entry) {
    throw new Error(`Quiz "${quizId}" was not found.`);
  }
  const res = await fetch(`/data/quizzes/${entry.file}`);
  if (!res.ok) {
    throw new Error(`Could not load quiz file "${entry.file}" (HTTP ${res.status}).`);
  }
  const quiz = await res.json();
  const enriched = { ...entry, ...quiz, id: entry.id, title: entry.title || quiz.title, subject: quiz.subject || quiz.category || entry.subject || 'General', questions: Array.isArray(quiz.questions) ? quiz.questions.map(normalizeQuestion) : [] };
  return chunkQuiz(enriched);
}
