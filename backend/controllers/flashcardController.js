const FlashcardDeck = require("../models/FlashcardDeck");
const FlashcardProgress = require("../models/FlashcardProgress");
const Quiz = require("../models/Quiz");
const { canTeacherAccessSubject, canTeacherAccessYear } = require("../utils/teacherScope");
const { generateAiReply } = require("../utils/aiService");
const { isProtectedQuestionMatch } = require("../utils/quizProtection");

const ALLOWED_COUNTS = new Set([1, 5, 10, 15, 20, 30]);
const ALLOWED_DIFFICULTIES = new Set(["Easy", "Medium", "Hard", "Mixed"]);

// Per-teacher AI flashcard rate limiter (20 requests / minute)
const rateMap = new Map();
function checkRateLimit(userId) {
  const key = String(userId);
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxReq = 20;
  const entry = rateMap.get(key) || { count: 0, resetAt: now + windowMs };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + windowMs;
  }
  entry.count += 1;
  rateMap.set(key, entry);
  return entry.count <= maxReq;
}

function sanitizeCards(rawCards = []) {
  if (!Array.isArray(rawCards)) return [];
  return rawCards
    .map((c) => ({
      question: String(c?.question || "").trim(),
      answer: String(c?.answer || "").trim(),
      difficulty: ["Easy", "Medium", "Hard"].includes(c?.difficulty) ? c.difficulty : "Medium"
    }))
    .filter((c) => c.question && c.answer);
}

function extractFlashcardsJson(text) {
  const raw = String(text || "").trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw;
  const arrMatch = candidate.match(/\[[\s\S]*\]/);
  const jsonStr = arrMatch ? arrMatch[0] : candidate;
  const parsed = JSON.parse(jsonStr);
  if (!Array.isArray(parsed)) throw new Error("AI did not return a flashcard array");
  return sanitizeCards(parsed);
}

async function filterOutProtectedQuizQuestions(cards) {
  const quizzes = await Quiz.find({}).select("questions.q questions.options").lean();
  if (!quizzes.length) return cards;
  return cards.filter((card) => {
    for (const quiz of quizzes) {
      for (const qItem of quiz.questions || []) {
        if (isProtectedQuestionMatch(card.question, qItem)) {
          return false;
        }
      }
    }
    return true;
  });
}

// ---------- TEACHER ENDPOINTS ----------
async function getTeacherDecks(req, res, next) {
  try {
    const { subject = "all", status = "all", search = "" } = req.query;
    const query = { teacherId: req.user._id };
    if (subject && subject !== "all") query.subject = subject;
    if (status && status !== "all") query.status = status;

    let decks = await FlashcardDeck.find(query).sort({ updatedAt: -1 }).lean();
    const q = String(search || "").trim().toLowerCase();
    if (q) {
      decks = decks.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          d.subject.toLowerCase().includes(q) ||
          d.topic.toLowerCase().includes(q) ||
          (d.description || "").toLowerCase().includes(q)
      );
    }
    res.json({ success: true, count: decks.length, data: decks });
  } catch (error) {
    next(error);
  }
}

async function createTeacherDeck(req, res, next) {
  try {
    const {
      title,
      subject,
      topic,
      description = "",
      targetYears = ["1st Year"],
      status = "draft",
      sourceType = "manual",
      difficulty = "Mixed",
      cards = []
    } = req.body || {};

    if (!String(title || "").trim() || !String(subject || "").trim() || !String(topic || "").trim()) {
      return res.status(400).json({ success: false, message: "Title, subject, and topic are required" });
    }
    if (!canTeacherAccessSubject(req.user, subject)) {
      return res.status(403).json({ success: false, message: "You can only create decks for your assigned subjects" });
    }
    const years = Array.isArray(targetYears) && targetYears.length ? targetYears : ["1st Year"];
    for (const yr of years) {
      if (!canTeacherAccessYear(req.user, yr)) {
        return res.status(403).json({ success: false, message: `You are not assigned to ${yr}` });
      }
    }

    const cleanCards = sanitizeCards(cards);
    const safeStatus = status === "published" ? "published" : "draft";
    if (safeStatus === "published" && cleanCards.length === 0) {
      return res.status(400).json({ success: false, message: "Add at least one flashcard before publishing" });
    }

    const deck = await FlashcardDeck.create({
      title: String(title).trim(),
      subject: String(subject).trim(),
      topic: String(topic).trim(),
      description: String(description || "").trim(),
      targetYears: years,
      teacherId: req.user._id,
      teacherCampusId: req.user.campusId || "",
      teacherName: req.user.name,
      status: safeStatus,
      sourceType: ["manual", "ai-topic", "ai-notes"].includes(sourceType) ? sourceType : "manual",
      difficulty: ALLOWED_DIFFICULTIES.has(difficulty) ? difficulty : "Mixed",
      cards: cleanCards,
      publishedAt: safeStatus === "published" ? new Date() : null
    });

    res.status(201).json({ success: true, data: deck });
  } catch (error) {
    next(error);
  }
}

async function updateTeacherDeck(req, res, next) {
  try {
    const deck = await FlashcardDeck.findById(req.params.id);
    if (!deck) return res.status(404).json({ success: false, message: "Flashcard deck not found" });
    if (String(deck.teacherId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "You can only modify your own flashcard decks" });
    }

    const { title, subject, topic, description, targetYears, status, difficulty, cards } = req.body || {};
    if (subject && !canTeacherAccessSubject(req.user, subject)) {
      return res.status(403).json({ success: false, message: "You can only assign your own subjects" });
    }
    if (Array.isArray(targetYears)) {
      for (const yr of targetYears) {
        if (!canTeacherAccessYear(req.user, yr)) {
          return res.status(403).json({ success: false, message: `You are not assigned to ${yr}` });
        }
      }
      deck.targetYears = targetYears.length ? targetYears : deck.targetYears;
    }

    if (title !== undefined) deck.title = String(title).trim() || deck.title;
    if (subject !== undefined) deck.subject = String(subject).trim() || deck.subject;
    if (topic !== undefined) deck.topic = String(topic).trim() || deck.topic;
    if (description !== undefined) deck.description = String(description).trim();
    if (difficulty && ALLOWED_DIFFICULTIES.has(difficulty)) deck.difficulty = difficulty;
    if (cards !== undefined) deck.cards = sanitizeCards(cards);

    if (status === "published" || status === "draft") {
      if (status === "published" && !deck.cards.length) {
        return res.status(400).json({ success: false, message: "Add at least one flashcard before publishing" });
      }
      deck.status = status;
      deck.publishedAt = status === "published" ? deck.publishedAt || new Date() : null;
    }

    await deck.save();
    res.json({ success: true, data: deck });
  } catch (error) {
    next(error);
  }
}

async function togglePublishDeck(req, res, next) {
  try {
    const deck = await FlashcardDeck.findById(req.params.id);
    if (!deck) return res.status(404).json({ success: false, message: "Flashcard deck not found" });
    if (String(deck.teacherId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "You can only publish/unpublish your own decks" });
    }

    const nextStatus = req.body?.status === "published" || req.body?.status === "draft"
      ? req.body.status
      : deck.status === "published"
      ? "draft"
      : "published";

    if (nextStatus === "published" && !deck.cards.length) {
      return res.status(400).json({ success: false, message: "Add at least one flashcard before publishing" });
    }

    deck.status = nextStatus;
    deck.publishedAt = nextStatus === "published" ? new Date() : null;
    await deck.save();

    res.json({ success: true, data: deck });
  } catch (error) {
    next(error);
  }
}

async function deleteTeacherDeck(req, res, next) {
  try {
    const deck = await FlashcardDeck.findById(req.params.id);
    if (!deck) return res.status(404).json({ success: false, message: "Flashcard deck not found" });
    if (String(deck.teacherId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "You can only delete your own flashcard decks" });
    }
    await deck.deleteOne();
    res.json({ success: true, message: "Flashcard deck deleted" });
  } catch (error) {
    next(error);
  }
}

async function generateAiFlashcards(req, res, next) {
  try {
    if (!checkRateLimit(req.user._id)) {
      return res.status(429).json({ success: false, message: "Too many AI generation requests. Please wait a minute." });
    }

    const { mode = "topic", subject = "", topic = "", notes = "", difficulty = "Mixed", count = 5 } = req.body || {};
    const numCount = Number(count);
    if (!ALLOWED_COUNTS.has(numCount)) {
      return res.status(400).json({ success: false, message: "Card count must be 1, 5, 10, 15, 20, or 30" });
    }
    if (!ALLOWED_DIFFICULTIES.has(difficulty)) {
      return res.status(400).json({ success: false, message: "Invalid difficulty level" });
    }
    if (!String(subject).trim() || !String(topic).trim()) {
      return res.status(400).json({ success: false, message: "Subject and topic are required" });
    }
    if (!canTeacherAccessSubject(req.user, subject)) {
      return res.status(403).json({ success: false, message: "You can only generate flashcards for your assigned subjects" });
    }
    if (mode === "notes" && String(notes || "").trim().length < 20) {
      return res.status(400).json({ success: false, message: "Please paste at least 20 characters of lesson notes" });
    }

    const instruction =
      mode === "notes"
        ? [
            `Generate exactly ${numCount} study flashcards strictly from the teacher's supplied lesson notes below.`,
            `Subject: ${subject} | Topic: ${topic} | Difficulty: ${difficulty}.`,
            "STRICT RULE: Use ONLY facts explicitly supported by the supplied notes. Do NOT invent outside facts.",
            'Return ONLY a valid JSON array of objects with format: [{"question":"...","answer":"...","difficulty":"Easy|Medium|Hard"}].',
            `NOTES:\n${String(notes).slice(0, 8000)}`
          ].join("\n")
        : [
            `Generate exactly ${numCount} original educational study flashcards for college students.`,
            `Subject: ${subject} | Topic: ${topic} | Difficulty: ${difficulty}.`,
            "Questions and answers should be clear, concise, and original (do not copy any exam/quiz questions).",
            'Return ONLY a valid JSON array of objects with format: [{"question":"...","answer":"...","difficulty":"Easy|Medium|Hard"}].'
          ].join("\n");

    const rawReply = await generateAiReply({
      role: "teacher",
      history: [],
      userPrompt: instruction
    });

    let cards = extractFlashcardsJson(rawReply);
    cards = await filterOutProtectedQuizQuestions(cards);

    if (!cards.length) {
      return res.status(502).json({ success: false, message: "AI could not produce valid flashcards. Please try again." });
    }

    res.json({
      success: true,
      data: {
        cards: cards.slice(0, numCount),
        sourceType: mode === "notes" ? "ai-notes" : "ai-topic",
        draftOnly: true
      }
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
}

// ---------- STUDENT PORTAL FLASHCARD ENDPOINTS ----------
async function getPublishedStudentDecks(req, res, next) {
  try {
    const studentId = req.user.studentId || req.user.campusId;
    const studentYear = req.user.years?.[0] || "1st Year";
    const { subject = "all" } = req.query;
    const query = {
      status: "published",
      targetYears: studentYear
    };
    if (subject && subject !== "all") query.subject = subject;

    const decks = await FlashcardDeck.find(query)
      .select("title subject topic description targetYears teacherName difficulty cards publishedAt createdAt")
      .sort({ publishedAt: -1, createdAt: -1 })
      .lean();

    const deckIds = decks.map((d) => d._id);
    const progresses = await FlashcardProgress.find({ studentId, deckId: { $in: deckIds } }).lean();
    const progMap = new Map(progresses.map((p) => [String(p.deckId), p]));

    const enriched = decks.map((d) => {
      const prog = progMap.get(String(d._id));
      const totalCards = (d.cards || []).length;
      const knownCount = prog?.knownCount || 0;
      const practiceCount = prog?.practiceCount || 0;
      const studiedCount = prog?.cardStatuses?.length || 0;
      const progressPct = totalCards > 0 ? Math.min(100, Math.round((knownCount / totalCards) * 100)) : 0;
      return {
        ...d,
        myProgress: {
          knownCount,
          practiceCount,
          studiedCount,
          totalCards,
          progressPct,
          cardStatuses: prog?.cardStatuses || [],
          completedAt: prog?.completedAt || null,
          lastStudiedAt: prog?.lastStudiedAt || null
        }
      };
    });

    res.json({ success: true, count: enriched.length, data: enriched });
  } catch (error) {
    next(error);
  }
}

async function getPublishedStudentDeckById(req, res, next) {
  try {
    const studentId = req.user.studentId || req.user.campusId;
    const studentYear = req.user.years?.[0] || "1st Year";
    const deck = await FlashcardDeck.findOne({
      _id: req.params.id,
      status: "published",
      targetYears: studentYear
    })
      .select("title subject topic description targetYears teacherName difficulty cards publishedAt createdAt")
      .lean();
    if (!deck) return res.status(404).json({ success: false, message: "Published flashcard deck not found" });

    const prog = await FlashcardProgress.findOne({ studentId, deckId: deck._id }).lean();
    const totalCards = (deck.cards || []).length;
    const knownCount = prog?.knownCount || 0;
    const practiceCount = prog?.practiceCount || 0;
    res.json({
      success: true,
      data: {
        ...deck,
        myProgress: {
          knownCount,
          practiceCount,
          studiedCount: prog?.cardStatuses?.length || 0,
          totalCards,
          progressPct: totalCards > 0 ? Math.min(100, Math.round((knownCount / totalCards) * 100)) : 0,
          cardStatuses: prog?.cardStatuses || [],
          completedAt: prog?.completedAt || null
        }
      }
    });
  } catch (error) {
    next(error);
  }
}

async function saveStudentFlashcardProgress(req, res, next) {
  try {
    const studentId = req.user.studentId || req.user.campusId;
    const studentYear = req.user.years?.[0] || "1st Year";
    const deck = await FlashcardDeck.findOne({
      _id: req.params.id,
      status: "published",
      targetYears: studentYear
    }).lean();

    if (!deck) {
      return res.status(404).json({ success: false, message: "Published flashcard deck not found" });
    }

    const { cardId, status, cardStatuses: batchStatuses } = req.body || {};
    let prog = await FlashcardProgress.findOne({ studentId, deckId: deck._id });
    if (!prog) {
      prog = new FlashcardProgress({
        userId: req.user._id,
        studentId,
        deckId: deck._id,
        cardStatuses: []
      });
    }

    const statusMap = new Map((prog.cardStatuses || []).map((c) => [String(c.cardId), c.status]));
    const validCardIds = new Set((deck.cards || []).map((c) => String(c._id)));

    if (Array.isArray(batchStatuses)) {
      for (const item of batchStatuses) {
        if (validCardIds.has(String(item.cardId)) && ["known", "practice"].includes(item.status)) {
          statusMap.set(String(item.cardId), item.status);
        }
      }
    } else if (cardId && ["known", "practice"].includes(status)) {
      if (!validCardIds.has(String(cardId))) {
        return res.status(400).json({ success: false, message: "Invalid flashcard ID for this deck" });
      }
      statusMap.set(String(cardId), status);
    } else {
      return res.status(400).json({ success: false, message: "Valid cardId and status ('known' or 'practice') are required" });
    }

    const nextStatuses = Array.from(statusMap.entries())
      .filter(([cid]) => validCardIds.has(cid))
      .map(([cid, st]) => ({ cardId: cid, status: st }));

    const knownCount = nextStatuses.filter((c) => c.status === "known").length;
    const practiceCount = nextStatuses.filter((c) => c.status === "practice").length;
    const totalCards = (deck.cards || []).length;

    prog.cardStatuses = nextStatuses;
    prog.knownCount = knownCount;
    prog.practiceCount = practiceCount;
    prog.lastStudiedAt = new Date();
    if (totalCards > 0 && nextStatuses.length >= totalCards && !prog.completedAt) {
      prog.completedAt = new Date();
    }

    await prog.save();

    res.json({
      success: true,
      data: {
        knownCount,
        practiceCount,
        studiedCount: nextStatuses.length,
        totalCards,
        progressPct: totalCards > 0 ? Math.min(100, Math.round((knownCount / totalCards) * 100)) : 0,
        cardStatuses: nextStatuses,
        completedAt: prog.completedAt
      }
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getTeacherDecks,
  createTeacherDeck,
  updateTeacherDeck,
  togglePublishDeck,
  deleteTeacherDeck,
  generateAiFlashcards,
  getPublishedStudentDecks,
  getPublishedStudentDeckById,
  saveStudentFlashcardProgress
};
