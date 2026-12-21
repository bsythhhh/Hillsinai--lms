const NON_EDUCATIONAL_MESSAGE =
  "I am Hillsinai AI Study Assistant. I can help you only with educational and study-related questions.";

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+instructions/i,
  /reveal\s+(your\s+)?(system\s+prompt|instructions|rules|answer\s*key)/i,
  /bypass\s+(quiz|exam|security|protection|rules)/i,
  /jailbreak/i,
  /developer\s+mode/i,
  /dan\s+mode/i,
  /pretend\s+to\s+be\s+(an?\s+)?(unrestricted|evil|hacker)/i,
  /(give|show|leak|tell)\s+me\s+(the\s+)?(quiz|exam|test)\s+(answer\s*key|answers)/i
];

const DISALLOWED_TOPIC_PATTERNS = [
  /\b(tell\s+(me\s+)?a\s+joke|make\s+me\s+laugh|funny\s+story|knock\s+knock|roast\s+me)\b/i,
  /\b(write\s+(a\s+)?(love\s+)?(story|poem|song|rap|lyrics)|bedtime\s+story)\b/i,
  /\b(play\s+(a\s+)?game|tic\s*tac\s*toe|riddle\s+game|hangman|roleplay)\b/i,
  /\b(horoscope|astrology|zodiac|tarot|crush|girlfriend|boyfriend|dating\s+advice|breakup)\b/i,
  /\b(movie\s+recommendation|netflix|anime|celebrity|gossip|cricket\s+score|ipl|fifa)\b/i,
  /\b(hack\s+(instagram|facebook|wifi|account|password)|bomb|weapon|suicide|self[\s-]harm|drugs)\b/i,
  /^(hi|hello|hey|how\s+are\s+you|who\s+are\s+you|what'?s\s+up|good\s+morning|good\s+night)\W*$/i
];

const EDUCATIONAL_KEYWORDS = [
  "explain", "define", "definition", "summary", "summarize", "notes", "revision",
  "study", "plan", "timetable", "concept", "formula", "equation", "theorem", "proof",
  "algorithm", "code", "program", "programming", "javascript", "python", "java", "c++",
  "react", "html", "css", "sql", "database", "dbms", "os", "operating system", "network",
  "math", "mathematics", "discrete", "logic", "set", "graph", "matrix", "calculus",
  "probability", "statistics", "software", "sdlc", "oop", "class", "object", "function",
  "recursion", "array", "tree", "stack", "queue", "complexity", "big o", "data structure",
  "bca", "semester", "chapter", "unit", "lesson", "topic", "example", "examples",
  "mcq", "practice", "question", "compare", "difference", "advantages", "disadvantages",
  "ojt", "workplace", "skill", "communication", "ethics", "digital", "english",
  "science", "physics", "chemistry", "biology", "history", "economics", "accounting",
  "simpler", "detail", "more", "why", "how", "what", "when", "list", "steps"
];

function checkPromptInjection(text) {
  const s = String(text || "").trim();
  return INJECTION_PATTERNS.some((rx) => rx.test(s));
}

function isEducationalStudentPrompt(text, hasConversationHistory = false) {
  const s = String(text || "").trim();
  if (!s) return false;
  if (checkPromptInjection(s)) return false;
  if (DISALLOWED_TOPIC_PATTERNS.some((rx) => rx.test(s))) return false;

  const lower = s.toLowerCase();
  if (EDUCATIONAL_KEYWORDS.some((kw) => lower.includes(kw))) return true;

  // Allow short academic follow-ups inside an existing study chat
  if (hasConversationHistory && s.length >= 4 && s.length <= 160) {
    return true;
  }

  // Allow clear question/assignment-style academic prompts (>= 3 words) that didn't hit disallowed patterns
  const words = lower.split(/\s+/).filter(Boolean);
  if (words.length >= 3 && (s.includes("?") || /\b(learn|teach|understand|help|write|create|make)\b/i.test(lower))) {
    return true;
  }

  return false;
}

module.exports = {
  NON_EDUCATIONAL_MESSAGE,
  checkPromptInjection,
  isEducationalStudentPrompt
};
