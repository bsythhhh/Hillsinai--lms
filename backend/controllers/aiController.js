const AiChat = require("../models/AiChat");
const Material = require("../models/Material");
const { checkStudentPromptAgainstQuizBank } = require("../utils/quizProtection");
const { NON_EDUCATIONAL_MESSAGE, checkPromptInjection, isEducationalStudentPrompt } = require("../utils/aiGuard");
const { generateAiReply, extractDraftQuestions } = require("../utils/aiService");
const { canTeacherAccessSubject, canTeacherAccessYear } = require("../utils/teacherScope");

// Per-user rate limiter (25 AI requests per minute)
const rateMap = new Map();
function checkRateLimit(userId) {
  const key = String(userId);
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxReq = 25;
  const entry = rateMap.get(key) || { count: 0, resetAt: now + windowMs };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + windowMs;
  }
  entry.count += 1;
  rateMap.set(key, entry);
  return entry.count <= maxReq;
}

const TEACHER_MODE_PREFIX = {
  "lesson-plan": "Create a structured college lesson plan with timing, objectives, and key points for:",
  notes: "Create well-organized, student-ready educational notes for:",
  summary: "Summarize this academic topic clearly with key takeaways:",
  mcqs: "Generate 5 new practice MCQs (drafts for teacher review) with explanations and include the ```json-mcqs``` block at the end for:",
  explanations: "Write clear step-by-step question explanations and teaching tips for:",
  revision: "Prepare a concise exam revision sheet with formulas/definitions for:",
  activity: "Design an engaging classroom activity or group exercise for:",
  objectives: "Write measurable Bloom's taxonomy learning objectives for:",
  "assignment-idea": "Suggest practical assignment ideas and grading rubric criteria for:",
  general: ""
};

async function listChats(req, res, next) {
  try {
    const chats = await AiChat.find({ userId: req.user._id, role: req.user.role })
      .select("title subject year mode updatedAt createdAt messages")
      .sort({ updatedAt: -1 })
      .limit(40)
      .lean();
    const data = chats.map((c) => ({
      _id: c._id,
      title: c.title,
      subject: c.subject,
      year: c.year,
      mode: c.mode,
      messageCount: Array.isArray(c.messages) ? c.messages.length : 0,
      updatedAt: c.updatedAt,
      createdAt: c.createdAt
    }));
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

async function createChat(req, res, next) {
  try {
    const { title = "New Chat", subject = "", year = "", mode = "general" } = req.body || {};
    const chat = await AiChat.create({
      userId: req.user._id,
      role: req.user.role,
      title: String(title || "New Chat").slice(0, 80),
      subject: String(subject || ""),
      year: String(year || ""),
      mode: String(mode || "general"),
      messages: []
    });
    res.status(201).json({ success: true, data: chat });
  } catch (error) {
    next(error);
  }
}

async function getChatById(req, res, next) {
  try {
    const chat = await AiChat.findOne({ _id: req.params.id, userId: req.user._id, role: req.user.role }).lean();
    if (!chat) return res.status(404).json({ success: false, message: "Chat not found" });
    res.json({ success: true, data: chat });
  } catch (error) {
    next(error);
  }
}

async function deleteChat(req, res, next) {
  try {
    const deleted = await AiChat.findOneAndDelete({ _id: req.params.id, userId: req.user._id, role: req.user.role });
    if (!deleted) return res.status(404).json({ success: false, message: "Chat not found" });
    res.json({ success: true, message: "Chat deleted" });
  } catch (error) {
    next(error);
  }
}

async function sendStudentMessage(req, res, next) {
  try {
    if (!checkRateLimit(req.user._id)) {
      return res.status(429).json({ success: false, message: "Too many AI requests. Please wait a minute." });
    }

    const { chatId, message, subject = "" } = req.body || {};
    const promptText = String(message || "").trim();
    if (!promptText) {
      return res.status(400).json({ success: false, message: "Message is required" });
    }
    if (promptText.length > 3000) {
      return res.status(400).json({ success: false, message: "Message is too long (max 3000 characters)" });
    }

    let chat = null;
    if (chatId) {
      chat = await AiChat.findOne({ _id: chatId, userId: req.user._id, role: "student" });
      if (!chat) return res.status(404).json({ success: false, message: "Chat not found" });
    } else {
      chat = await AiChat.create({
        userId: req.user._id,
        role: "student",
        title: promptText.slice(0, 60),
        subject: String(subject || ""),
        year: req.user.years?.[0] || "1st Year",
        messages: []
      });
    }

    // 1. Prompt injection & educational-only guard + quiz protection
    let blockedReply = "";
    let blockedReason = "";

    const quizCheck = await checkStudentPromptAgainstQuizBank({
      promptText,
      studentId: req.user.studentId || req.user.campusId || ""
    });

    if (quizCheck.blocked) {
      blockedReply = quizCheck.reply;
      blockedReason = quizCheck.reason;
    } else if (!isEducationalStudentPrompt(promptText, chat.messages.length > 0)) {
      blockedReply = NON_EDUCATIONAL_MESSAGE;
      blockedReason = "non_educational";
    }

    if (blockedReply) {
      chat.messages.push({ role: "user", content: promptText });
      chat.messages.push({ role: "assistant", content: blockedReply, blockedReason });
      if (chat.title === "New Chat") chat.title = promptText.slice(0, 60);
      await chat.save();
      return res.json({ success: true, blocked: true, blockedReason, data: chat, reply: blockedReply });
    }

    // 2. Authorized study material context (metadata only, never quiz answer keys)
    const studentYear = req.user.years?.[0] || "1st Year";
    const allowedMaterials = await Material.find({ year: studentYear })
      .select("title subject type")
      .sort({ createdAt: -1 })
      .limit(8)
      .lean();
    const materialNote = allowedMaterials.length
      ? `\nAuthorized ${studentYear} syllabus topics available to this student: ${allowedMaterials.map((m) => `${m.subject}: ${m.title}`).join("; ")}.`
      : "";

    const userPromptWithScope = `${subject ? `[Subject: ${subject}]\n` : ""}${promptText}${materialNote}`;

    const aiReply = await generateAiReply({
      role: "student",
      history: chat.messages,
      userPrompt: userPromptWithScope
    });

    chat.messages.push({ role: "user", content: promptText });
    chat.messages.push({ role: "assistant", content: aiReply });
    if (chat.title === "New Chat") chat.title = promptText.slice(0, 60);
    await chat.save();

    res.json({ success: true, blocked: false, data: chat, reply: aiReply });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
}

async function sendTeacherMessage(req, res, next) {
  try {
    if (!checkRateLimit(req.user._id)) {
      return res.status(429).json({ success: false, message: "Too many AI requests. Please wait a minute." });
    }

    const { chatId, message, subject = "", year = "", mode = "general" } = req.body || {};
    const promptText = String(message || "").trim();
    if (!promptText) {
      return res.status(400).json({ success: false, message: "Message is required" });
    }
    if (promptText.length > 4000) {
      return res.status(400).json({ success: false, message: "Message is too long (max 4000 characters)" });
    }
    if (checkPromptInjection(promptText)) {
      return res.status(400).json({ success: false, message: "Invalid prompt instructions detected." });
    }

    if (subject && !canTeacherAccessSubject(req.user, subject)) {
      return res.status(403).json({ success: false, message: "You can only use AI for your assigned subjects." });
    }
    if (year && year !== "all" && !canTeacherAccessYear(req.user, year)) {
      return res.status(403).json({ success: false, message: "You can only use AI for your assigned years." });
    }

    let chat = null;
    if (chatId) {
      chat = await AiChat.findOne({ _id: chatId, userId: req.user._id, role: "teacher" });
      if (!chat) return res.status(404).json({ success: false, message: "Chat not found" });
    } else {
      chat = await AiChat.create({
        userId: req.user._id,
        role: "teacher",
        title: promptText.slice(0, 60),
        subject: String(subject || ""),
        year: String(year || ""),
        mode: String(mode || "general"),
        messages: []
      });
    }

    const prefix = TEACHER_MODE_PREFIX[mode] || "";
    const contextHeader = [
      subject ? `Subject: ${subject}` : "",
      year ? `Academic Year: ${year}` : ""
    ]
      .filter(Boolean)
      .join(" | ");
    const fullPrompt = [contextHeader, prefix, promptText].filter(Boolean).join("\n");

    const rawReply = await generateAiReply({
      role: "teacher",
      history: chat.messages,
      userPrompt: fullPrompt
    });

    const { cleanText, draftQuestions } = extractDraftQuestions(rawReply);

    chat.messages.push({ role: "user", content: promptText });
    chat.messages.push({ role: "assistant", content: cleanText, draftQuestions });
    if (chat.title === "New Chat") chat.title = promptText.slice(0, 60);
    chat.mode = mode || chat.mode;
    await chat.save();

    res.json({ success: true, data: chat, reply: cleanText, draftQuestions });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
}

module.exports = {
  listChats,
  createChat,
  getChatById,
  deleteChat,
  sendStudentMessage,
  sendTeacherMessage
};
