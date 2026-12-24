import { useEffect, useRef, useState } from "react";
import { Bot, CheckCircle2, Copy, Loader2, MessageSquarePlus, Send, Sparkles, Trash2, User } from "lucide-react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { getTeacherSubjects, getTeacherYears } from "../../utils/teacherScope";
import Modal from "../../components/Modal";
import AiFormattedMessage from "../../components/AiFormattedMessage";
import { AI_VOICE_LANGUAGES, AiVoiceMicButton, AiVoicePlaybackControls, stopAllSpeech } from "../../components/AiVoiceControls";

const TEACHING_MODES = [
  { id: "lesson-plan", label: "Lesson Plan" },
  { id: "notes", label: "Educational Notes" },
  { id: "summary", label: "Topic Summary" },
  { id: "mcqs", label: "Practice MCQs (Draft)" },
  { id: "explanations", label: "Question Explanations" },
  { id: "revision", label: "Revision Material" },
  { id: "activity", label: "Classroom Activity" },
  { id: "objectives", label: "Learning Objectives" },
  { id: "assignment-idea", label: "Assignment Ideas" },
  { id: "general", label: "General Teaching Help" }
];

export default function TeacherAiPanel({ showToast }) {
  const { user } = useAuth();
  const teacherYears = getTeacherYears(user);
  const teacherSubjects = getTeacherSubjects(user);

  const [chats, setChats] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [year, setYear] = useState(teacherYears[0] || "1st Year");
  const [subject, setSubject] = useState(teacherSubjects[0] || "");
  const [mode, setMode] = useState("lesson-plan");
  const [input, setInput] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [historyOpenMobile, setHistoryOpenMobile] = useState(false);
  const [voiceLang, setVoiceLang] = useState("en-IN");
  const [speakingMsgId, setSpeakingMsgId] = useState(null);

  // Editable draft review modal (never auto-publishes without manual teacher approval)
  const [editModal, setEditModal] = useState({ open: false, text: "" });
  const [quizReviewModal, setQuizReviewModal] = useState({ open: false, title: "", durationMins: 10, questions: [] });
  const [publishingQuiz, setPublishingQuiz] = useState(false);
  const endRef = useRef(null);

  const loadChats = async (selectId = null) => {
    setLoadingList(true);
    try {
      const res = await api.getTeacherAiChats();
      const list = res.data || [];
      setChats(list);
      const targetId = selectId || activeChat?._id;
      if (targetId && list.some((c) => c._id === targetId)) {
        const detail = await api.getTeacherAiChat(targetId);
        setActiveChat(detail.data);
      } else if (list.length && !selectId) {
        const detail = await api.getTeacherAiChat(list[0]._id);
        setActiveChat(detail.data);
      } else if (!list.length) {
        setActiveChat(null);
      }
    } catch (err) {
      setErrorMsg(err.message || "Could not load chats");
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadChats();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeChat?.messages?.length, sending]);

  const handleNewChat = async () => {
    stopAllSpeech();
    setSpeakingMsgId(null);
    setErrorMsg("");
    try {
      const res = await api.createTeacherAiChat({ title: "New Teaching Chat", subject, year, mode });
      setActiveChat(res.data);
      setHistoryOpenMobile(false);
      await loadChats(res.data._id);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleSelectChat = async (id) => {
    stopAllSpeech();
    setSpeakingMsgId(null);
    setErrorMsg("");
    setHistoryOpenMobile(false);
    try {
      const res = await api.getTeacherAiChat(id);
      setActiveChat(res.data);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDeleteChat = async (id, e) => {
    e.stopPropagation();
    try {
      await api.deleteTeacherAiChat(id);
      showToast("Chat deleted");
      if (activeChat?._id === id) setActiveChat(null);
      loadChats();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    stopAllSpeech();
    setSpeakingMsgId(null);
    setErrorMsg("");
    setSending(true);
    setInput("");

    try {
      const res = await api.sendTeacherAiMessage({
        chatId: activeChat?._id || undefined,
        message: text,
        subject,
        year,
        mode
      });
      setActiveChat(res.data);
      loadChats(res.data._id);
    } catch (err) {
      setErrorMsg(err.message || "AI request failed");
      showToast(err.message || "AI request failed", "error");
    } finally {
      setSending(false);
    }
  };

  const handleApproveAndCreateQuiz = async (e) => {
    e.preventDefault();
    if (publishingQuiz || !quizReviewModal.questions.length) return;
    setPublishingQuiz(true);
    try {
      const now = new Date();
      const later = new Date(now.getTime() + 2 * 60 * 60 * 1000);
      await api.createQuiz({
        title: quizReviewModal.title.trim(),
        subject,
        year,
        durationMins: Number(quizReviewModal.durationMins) || 10,
        startTime: now.toISOString(),
        endTime: later.toISOString(),
        questions: quizReviewModal.questions
      });
      showToast("Approved questions added to Quizzes & Tests!");
      setQuizReviewModal({ open: false, title: "", durationMins: 10, questions: [] });
    } catch (err) {
      showToast(err.message || "Failed to publish approved quiz", "error");
    } finally {
      setPublishingQuiz(false);
    }
  };

  const messages = activeChat?.messages || [];

  return (
    <div className="ai-shell">
      <aside className={`ai-history-pane ${historyOpenMobile ? "is-open" : ""}`}>
        <div className="ai-history-top">
          <button type="button" className="btn-primary btn-full" onClick={handleNewChat} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
            <MessageSquarePlus size={16} /> New Chat
          </button>
        </div>

        <div className="ai-history-list">
          {loadingList ? (
            <p className="ai-muted-note">Loading chats...</p>
          ) : chats.length ? (
            chats.map((c) => (
              <div
                key={c._id}
                role="button"
                tabIndex={0}
                className={`ai-chat-item ${activeChat?._id === c._id ? "is-active" : ""}`}
                onClick={() => handleSelectChat(c._id)}
                onKeyDown={(e) => e.key === "Enter" && handleSelectChat(c._id)}
              >
                <span className="ai-chat-title">{c.title || "New Teaching Chat"}</span>
                <button type="button" className="ai-chat-del" aria-label="Delete chat" onClick={(e) => handleDeleteChat(c._id, e)}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          ) : (
            <p className="ai-muted-note">No saved teaching chats yet.</p>
          )}
        </div>

        <div className="ai-shield-note">
          <CheckCircle2 size={15} />
          <span>Drafts require manual faculty review before publishing to students.</span>
        </div>
      </aside>

      <section className="ai-main-pane">
        <header className="ai-main-head">
          <div className="ai-head-left">
            <button type="button" className="btn-soft mobile-only-inline" onClick={() => setHistoryOpenMobile((p) => !p)}>
              {historyOpenMobile ? "Hide Chats" : "Chats"}
            </button>
            <div className="ai-brand-badge"><Bot size={18} /></div>
            <div>
              <h3>Hillsinai AI Teaching Assistant</h3>
              <p>Lesson plans, notes, revision materials, classroom activities &amp; draft MCQs</p>
            </div>
          </div>
          <div className="ai-teacher-controls">
            <select value={voiceLang} onChange={(e) => setVoiceLang(e.target.value)} aria-label="Voice language">
              {AI_VOICE_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
            <select value={mode} onChange={(e) => setMode(e.target.value)} aria-label="Teaching task mode">
              {TEACHING_MODES.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
            <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Target year">
              {teacherYears.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <select value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Target subject">
              {teacherSubjects.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </header>

        <div className="ai-messages-area">
          {!messages.length ? (
            <div className="ai-welcome-box">
              <div className="ai-welcome-icon"><Sparkles size={24} /></div>
              <h4>Prepare teaching content faster</h4>
              <p>Choose a mode above (Lesson Plan, Notes, Practice MCQs, Revision, Classroom Activity) and enter your topic below. You can edit any output or manually approve draft MCQs before adding them to Quizzes.</p>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div key={idx} className={`ai-msg-row ${m.role === "user" ? "is-user" : "is-assistant"}`}>
                <div className="ai-msg-avatar">
                  {m.role === "user" ? <User size={16} /> : <Bot size={16} />}
                </div>
                <div className="ai-msg-bubble">
                  {m.role === "assistant" ? (
                    <AiFormattedMessage content={m.content} />
                  ) : (
                    <div className="ai-msg-text">{m.content}</div>
                  )}
                  {m.role === "assistant" && (
                    <div className="ai-msg-actions">
                      <AiVoicePlaybackControls
                        text={m.content}
                        language={voiceLang}
                        activeId={speakingMsgId}
                        myId={`tch-${idx}`}
                        onActiveChange={setSpeakingMsgId}
                      />
                      <button
                        type="button"
                        className="btn-soft"
                        onClick={() => {
                          navigator.clipboard?.writeText(m.content);
                          showToast("Copied to clipboard");
                        }}
                      >
                        <Copy size={13} /> Copy
                      </button>
                      <button
                        type="button"
                        className="btn-soft"
                        onClick={() => setEditModal({ open: true, text: m.content })}
                      >
                        Review &amp; Edit
                      </button>
                      {Array.isArray(m.draftQuestions) && m.draftQuestions.length > 0 && (
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() =>
                            setQuizReviewModal({
                              open: true,
                              title: `${subject || "Course"} Practice Quiz`,
                              durationMins: 10,
                              questions: m.draftQuestions.map((q) => ({ ...q, options: [...q.options] }))
                            })
                          }
                        >
                          Review &amp; Approve {m.draftQuestions.length} Draft MCQ(s)
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="ai-msg-row is-assistant">
              <div className="ai-msg-avatar"><Bot size={16} /></div>
              <div className="ai-msg-bubble ai-typing">
                <Loader2 size={16} className="ai-spin" /> <span>Generating teaching draft...</span>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {errorMsg && <div className="ai-error-banner">{errorMsg}</div>}

        <form className="ai-input-bar" onSubmit={handleSend}>
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend(e);
              }
            }}
            placeholder="Enter a topic, learning objective, or request practice MCQs..."
            disabled={sending}
          />
          <AiVoiceMicButton
            language={voiceLang}
            disabled={sending}
            onTranscript={(t) => setInput(t)}
            onError={(msg) => setErrorMsg(msg)}
          />
          <button type="submit" className="btn-primary ai-send-btn" disabled={sending || !input.trim()} aria-label="Send message">
            {sending ? <Loader2 size={17} className="ai-spin" /> : <Send size={17} />}
          </button>
        </form>
      </section>

      <Modal open={editModal.open} title="Review & Edit Generated Content" onClose={() => setEditModal({ open: false, text: "" })}>
        <div className="modal-form">
          <textarea rows={12} value={editModal.text} onChange={(e) => setEditModal((p) => ({ ...p, text: e.target.value }))} />
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                navigator.clipboard?.writeText(editModal.text);
                showToast("Edited content copied to clipboard");
                setEditModal({ open: false, text: "" });
              }}
            >
              Copy Edited Text
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={quizReviewModal.open}
        title="Review & Approve Draft MCQs Before Publishing"
        onClose={() => setQuizReviewModal({ open: false, title: "", durationMins: 10, questions: [] })}
      >
        <form className="modal-form" onSubmit={handleApproveAndCreateQuiz}>
          <div className="modal-form-row">
            <div>
              <label>Quiz Title</label>
              <input value={quizReviewModal.title} onChange={(e) => setQuizReviewModal((p) => ({ ...p, title: e.target.value }))} required />
            </div>
            <div>
              <label>Duration (mins)</label>
              <input type="number" min={1} max={180} value={quizReviewModal.durationMins} onChange={(e) => setQuizReviewModal((p) => ({ ...p, durationMins: e.target.value }))} required />
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: "48vh", overflowY: "auto" }}>
            {quizReviewModal.questions.map((q, qi) => (
              <div key={qi} style={{ padding: 10, borderRadius: 10, border: "1px solid rgba(52,69,53,0.16)", background: "#f8faf7" }}>
                <label style={{ fontSize: 12 }}>Question {qi + 1}</label>
                <input
                  value={q.q}
                  onChange={(e) =>
                    setQuizReviewModal((p) => ({
                      ...p,
                      questions: p.questions.map((item, idx) => (idx === qi ? { ...item, q: e.target.value } : item))
                    }))
                  }
                  required
                />
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginTop: 6 }}>
                  {q.options.map((opt, oi) => (
                    <input
                      key={oi}
                      value={opt}
                      onChange={(e) =>
                        setQuizReviewModal((p) => ({
                          ...p,
                          questions: p.questions.map((item, idx) =>
                            idx === qi ? { ...item, options: item.options.map((o, k) => (k === oi ? e.target.value : o)) } : item
                          )
                        }))
                      }
                      required
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <button type="submit" className="btn-primary btn-full" disabled={publishingQuiz}>
            {publishingQuiz ? "Publishing..." : "Approve & Publish to Quizzes"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
