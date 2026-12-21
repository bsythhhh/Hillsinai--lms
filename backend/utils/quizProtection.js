const Quiz = require("../models/Quiz");
const QuizAttempt = require("../models/QuizAttempt");

const QUIZ_PROTECTED_MESSAGE =
  "This question appears to be from a Hillsinai LMS quiz or examination. I cannot provide its answer. Please study the related topic, and I can help you understand the concept without revealing the answer.";

const ACTIVE_QUIZ_MESSAGE =
  "You currently have an active Hillsinai LMS quiz or examination in progress. AI assistance is disabled during active assessments.";

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
  "of", "in", "on", "at", "to", "for", "with", "by", "from", "as",
  "which", "what", "who", "whom", "whose", "where", "when", "why", "how",
  "this", "that", "these", "those", "following", "correct", "option",
  "choose", "select", "identify", "answer", "question", "please", "tell",
  "me", "give", "solve", "explain", "step", "steps", "mcq", "true", "false"
]);

function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/^[a-d]\)\s*/gim, " ")
    .replace(/\b[a-d]\.\s*/gi, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizeMeaningful(text) {
  const norm = normalizeText(text);
  if (!norm) return [];
  return norm.split(" ").filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

function bigrams(str) {
  const s = str.replace(/\s+/g, " ");
  const set = new Set();
  for (let i = 0; i < s.length - 1; i++) {
    set.add(s.slice(i, i + 2));
  }
  return set;
}

function diceSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const bgA = bigrams(a);
  const bgB = bigrams(b);
  let overlap = 0;
  for (const g of bgA) {
    if (bgB.has(g)) overlap++;
  }
  return (2 * overlap) / (bgA.size + bgB.size);
}

function jaccardTokens(tokensA, tokensB) {
  if (!tokensA.length || !tokensB.length) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let inter = 0;
  for (const t of setA) {
    if (setB.has(t)) inter++;
  }
  const union = setA.size + setB.size - inter;
  return union ? inter / union : 0;
}

function isProtectedQuestionMatch(promptText, quizQuestion) {
  const normPrompt = normalizeText(promptText);
  const normQ = normalizeText(quizQuestion.q);
  if (!normPrompt || !normQ) return false;

  // 1. Exact or near-exact substring containment
  if (normPrompt === normQ) return true;
  if (normQ.length >= 16 && normPrompt.includes(normQ)) return true;
  if (normPrompt.length >= 18 && normQ.includes(normPrompt)) return true;

  // 2. Fuzzy bigram similarity on normalized text
  const dice = diceSimilarity(normPrompt, normQ);
  if (dice >= 0.72) return true;

  // 3. Meaningful token overlap (catches reworded / shortened questions)
  const promptTokens = tokenizeMeaningful(promptText);
  const qTokens = tokenizeMeaningful(quizQuestion.q);
  const jaccard = jaccardTokens(promptTokens, qTokens);
  if (jaccard >= 0.55) return true;

  // High overlap relative to the shorter token set (e.g. student adds "give me answer for ...")
  if (promptTokens.length >= 3 && qTokens.length >= 3) {
    const qSet = new Set(qTokens);
    let hits = 0;
    for (const t of promptTokens) {
      if (qSet.has(t)) hits++;
    }
    const containmentRatio = hits / Math.min(promptTokens.length, qTokens.length);
    if (containmentRatio >= 0.75) return true;
  }

  // 4. Rearranged / pasted MCQ options check (never exposes answer, only checks option text presence)
  const opts = Array.isArray(quizQuestion.options) ? quizQuestion.options : [];
  if (opts.length >= 2) {
    let matchedOpts = 0;
    for (const opt of opts) {
      const normOpt = normalizeText(opt);
      if (normOpt.length >= 2 && normPrompt.includes(normOpt)) {
        matchedOpts++;
      }
    }
    if (matchedOpts >= 2 && (jaccard >= 0.25 || dice >= 0.35 || matchedOpts >= 3)) {
      return true;
    }
  }

  return false;
}

async function hasActiveStudentQuiz(studentId) {
  if (!studentId) return false;
  const openAttempts = await QuizAttempt.find({
    studentId,
    $or: [{ submittedAt: "" }, { submittedAt: { $exists: false } }]
  }).lean();

  if (!openAttempts.length) return false;
  const quizIds = openAttempts.map((a) => a.quizId);
  const quizzes = await Quiz.find({ _id: { $in: quizIds } }).select("startTime endTime").lean();
  const nowMs = Date.now();

  return quizzes.some((q) => {
    const startMs = q.startTime ? new Date(q.startTime).getTime() : NaN;
    const endMs = q.endTime ? new Date(q.endTime).getTime() : NaN;
    const started = Number.isNaN(startMs) || nowMs >= startMs;
    const notEnded = Number.isNaN(endMs) || nowMs <= endMs;
    return started && notEnded;
  });
}

async function checkStudentPromptAgainstQuizBank({ promptText, studentId }) {
  try {
    // 1. Active assessment check from backend DB (never trust browser)
    const activeQuiz = await hasActiveStudentQuiz(studentId);
    if (activeQuiz) {
      return { blocked: true, reason: "active_quiz", reply: ACTIVE_QUIZ_MESSAGE };
    }

    // 2. Check all existing quizzes in the question bank (ongoing, upcoming, or ended)
    // Only fetch question text & options; NEVER fetch/use answer index for AI
    const quizzes = await Quiz.find({}).select("questions.q questions.options").lean();
    for (const quiz of quizzes) {
      const questions = Array.isArray(quiz.questions) ? quiz.questions : [];
      for (const qItem of questions) {
        if (isProtectedQuestionMatch(promptText, qItem)) {
          return { blocked: true, reason: "quiz_bank_match", reply: QUIZ_PROTECTED_MESSAGE };
        }
      }
    }

    return { blocked: false };
  } catch (err) {
    // Fail safely: if question matching is unavailable, do not answer potentially protected questions
    console.error("Quiz protection check failed safely:", err.message);
    return {
      blocked: true,
      reason: "protection_unavailable",
      reply: QUIZ_PROTECTED_MESSAGE
    };
  }
}

module.exports = {
  QUIZ_PROTECTED_MESSAGE,
  ACTIVE_QUIZ_MESSAGE,
  checkStudentPromptAgainstQuizBank,
  isProtectedQuestionMatch
};
