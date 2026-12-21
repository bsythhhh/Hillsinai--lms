import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { Timer } from "lucide-react";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";
import StudentSubjectPicker from "../../components/StudentSubjectPicker";
import { getTeacherSubjects, getTeacherYears } from "../../utils/teacherScope";

function getLocalToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

const TODAY = getLocalToday();

function getQuizPhase(q, nowMs) {
  const startMs = q.startTime ? new Date(q.startTime).getTime() : NaN;
  const endMs = q.endTime ? new Date(q.endTime).getTime() : NaN;
  if (!Number.isNaN(startMs) && nowMs < startMs) return "upcoming";
  if (!Number.isNaN(endMs) && nowMs > endMs) return "closed";
  return "ongoing";
}

function formatCountdown(diffMs) {
  const totalSecs = Math.max(0, Math.floor(diffMs / 1000));
  const days = Math.floor(totalSecs / 86400);
  const hrs = Math.floor((totalSecs % 86400) / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;
  if (days > 0) return `${days}d ${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  return `${mins}m ${secs}s`;
}

function formatSchedule(val) {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function generateQuestionsFromText(rawText, neededCount, mode) {
  const cleaned = rawText.replace(/\s+/g, " ").trim();
  const rawSentences = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25 && s.split(" ").length >= 5);
  const sentences = rawSentences.length ? rawSentences : [cleaned.slice(0, 180)].filter(Boolean);
  const stopWords = new Set(["about", "above", "after", "again", "because", "before", "being", "below", "between", "could", "during", "every", "first", "found", "great", "however", "important", "large", "other", "should", "since", "small", "state", "still", "study", "system", "their", "there", "these", "thing", "think", "those", "though", "three", "through", "under", "using", "where", "which", "while", "within", "without", "would"]);
  const keywordPool = Array.from(new Set((cleaned.match(/\b[A-Za-z][A-Za-z0-9-]{3,18}\b/g) || []).filter((w) => !stopWords.has(w.toLowerCase()))));
  const fallbackPool = ["Algorithm", "Database", "Compiler", "Protocol", "Function", "Variable", "Interface", "Module"];

  const pickDistractors = (answerWord) => {
    const candidates = keywordPool.filter((w) => w.toLowerCase() !== answerWord.toLowerCase());
    const picked = [];
    for (let i = 0; i < candidates.length && picked.length < 3; i++) {
      const c = candidates[(i * 7 + answerWord.length) % candidates.length];
      if (!picked.some((p) => p.toLowerCase() === c.toLowerCase())) picked.push(c);
    }
    for (const fb of fallbackPool) {
      if (picked.length >= 3) break;
      if (fb.toLowerCase() !== answerWord.toLowerCase() && !picked.includes(fb)) picked.push(fb);
    }
    return picked.slice(0, 3);
  };

  const generated = [];
  for (let i = 0; i < neededCount; i++) {
    const sentence = sentences[i % sentences.length];
    const qType = mode === "mcq" ? "mcq" : mode === "text" ? "text" : i % 2 === 0 ? "mcq" : "text";
    const words = (sentence.match(/\b[A-Za-z][A-Za-z0-9-]{3,18}\b/g) || []).filter((w) => !stopWords.has(w.toLowerCase()));
    const keyTerm = words.sort((a, b) => b.length - a.length)[0] || "Concept";
    if (qType === "mcq") {
      const blanked = sentence.replace(new RegExp(`\\b${keyTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`), "______");
      const text = blanked !== sentence ? `Fill in the blank: ${blanked}` : `Which concept best relates to: "${sentence.slice(0, 120)}"?`;
      const distractors = pickDistractors(keyTerm);
      const answer = i % 4;
      const options = [...distractors];
      options.splice(answer, 0, keyTerm);
      generated.push({ type: "mcq", q: text, options, answer });
    } else {
      const topic = words.slice(0, 3).join(" ") || keyTerm;
      generated.push({ type: "text", q: `Explain in detail about "${topic}" based on: "${sentence.slice(0, 130)}"` });
    }
  }
  return generated;
}

function AnswerSheetView({ quiz, attempt, isTeacher }) {
  const isMalpractice = attempt.resultStatus === "Malpractice" || attempt.malpracticeCount > 0 || attempt.forcedExit;
  const optLetters = ["A", "B", "C", "D"];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="compact-item" style={{ borderColor: isMalpractice ? "rgba(220,38,38,0.45)" : "rgba(22,163,74,0.35)", background: isMalpractice ? "#fef2f2" : "#f0fdf4" }}>
        <div>
          <strong style={{ color: isMalpractice ? "#991b1b" : "#166534" }}>
            {isMalpractice ? "Final Result: MALPRACTICE" : `Final Result: ${attempt.mcqScore} / ${attempt.mcqTotal} (MCQ)`}
          </strong>
          <span>{isMalpractice ? `${attempt.malpracticeCount} malpractice alert(s). Raw MCQ: ${attempt.mcqScore}/${attempt.mcqTotal}` : "Completed cleanly with 0 malpractice alerts."}</span>
        </div>
        <span className={`badge ${isMalpractice ? "badge-danger" : "badge-success"}`}>{isMalpractice ? "Malpractice" : "Evaluated"}</span>
      </div>

      {(quiz.questions || []).map((q, idx) => {
        const rec = (attempt.answers || [])[idx];
        if (q.type === "mcq") {
          const sel = rec && rec.selectedIndex !== undefined ? rec.selectedIndex : null;
          const ok = sel !== null && sel === q.answer;
          return (
            <div key={idx} className="compact-item" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <strong>Q{idx + 1} (MCQ): {q.q}</strong>
                <span className={`badge ${sel === null ? "badge-warn" : ok ? "badge-success" : "badge-danger"}`}>{sel === null ? "Not Answered" : ok ? "Correct" : "Wrong"}</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 6 }}>
                {(q.options || []).map((opt, oi) => {
                  const isPicked = sel === oi;
                  const isAns = q.answer === oi;
                  return (
                    <div key={oi} style={{ padding: "5px 8px", borderRadius: 6, fontSize: 12, border: "1px solid var(--border)", background: isAns ? "rgba(22,163,74,0.12)" : isPicked ? "rgba(220,38,38,0.12)" : "transparent" }}>
                      <strong>{optLetters[oi]}.</strong> {opt}
                      {isAns && <strong style={{ color: "#166534" }}> (Correct)</strong>}
                      {isPicked && <strong style={{ color: isAns ? "#166534" : "#991b1b" }}> ({isTeacher ? "Student" : "You"})</strong>}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        }
        return (
          <div key={idx} className="compact-item" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <strong>Q{idx + 1} (Written): {q.q}</strong>
              <span className="badge badge-sage">Written</span>
            </div>
            <div style={{ padding: 8, borderRadius: 8, background: "var(--cream)", border: "1px solid var(--border)", fontSize: 13 }}>
              {rec?.textAnswer || "— No answer written —"}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function QuizzesPanel({ showToast, subjectFilter }) {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const canManage = ["teacher"].includes(user?.role);
  const teacherSubjects = getTeacherSubjects(user);
  const teacherYears = getTeacherYears(user);

  const [quizzes, setQuizzes] = useState([]);
  const [yearFilter, setYearFilter] = useState("all");
  const [pickedSubject, setPickedSubject] = useState("");
  const activeSubject = subjectFilter || pickedSubject;
  const [quizTab, setQuizTab] = useState("ongoing");
  const [searchQuery, setSearchQuery] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [resultsModal, setResultsModal] = useState(null);
  const [sheetModal, setSheetModal] = useState(null);

  const [quizForm, setQuizForm] = useState({ title: "", year: teacherYears[0] || "1st Year", subject: teacherSubjects[0] || "", durationMins: 10, startTime: `${TODAY}T08:00`, endTime: `${TODAY}T23:59` });
  const [questions, setQuestions] = useState([{ type: "mcq", q: "", options: ["", "", "", ""], answer: 0 }]);
  const [pdfCount, setPdfCount] = useState(5);
  const [pdfMode, setPdfMode] = useState("mix");
  const [pdfStatus, setPdfStatus] = useState("");
  const pdfInputRef = useRef(null);

  // Active Proctored Session
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [remainingSecs, setRemainingSecs] = useState(0);
  const [malWarning, setMalWarning] = useState("");
  const activeQuizRef = useRef(null);
  const answersRef = useRef({});

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getQuizzes({ year: yearFilter });
      setQuizzes(res.data || []);
    } catch (err) {
      setError(err.message || "Failed to load quizzes");
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [yearFilter]);

  useEffect(() => {
    const clock = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(clock);
  }, []);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    activeQuizRef.current = activeQuiz;
    if (!activeQuiz) return;

    const flag = async (reason) => {
      if (!activeQuizRef.current) return;
      try {
        const res = await api.flagMalpractice(activeQuizRef.current._id, reason);
        setMalWarning(`Malpractice Warning #${res.data.malpracticeCount}: ${reason}. Reported to teacher!`);
      } catch {
        setMalWarning(`Malpractice Warning: ${reason}.`);
      }
    };

    const onVisibility = () => { if (document.hidden) flag("Switched tab or minimized window"); };
    const onBlur = () => flag("Left exam window focus");
    const onPopState = () => {
      window.history.pushState({ quizLock: true }, "", window.location.href);
      flag("Attempted browser Back button");
    };
    window.history.pushState({ quizLock: true }, "", window.location.href);

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("popstate", onPopState);

    const timer = setInterval(() => {
      setRemainingSecs((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          submitActiveQuiz(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("popstate", onPopState);
    };
  }, [activeQuiz]);

  const handleGenerateFromPdf = async () => {
    const file = pdfInputRef.current?.files?.[0];
    if (!file) {
      setPdfStatus("Please select a PDF file first.");
      return;
    }
    if (!window.pdfjsLib) {
      setPdfStatus("PDF reader library unavailable.");
      return;
    }
    setPdfStatus("Reading PDF and generating questions...");
    try {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      const buf = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
      let fullText = "";
      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        fullText += " " + content.items.map((it) => it.str).join(" ");
      }
      if (!fullText.trim()) {
        setPdfStatus("No readable text found in this PDF.");
        return;
      }
      const gen = generateQuestionsFromText(fullText, Math.max(1, Math.min(30, Number(pdfCount) || 5)), pdfMode);
      setQuestions(gen);
      setPdfStatus(`Generated ${gen.length} question(s) from "${file.name}".`);
    } catch (err) {
      setPdfStatus(`Failed: ${err.message}`);
    }
  };

  const handleCreateQuiz = async (e) => {
    e.preventDefault();
    try {
      const startIso = quizForm.startTime ? new Date(quizForm.startTime).toISOString() : "";
      const endIso = quizForm.endTime ? new Date(quizForm.endTime).toISOString() : "";
      if (startIso && endIso && new Date(endIso).getTime() <= new Date(startIso).getTime()) {
        return showToast("End Time must be after Start Time", "error");
      }
      await api.createQuiz({ ...quizForm, startTime: startIso, endTime: endIso, questions });
      showToast(`Published quiz "${quizForm.title}"`);
      setCreateOpen(false);
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const startProctoredQuiz = async (quizId) => {
    try {
      const res = await api.startQuiz(quizId);
      setAnswers({});
      setMalWarning("");
      setRemainingSecs((res.data.quiz.durationMins || 10) * 60);
      setActiveQuiz(res.data.quiz);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const submitActiveQuiz = async (forcedExit = false) => {
    const q = activeQuizRef.current;
    if (!q) return;
    try {
      if (forcedExit) {
        await api.flagMalpractice(q._id, "Clicked Go Back / Exited test before completion");
      }
      const payloadAnswers = q.questions.map((item, idx) => {
        if (item.type === "mcq") {
          const val = answersRef.current[idx];
          return { type: "mcq", selectedIndex: val !== undefined ? Number(val) : null };
        }
        return { type: "text", textAnswer: String(answersRef.current[idx] || "") };
      });
      const res = await api.submitQuiz(q._id, { answers: payloadAnswers, forcedExit });
      setActiveQuiz(null);
      showToast(res.data.resultStatus === "Malpractice" ? "Result: Malpractice — reported to teacher!" : `Test submitted! MCQ Score: ${res.data.mcqScore}/${res.data.mcqTotal}`);
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const openResults = async (q) => {
    try {
      const res = await api.getQuizResults(q._id);
      setResultsModal(res.data);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const togglePublish = async (id) => {
    try {
      await api.togglePublishQuiz(id);
      showToast("Updated quiz result visibility");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteQuiz(id);
      showToast("Quiz deleted");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const mm = String(Math.floor(remainingSecs / 60)).padStart(2, "0");
  const ss = String(remainingSecs % 60).padStart(2, "0");

  const safeQuizzes = Array.isArray(quizzes) ? quizzes : [];
  const searchedQuizzes = safeQuizzes.filter((q) => {
    if (activeSubject && q.subject !== activeSubject) return false;
    if (!searchQuery.trim()) return true;
    const rx = searchQuery.trim().toLowerCase();
    return (
      String(q.title || "").toLowerCase().includes(rx) ||
      String(q.subject || "").toLowerCase().includes(rx)
    );
  });
  const groupedQuizzes = {
    ongoing: searchedQuizzes.filter((q) => getQuizPhase(q, nowMs) === "ongoing"),
    upcoming: searchedQuizzes.filter((q) => getQuizPhase(q, nowMs) === "upcoming"),
    closed: searchedQuizzes.filter((q) => getQuizPhase(q, nowMs) === "closed")
  };
  const activeTabQuizzes = groupedQuizzes[quizTab] || [];

  const allAlerts = [];
  if (!isStudent) {
    safeQuizzes.forEach((q) => {
      (q.attempts || []).forEach((att) => {
        (att.malpracticeLogs || []).forEach((log) => {
          allAlerts.push({ ...log, studentName: att.studentName, studentId: att.studentId, year: att.year, quizTitle: q.title });
        });
      });
    });
  }

  if (isStudent && !activeSubject && !activeQuiz) {
    return (
      <StudentSubjectPicker
        title="Quizzes & Proctored Tests — Select Subject"
        subtitle="Click a subject to view its Ongoing, Upcoming, and Closed quizzes"
        items={safeQuizzes}
        singularLabel="Quiz"
        pluralLabel="Quizzes"
        onSelectSubject={setPickedSubject}
      />
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {!isStudent && allAlerts.length > 0 && (
        <div className="panel malpractice-box">
          <div className="card-box-head">
            <div>
              <h3 style={{ color: "#991b1b" }}><i className="fa-solid fa-triangle-exclamation" /> Live Malpractice Alerts</h3>
              <p>Students who left or switched away from active proctored tests</p>
            </div>
          </div>
          <div className="compact-list">
            {allAlerts.map((a, idx) => (
              <div key={idx} className="compact-item" style={{ borderColor: "rgba(220,38,38,0.35)", background: "#fff" }}>
                <div>
                  <strong style={{ color: "#991b1b" }}>{a.studentName} ({a.studentId} · {a.year})</strong>
                  <span>Quiz: {a.quizTitle} · <strong>{a.reason}</strong> ({a.time})</span>
                </div>
                <span className="badge badge-danger">Malpractice #{a.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card-box">
      <div className="card-box-head">
        <div><h3>Quiz &amp; Proctored Tests</h3><p>Ongoing, Upcoming &amp; Closed timed proctored quizzes</p></div>
        <div className="search-filters">
          <div className="search-box">
            <i className="fa-solid fa-magnifying-glass" />
            <input
              type="text"
              placeholder="Search by quiz name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          {isStudent && !subjectFilter && pickedSubject && (
            <button type="button" className="btn-soft" onClick={() => setPickedSubject("")}>
              <i className="fa-solid fa-arrow-left" /> All Subjects
            </button>
          )}
          {!isStudent && (
            <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
              <option value="all">All Assigned Years</option>
              {teacherYears.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          )}
          {canManage && <button type="button" className="btn-primary" onClick={() => setCreateOpen(true)}>+ Create Quiz</button>}
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16, borderBottom: "1.5px solid var(--border)", paddingBottom: 10 }}>
        {[
          { id: "ongoing", label: "Ongoing", count: groupedQuizzes.ongoing.length },
          { id: "upcoming", label: "Upcoming", count: groupedQuizzes.upcoming.length },
          { id: "closed", label: "Closed", count: groupedQuizzes.closed.length }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={quizTab === t.id ? "btn-primary" : "btn-soft"}
            onClick={() => setQuizTab(t.id)}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <span>{t.label}</span>
            <span style={{ background: "rgba(255,255,255,0.22)", padding: "1px 7px", borderRadius: 999, fontSize: 11 }}>{t.count}</span>
          </button>
        ))}
      </div>

      {loading ? <p>Loading quizzes...</p> : error ? <p style={{ color: "#991b1b" }}>{error}</p> : !activeTabQuizzes.length ? (
        <EmptyState icon={Timer} title={`No ${quizTab} quizzes`} description="Quizzes scheduled for this section will appear here automatically." />
      ) : (
        <div className="cards-grid">
          {activeTabQuizzes.map((q) => {
            const sub = q.myAttempt;
            const isMal = sub && (sub.resultStatus === "Malpractice" || sub.malpracticeCount > 0 || sub.forcedExit);
            const phase = getQuizPhase(q, nowMs);
            const startMs = q.startTime ? new Date(q.startTime).getTime() : NaN;
            const endMs = q.endTime ? new Date(q.endTime).getTime() : NaN;
            const closingSoon = phase === "ongoing" && !Number.isNaN(endMs) && endMs - nowMs <= 30 * 60 * 1000;
            const qList = Array.isArray(q.questions) ? q.questions : [];
            return (
              <article key={q._id || q.title} className="item-card">
                <div className="item-card-top">
                  <span className="badge badge-sage">{q.year} · {q.subject}</span>
                  {phase === "upcoming" ? (
                    <span className="badge badge-warn">Upcoming · {q.durationMins} mins</span>
                  ) : phase === "closed" ? (
                    <span className="badge badge-danger">Closed</span>
                  ) : closingSoon ? (
                    <span className="badge badge-danger">Closing soon · {formatCountdown(endMs - nowMs)}</span>
                  ) : (
                    <span className="badge badge-success">Ongoing · {q.durationMins} mins</span>
                  )}
                </div>
                <h3>{q.title}</h3>
                <p>{qList.length} Question(s) ({qList.filter((x) => x.type === "mcq").length} MCQ, {qList.filter((x) => x.type === "text").length} Written)</p>
                <div style={{ fontSize: 12.5, color: "#4a5d4c", margin: "6px 0", display: "flex", flexDirection: "column", gap: 3 }}>
                  <span><i className="fa-regular fa-calendar" /> From: {formatSchedule(q.startTime)} to {formatSchedule(q.endTime)}</span>
                  {phase === "upcoming" && !Number.isNaN(startMs) && (
                    <span style={{ color: "#1d4ed8", fontWeight: 700 }}>
                      <i className="fa-regular fa-clock" /> Starts in {formatCountdown(startMs - nowMs)}
                    </span>
                  )}
                </div>
                <div className="item-card-meta"><span>By {q.teacher}</span><span>{q.date}</span></div>
                <div className="event-actions">
                  {isStudent ? (
                    sub?.submittedAt ? (
                      q.resultsPublished ? (
                        <>
                          <span className={`badge ${isMal ? "badge-danger" : "badge-success"}`}>{isMal ? "Result: Malpractice" : `Result: ${sub.mcqScore}/${sub.mcqTotal}`}</span>
                          <button type="button" className="btn-soft" onClick={() => setSheetModal({ quiz: q, attempt: sub, isTeacher: false })}>View Answer Sheet</button>
                        </>
                      ) : <span className="badge badge-warn">Submitted · Awaiting Publish</span>
                    ) : phase === "upcoming" ? (
                      <span className="badge badge-warn">Opens at {formatSchedule(q.startTime)}</span>
                    ) : phase === "closed" ? (
                      <span className="badge badge-danger">Closed (Time Ended)</span>
                    ) : (
                      <button type="button" className="btn-primary" onClick={() => startProctoredQuiz(q._id)}>Start Proctored Test</button>
                    )
                  ) : (
                    <>
                      <button type="button" className="btn-soft" onClick={() => openResults(q)}>{(q.attempts || []).length} Sub(s)</button>
                      <button type="button" className={`badge ${q.resultsPublished ? "badge-success" : "badge-warn"}`} style={{ border: "none", cursor: "pointer" }} onClick={() => togglePublish(q._id)}>
                        {q.resultsPublished ? "Published ✓" : "Publish Results"}
                      </button>
                      {canManage && <button type="button" className="icon-btn del" onClick={() => handleDelete(q._id)}><i className="fa-solid fa-trash" /></button>}
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={createOpen} title="Create Quiz / Proctored Test" wide onClose={() => setCreateOpen(false)}>
        <form className="modal-form" onSubmit={handleCreateQuiz}>
          <div><label>Title</label><input value={quizForm.title} onChange={(e) => setQuizForm((p) => ({ ...p, title: e.target.value }))} required /></div>
          <div className="modal-form-row">
            <div><label>Year</label><select value={quizForm.year} onChange={(e) => setQuizForm((p) => ({ ...p, year: e.target.value }))}>{teacherYears.map((y) => <option key={y}>{y}</option>)}</select></div>
            <div><label>Duration (mins)</label><input type="number" min={1} max={180} value={quizForm.durationMins} onChange={(e) => setQuizForm((p) => ({ ...p, durationMins: e.target.value }))} required /></div>
          </div>
          <div className="modal-form-row">
            <div><label>Start Time</label><input type="datetime-local" value={quizForm.startTime} onChange={(e) => setQuizForm((p) => ({ ...p, startTime: e.target.value }))} /></div>
            <div><label>End Time</label><input type="datetime-local" value={quizForm.endTime} onChange={(e) => setQuizForm((p) => ({ ...p, endTime: e.target.value }))} /></div>
          </div>
          <div><label>Subject</label><select value={quizForm.subject} onChange={(e) => setQuizForm((p) => ({ ...p, subject: e.target.value }))}>{teacherSubjects.map((s) => <option key={s}>{s}</option>)}</select></div>

          <div style={{ background: "rgba(212,175,55,0.08)", padding: 10, borderRadius: 10 }}>
            <strong style={{ fontSize: 13 }}>Auto-Generate Questions from PDF</strong>
            <div className="modal-form-row" style={{ marginTop: 6 }}>
              <div><label>PDF File</label><input ref={pdfInputRef} type="file" accept="application/pdf,.pdf" /></div>
              <div><label>Count</label><input type="number" min={1} max={30} value={pdfCount} onChange={(e) => setPdfCount(e.target.value)} /></div>
            </div>
            <div className="modal-form-row" style={{ marginTop: 6, alignItems: "end" }}>
              <div><label>Type</label><select value={pdfMode} onChange={(e) => setPdfMode(e.target.value)}><option value="mix">Mix (MCQ + Written)</option><option value="mcq">MCQ Only</option><option value="text">Written Only</option></select></div>
              <button type="button" className="btn-soft" onClick={handleGenerateFromPdf}>Generate Questions</button>
            </div>
            {pdfStatus && <small style={{ display: "block", marginTop: 6 }}>{pdfStatus}</small>}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <strong>Questions ({questions.length})</strong>
            <div className="action-btns">
              <button type="button" className="btn-soft" onClick={() => setQuestions((p) => [...p, { type: "mcq", q: "", options: ["", "", "", ""], answer: 0 }])}>+ MCQ</button>
              <button type="button" className="btn-soft" onClick={() => setQuestions((p) => [...p, { type: "text", q: "" }])}>+ Written</button>
            </div>
          </div>

          {questions.map((q, idx) => (
            <div key={idx} style={{ padding: 10, border: "1px solid var(--border)", borderRadius: 10, background: "var(--cream)" }}>
              <strong style={{ fontSize: 12 }}>Q{idx + 1} ({q.type.toUpperCase()})</strong>
              <input value={q.q} placeholder="Question text" required style={{ margin: "6px 0" }} onChange={(e) => setQuestions((p) => p.map((item, i) => (i === idx ? { ...item, q: e.target.value } : item)))} />
              {q.type === "mcq" && (
                <>
                  <div className="modal-form-row">
                    {[0, 1, 2, 3].map((oi) => (
                      <input key={oi} value={q.options?.[oi] || ""} placeholder={`Option ${oi + 1}`} required onChange={(e) => setQuestions((p) => p.map((item, i) => (i === idx ? { ...item, options: item.options.map((o, k) => (k === oi ? e.target.value : o)) } : item)))} />
                    ))}
                  </div>
                  <select value={q.answer} style={{ marginTop: 6 }} onChange={(e) => setQuestions((p) => p.map((item, i) => (i === idx ? { ...item, answer: Number(e.target.value) } : item)))}>
                    <option value={0}>Correct: Option A</option>
                    <option value={1}>Correct: Option B</option>
                    <option value={2}>Correct: Option C</option>
                    <option value={3}>Correct: Option D</option>
                  </select>
                </>
              )}
            </div>
          ))}

          <button type="submit" className="btn-primary btn-full">Publish Quiz to Students</button>
        </form>
      </Modal>

      <Modal open={Boolean(resultsModal)} title={`Results & Malpractice — ${resultsModal?.quiz?.title || ""}`} wide onClose={() => setResultsModal(null)}>
        {resultsModal && (
          <div className="compact-list">
            {(resultsModal.attempts || []).length ? resultsModal.attempts.map((a) => {
              const isMal = a.resultStatus === "Malpractice" || a.malpracticeCount > 0 || a.forcedExit;
              return (
                <div key={a._id} className="compact-item">
                  <div>
                    <strong>{a.studentName} ({a.studentId}) — {isMal ? "Result: Malpractice" : `MCQ: ${a.mcqScore}/${a.mcqTotal}`}</strong>
                    <span>{a.malpracticeCount} alert(s)</span>
                  </div>
                  <div className="action-btns">
                    <span className={`badge ${isMal ? "badge-danger" : "badge-success"}`}>{isMal ? "Malpractice" : "Clean"}</span>
                    <button type="button" className="btn-soft" onClick={() => setSheetModal({ quiz: resultsModal.quiz, attempt: a, isTeacher: true })}>Answer Sheet</button>
                  </div>
                </div>
              );
            }) : <p>No student submissions yet.</p>}
          </div>
        )}
      </Modal>

      <Modal open={Boolean(sheetModal)} title={`Answer Sheet — ${sheetModal?.quiz?.title || ""}`} wide onClose={() => setSheetModal(null)}>
        {sheetModal && <AnswerSheetView quiz={sheetModal.quiz} attempt={sheetModal.attempt} isTeacher={sheetModal.isTeacher} />}
      </Modal>

      {activeQuiz && createPortal(
        <div className="quiz-lock-overlay">
          <div className="quiz-lock-shell">
            <div className="quiz-lock-header">
              <div>
                <span className="portal-pill">{activeQuiz.subject} · Proctored Mode</span>
                <h2>{activeQuiz.title}</h2>
              </div>
              <div className="quiz-timer-box"><i className="fa-solid fa-clock" /><span>{mm}:{ss}</span></div>
            </div>
            {malWarning && <div className="quiz-warning-banner"><i className="fa-solid fa-triangle-exclamation" /><span>{malWarning}</span></div>}
            <div className="quiz-questions-wrap">
              {(activeQuiz.questions || []).map((q, idx) => (
                <div key={idx} className="quiz-q-card">
                  <h4>Q{idx + 1}. {q.q}</h4>
                  {q.type === "mcq" ? (
                    <div className="mcq-options">
                      {(q.options || []).map((opt, oi) => (
                        <label key={oi} className="mcq-option">
                          <input type="radio" name={`q_${idx}`} checked={answers[idx] === oi} onChange={() => setAnswers((p) => ({ ...p, [idx]: oi }))} />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <textarea rows={3} placeholder="Write your answer..." value={answers[idx] || ""} onChange={(e) => setAnswers((p) => ({ ...p, [idx]: e.target.value }))} />
                  )}
                </div>
              ))}
            </div>
            <div className="quiz-lock-footer">
              <button type="button" className="btn-soft" onClick={() => submitActiveQuiz(true)}>Go Back (Reports Malpractice)</button>
              <button type="button" className="btn-primary" onClick={() => submitActiveQuiz(false)}>Submit Test</button>
            </div>
          </div>
        </div>,
        document.body
      )}
      </div>
    </div>
  );
}
