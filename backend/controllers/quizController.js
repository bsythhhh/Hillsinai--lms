const Quiz = require("../models/Quiz");
const QuizAttempt = require("../models/QuizAttempt");
const { createNotification, removeNotificationsBySource } = require("../utils/notify");
const { canTeacherAccessSubject, canTeacherAccessYear } = require("../utils/teacherScope");

const DEFAULT_CAMPUS_UTC_OFFSET_MINS = Number(process.env.CAMPUS_TZ_OFFSET_MINUTES ?? 330);

function parseQuizTimestampMs(val, utcOffsetMins = DEFAULT_CAMPUS_UTC_OFFSET_MINS) {
  if (!val) return NaN;
  const str = String(val).trim();
  if (!str) return NaN;
  // If timezone is already explicit (Z or +HH:MM / -HH:MM), parse directly as UTC epoch ms
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
    return Date.parse(str);
  }
  // Legacy naive datetime-local string (YYYY-MM-DDTHH:mm[:ss]): interpret in campus local timezone
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (match) {
    const [, y, m, d, hh, mm, ss = "0"] = match;
    const utcGuess = Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss));
    return utcGuess - utcOffsetMins * 60000;
  }
  return Date.parse(str);
}

function toUtcIsoString(val, utcOffsetMins = DEFAULT_CAMPUS_UTC_OFFSET_MINS) {
  if (!val) return "";
  const ms = parseQuizTimestampMs(val, utcOffsetMins);
  return Number.isNaN(ms) ? String(val) : new Date(ms).toISOString();
}

function shuffleIndices(length) {
  const arr = Array.from({ length }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildStudentShuffles(questions = []) {
  const questionOrder = shuffleIndices(questions.length);
  const optionOrders = questions.map((q) => {
    const optLen = Array.isArray(q.options) ? q.options.length : 0;
    return q.type === "mcq" && optLen > 1 ? shuffleIndices(optLen) : Array.from({ length: optLen }, (_, i) => i);
  });
  return { questionOrder, optionOrders };
}

function applyShuffleToQuestions(questions = [], questionOrder = [], optionOrders = []) {
  const order = questionOrder.length === questions.length ? questionOrder : questions.map((_, i) => i);
  return order.map((origQIdx) => {
    const qn = questions[origQIdx] || {};
    const opts = Array.isArray(qn.options) ? qn.options : [];
    const optOrder =
      Array.isArray(optionOrders[origQIdx]) && optionOrders[origQIdx].length === opts.length
        ? optionOrders[origQIdx]
        : opts.map((_, i) => i);
    const shuffledOptions = optOrder.map((origOptIdx) => opts[origOptIdx]);
    return { type: qn.type, q: qn.q, options: shuffledOptions };
  });
}

const getQuizzes = async (req, res, next) => {
  try {
    const { year } = req.query;
    const query = {};
    if (year && year !== "all") query.year = year;
    if (req.user.role === "student") {
      query.year = req.user.years?.[0] || "1st Year";
    }

    let quizzes = await Quiz.find(query).sort({ createdAt: -1 });
    if (req.user.role === "teacher") {
      quizzes = quizzes.filter(
        (q) => canTeacherAccessSubject(req.user, q.subject) && canTeacherAccessYear(req.user, q.year)
      );
    }
    const quizIds = quizzes.map((q) => q._id);
    const attemptQuery = { quizId: { $in: quizIds } };
    if (req.user.role === "student") {
      attemptQuery.studentId = req.user.studentId || req.user.campusId;
    }
    const attempts = await QuizAttempt.find(attemptQuery);

    const enriched = quizzes.map((q) => {
      const obj = q.toObject();
      if (obj.startTime) obj.startTime = toUtcIsoString(obj.startTime);
      if (obj.endTime) obj.endTime = toUtcIsoString(obj.endTime);
      const qAttempts = attempts.filter((a) => String(a.quizId) === String(q._id));
      if (req.user.role === "student") {
        const myAttempt = qAttempts[0] || null;
        if (!q.resultsPublished) {
          if (myAttempt?.questionOrder?.length === obj.questions.length) {
            obj.questions = applyShuffleToQuestions(obj.questions, myAttempt.questionOrder, myAttempt.optionOrders);
          } else {
            obj.questions = obj.questions.map((qn) => ({ type: qn.type, q: qn.q, options: qn.options }));
          }
        }
        obj.myAttempt = myAttempt;
      } else {
        obj.attempts = qAttempts;
      }
      return obj;
    });

    res.json({ success: true, count: enriched.length, data: enriched });
  } catch (error) {
    next(error);
  }
};

const createQuiz = async (req, res, next) => {
  try {
    const { title, subject, year, durationMins, startTime, endTime, questions } = req.body;
    if (req.user.role === "teacher") {
      if (!canTeacherAccessSubject(req.user, subject) || !canTeacherAccessYear(req.user, year || "1st Year")) {
        return res.status(403).json({
          success: false,
          message: "You can only create quizzes for your assigned subjects and years."
        });
      }
    }
    const normalizedStart = toUtcIsoString(startTime);
    const normalizedEnd = toUtcIsoString(endTime);
    const startMs = parseQuizTimestampMs(normalizedStart);
    const endMs = parseQuizTimestampMs(normalizedEnd);
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs <= startMs) {
      return res.status(400).json({
        success: false,
        message: "Quiz End Time must be after Start Time."
      });
    }

    const quiz = await Quiz.create({
      title,
      subject,
      year: year || "1st Year",
      teacher: req.user.name,
      teacherId: req.user.campusId || "",
      durationMins: Number(durationMins) || 10,
      startTime: normalizedStart,
      endTime: normalizedEnd,
      resultsPublished: false,
      date: new Date().toISOString().slice(0, 10),
      questions
    });
    await createNotification({
      title: `New Quiz Published: ${quiz.title}`,
      message: `${req.user.name} published a ${quiz.subject} quiz (${quiz.year}, ${quiz.durationMins} mins).`,
      category: "quiz",
      targetRoles: ["student"],
      targetYear: quiz.year,
      sourceId: quiz._id,
      linkTab: "quizzes",
      createdByName: req.user.name
    });
    res.status(201).json({ success: true, data: quiz });
  } catch (error) {
    next(error);
  }
};

const startQuizAttempt = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: "Quiz not found" });

    const nowMs = Date.now();
    const startMs = parseQuizTimestampMs(quiz.startTime);
    const endMs = parseQuizTimestampMs(quiz.endTime);
    if (!Number.isNaN(startMs) && nowMs < startMs) {
      return res.status(400).json({ success: false, message: "Quiz has not started yet" });
    }
    if (!Number.isNaN(endMs) && nowMs > endMs) {
      return res.status(400).json({ success: false, message: "Quiz window has ended" });
    }

    const studentId = req.user.studentId || req.user.campusId;
    let attempt = await QuizAttempt.findOne({ quizId: quiz._id, studentId });
    if (attempt && attempt.submittedAt) {
      return res.status(400).json({ success: false, message: "You have already submitted this quiz" });
    }

    if (!attempt) {
      const { questionOrder, optionOrders } = buildStudentShuffles(quiz.questions);
      attempt = await QuizAttempt.create({
        quizId: quiz._id,
        studentId,
        studentName: req.user.name,
        year: req.user.years?.[0] || quiz.year,
        questionOrder,
        optionOrders,
        date: new Date().toISOString().slice(0, 10)
      });
    } else if (!Array.isArray(attempt.questionOrder) || attempt.questionOrder.length !== quiz.questions.length) {
      const { questionOrder, optionOrders } = buildStudentShuffles(quiz.questions);
      attempt.questionOrder = questionOrder;
      attempt.optionOrders = optionOrders;
      await attempt.save();
    }

    const safeQuiz = quiz.toObject();
    safeQuiz.questions = applyShuffleToQuestions(safeQuiz.questions, attempt.questionOrder, attempt.optionOrders);

    res.json({ success: true, data: { quiz: safeQuiz, attempt } });
  } catch (error) {
    next(error);
  }
};

const flagMalpractice = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: "Quiz not found" });

    const studentId = req.user.studentId || req.user.campusId;
    const reason = (req.body.reason || "Left exam focus").trim();
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

    let attempt = await QuizAttempt.findOne({ quizId: quiz._id, studentId });
    if (!attempt) {
      attempt = await QuizAttempt.create({
        quizId: quiz._id,
        studentId,
        studentName: req.user.name,
        year: req.user.years?.[0] || quiz.year,
        date: new Date().toISOString().slice(0, 10)
      });
    }

    attempt.malpracticeCount += 1;
    attempt.malpracticeLogs.unshift({ reason, count: attempt.malpracticeCount, time });
    attempt.resultStatus = "Malpractice";
    await attempt.save();

    res.json({ success: true, data: attempt });
  } catch (error) {
    next(error);
  }
};

const submitQuizAttempt = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: "Quiz not found" });

    const studentId = req.user.studentId || req.user.campusId;
    const { answers = [], forcedExit = false } = req.body;

    let attempt = await QuizAttempt.findOne({ quizId: quiz._id, studentId });
    if (!attempt) {
      attempt = new QuizAttempt({
        quizId: quiz._id,
        studentId,
        studentName: req.user.name,
        year: req.user.years?.[0] || quiz.year
      });
    }

    const hasShuffle =
      Array.isArray(attempt.questionOrder) && attempt.questionOrder.length === quiz.questions.length;
    const incomingByOrigIdx = new Array(quiz.questions.length);
    if (hasShuffle) {
      attempt.questionOrder.forEach((origQIdx, displayIdx) => {
        incomingByOrigIdx[origQIdx] = answers[displayIdx] || {};
      });
    } else {
      quiz.questions.forEach((_, idx) => {
        incomingByOrigIdx[idx] = answers[idx] || {};
      });
    }

    let mcqScore = 0;
    let mcqTotal = 0;
    const textAnswers = [];
    const normalizedAnswers = quiz.questions.map((q, origIdx) => {
      const incoming = incomingByOrigIdx[origIdx] || {};
      if (q.type === "mcq") {
        mcqTotal += 1;
        const rawDisplayIdx =
          incoming.selectedIndex !== null && incoming.selectedIndex !== undefined && incoming.selectedIndex !== ""
            ? Number(incoming.selectedIndex)
            : null;
        let selectedIndex = rawDisplayIdx;
        if (
          rawDisplayIdx !== null &&
          hasShuffle &&
          Array.isArray(attempt.optionOrders?.[origIdx]) &&
          attempt.optionOrders[origIdx].length === (q.options?.length || 0)
        ) {
          const mapped = attempt.optionOrders[origIdx][rawDisplayIdx];
          selectedIndex = mapped !== undefined ? mapped : null;
        }
        if (selectedIndex !== null && selectedIndex === q.answer) mcqScore += 1;
        return { type: "mcq", selectedIndex };
      }
      const textAnswer = String(incoming.textAnswer || "").trim();
      textAnswers.push({ q: q.q, answer: textAnswer });
      return { type: "text", textAnswer };
    });

    const isMalpractice = attempt.malpracticeCount > 0 || Boolean(forcedExit);
    attempt.mcqScore = mcqScore;
    attempt.mcqTotal = mcqTotal;
    attempt.answers = normalizedAnswers;
    attempt.textAnswers = textAnswers;
    attempt.forcedExit = Boolean(forcedExit);
    attempt.resultStatus = isMalpractice ? "Malpractice" : "Evaluated";
    attempt.submittedAt = new Date();
    attempt.date = new Date().toISOString().slice(0, 10);
    await attempt.save();

    res.json({ success: true, data: attempt });
  } catch (error) {
    next(error);
  }
};

const getQuizResults = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: "Quiz not found" });
    const attempts = await QuizAttempt.find({ quizId: quiz._id }).sort({ createdAt: -1 });
    res.json({ success: true, data: { quiz, attempts } });
  } catch (error) {
    next(error);
  }
};

const togglePublishQuiz = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: "Quiz not found" });
    quiz.resultsPublished = !quiz.resultsPublished;
    await quiz.save();
    res.json({ success: true, data: quiz });
  } catch (error) {
    next(error);
  }
};

const deleteQuiz = async (req, res, next) => {
  try {
    const quiz = await Quiz.findByIdAndDelete(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: "Quiz not found" });
    await QuizAttempt.deleteMany({ quizId: quiz._id });
    await removeNotificationsBySource(req.params.id);
    res.json({ success: true, message: "Quiz removed" });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getQuizzes,
  createQuiz,
  startQuizAttempt,
  flagMalpractice,
  submitQuizAttempt,
  getQuizResults,
  togglePublishQuiz,
  deleteQuiz
};
