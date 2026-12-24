import { useEffect, useRef, useState } from "react";
import { BookOpen, Bot, Loader2, MessageSquarePlus, Send, ShieldCheck, Sparkles, Trash2, User } from "lucide-react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { SUBJECT_CATALOG } from "../../utils/subjectsCatalog";
import AiFormattedMessage from "../../components/AiFormattedMessage";
import { AI_VOICE_LANGUAGES, AiVoiceMicButton, AiVoicePlaybackControls, stopAllSpeech } from "../../components/AiVoiceControls";

const QUICK_PROMPTS = [
  { label: "Explain a concept", text: "Explain the difference between a stack and a queue with a simple example." },
  { label: "Revision notes", text: "Create concise revision notes on Normalization (1NF, 2NF, 3NF) in DBMS." },
  { label: "Summarize lesson", text: "Summarize the SDLC phases and compare Waterfall vs Agile." },
  { label: "Practice MCQs", text: "Generate 3 new practice MCQs on Set Theory with explanations." },
  { label: "Study plan", text: "Create a 5-day study plan to prepare for my upcoming BCA semester exams." }
];

export default function StudentAiPanel({ showToast }) {
  const { user } = useAuth();
  const studentYear = user?.years?.[0] || "1st Year";
  const subjects = SUBJECT_CATALOG;

  const [chats, setChats] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [subject, setSubject] = useState("");
  const [input, setInput] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [historyOpenMobile, setHistoryOpenMobile] = useState(false);
  const [voiceLang, setVoiceLang] = useState("en-IN");
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const endRef = useRef(null);

  const loadChats = async (selectId = null) => {
    setLoadingList(true);
    try {
      const res = await api.getStudentAiChats();
      const list = res.data || [];
      setChats(list);
      const targetId = selectId || activeChat?._id;
      if (targetId && list.some((c) => c._id === targetId)) {
        const detail = await api.getStudentAiChat(targetId);
        setActiveChat(detail.data);
      } else if (list.length && !selectId) {
        const detail = await api.getStudentAiChat(list[0]._id);
        setActiveChat(detail.data);
      } else if (!list.length) {
        setActiveChat(null);
      }
    } catch (err) {
      setErrorMsg(err.message || "Could not load chat history");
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
      const res = await api.createStudentAiChat({ title: "New Chat", subject, year: studentYear });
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
      const res = await api.getStudentAiChat(id);
      setActiveChat(res.data);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDeleteChat = async (id, e) => {
    e.stopPropagation();
    try {
      await api.deleteStudentAiChat(id);
      showToast("Chat deleted");
      if (activeChat?._id === id) setActiveChat(null);
      loadChats();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleSend = async (customText = null) => {
    const text = String(customText ?? input).trim();
    if (!text || sending) return;
    stopAllSpeech();
    setSpeakingMsgId(null);
    setErrorMsg("");
    setSending(true);
    if (customText === null) setInput("");

    try {
      const res = await api.sendStudentAiMessage({
        chatId: activeChat?._id || undefined,
        message: text,
        subject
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
                <span className="ai-chat-title">{c.title || "New Chat"}</span>
                <button type="button" className="ai-chat-del" aria-label="Delete chat" onClick={(e) => handleDeleteChat(c._id, e)}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          ) : (
            <p className="ai-muted-note">No saved chats yet. Start a study conversation!</p>
          )}
        </div>

        <div className="ai-shield-note">
          <ShieldCheck size={15} />
          <span>Educational mode active · Quiz &amp; exam answers are protected.</span>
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
              <h3>Hillsinai AI Study Assistant</h3>
              <p>{studentYear} · Academic explanations, notes, summaries &amp; study plans</p>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <select value={voiceLang} onChange={(e) => setVoiceLang(e.target.value)} className="ai-subject-select" aria-label="Voice language">
              {AI_VOICE_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
            <select value={subject} onChange={(e) => setSubject(e.target.value)} className="ai-subject-select" aria-label="Filter subject">
              <option value="">All {studentYear} Subjects</option>
              {subjects.map((s) => (
                <option key={s.name || s} value={s.name || s}>{s.name || s}</option>
              ))}
            </select>
          </div>
        </header>

        <div className="ai-messages-area">
          {!messages.length ? (
            <div className="ai-welcome-box">
              <div className="ai-welcome-icon"><Sparkles size={24} /></div>
              <h4>Ask any academic or study question</h4>
              <p>Get clear lesson explanations, revision notes, summaries, formulas, study plans, and new practice MCQs.</p>
              <div className="ai-quick-grid">
                {QUICK_PROMPTS.map((qp) => (
                  <button key={qp.label} type="button" className="ai-quick-chip" onClick={() => handleSend(qp.text)}>
                    <BookOpen size={14} /> <span>{qp.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div key={idx} className={`ai-msg-row ${m.role === "user" ? "is-user" : "is-assistant"}`}>
                <div className="ai-msg-avatar">
                  {m.role === "user" ? <User size={16} /> : <Bot size={16} />}
                </div>
                <div className={`ai-msg-bubble ${m.blockedReason ? "is-guarded" : ""}`}>
                  {m.role === "assistant" ? (
                    <>
                      <AiFormattedMessage content={m.content} />
                      <div className="ai-msg-actions">
                        <AiVoicePlaybackControls
                          text={m.content}
                          language={voiceLang}
                          activeId={speakingMsgId}
                          myId={`stu-${idx}`}
                          onActiveChange={setSpeakingMsgId}
                        />
                      </div>
                    </>
                  ) : (
                    <div className="ai-msg-text">{m.content}</div>
                  )}
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="ai-msg-row is-assistant">
              <div className="ai-msg-avatar"><Bot size={16} /></div>
              <div className="ai-msg-bubble ai-typing">
                <Loader2 size={16} className="ai-spin" /> <span>Thinking through your study question...</span>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {errorMsg && <div className="ai-error-banner">{errorMsg}</div>}

        <form
          className="ai-input-bar"
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
        >
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Ask a study question, request revision notes, or summarize a topic..."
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
    </div>
  );
}
