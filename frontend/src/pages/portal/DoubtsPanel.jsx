import { useEffect, useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { HelpCircle } from "lucide-react";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";
import StudentSubjectPicker from "../../components/StudentSubjectPicker";
import { BCA_SUBJECTS } from "../../utils/teacherScope";

export default function DoubtsPanel({ showToast, subjectFilter }) {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const isTeacher = user?.role === "teacher";

  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [pickedSubject, setPickedSubject] = useState("");
  const activeSubject = subjectFilter || pickedSubject;
  const [loading, setLoading] = useState(true);
  const [askOpen, setAskOpen] = useState(false);
  const [answerTarget, setAnswerTarget] = useState(null);
  const [askForm, setAskForm] = useState({ subject: subjectFilter || BCA_SUBJECTS[0], question: "" });
  const [answerText, setAnswerText] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getDoubts();
      setItems(res.data || []);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAsk = async (e) => {
    e.preventDefault();
    try {
      await api.createDoubt(askForm);
      showToast("Doubt sent to your subject teacher!");
      setAskOpen(false);
      setAskForm({ subject: BCA_SUBJECTS[0], question: "" });
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleAnswer = async (e) => {
    e.preventDefault();
    try {
      await api.answerDoubt(answerTarget._id, answerText);
      showToast("Answer sent to student!");
      setAnswerTarget(null);
      setAnswerText("");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteDoubt(id);
      showToast("Doubt removed");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const filtered = items.filter((d) => (!activeSubject || d.subject === activeSubject) && (statusFilter === "all" || d.status === statusFilter));

  if (isStudent && !activeSubject) {
    return (
      <StudentSubjectPicker
        title="Ask a Doubt — Select Subject"
        subtitle="Click a subject to view your doubts or ask a new question"
        items={items}
        singularLabel="Doubt"
        pluralLabel="Doubts"
        onSelectSubject={(sub) => {
          setPickedSubject(sub);
          setAskForm((p) => ({ ...p, subject: sub }));
        }}
      />
    );
  }

  return (
    <div className="card-box">
      <div className="card-box-head">
        <div>
          <h3>{isStudent ? "Ask a Doubt" : "Student Doubts & Answers"}</h3>
          <p>{isStudent ? "Ask subject questions directly to your teachers" : "Respond to student questions for your assigned subjects"}</p>
        </div>
        <div className="search-filters">
          {isStudent && !subjectFilter && pickedSubject && (
            <button type="button" className="btn-soft" onClick={() => setPickedSubject("")}>
              <i className="fa-solid fa-arrow-left" /> All Subjects
            </button>
          )}
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Status</option>
            <option value="Pending">Pending</option>
            <option value="Answered">Answered</option>
          </select>
          {isStudent && (
            <button type="button" className="btn-primary" onClick={() => setAskOpen(true)}>
              + Ask a Doubt
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <p>Loading doubts...</p>
      ) : (
        <div className="cards-grid">
          {filtered.length ? (
            filtered.map((d) => (
              <article key={d._id} className="item-card">
                <div className="item-card-top">
                  <span className="badge badge-sage">{d.year} · {d.subject}</span>
                  <span className={`badge ${d.status === "Answered" ? "badge-success" : "badge-warn"}`}>{d.status}</span>
                </div>
                <h3>{d.question}</h3>
                <div className="item-card-meta">
                  <span>Student: {d.studentName} ({d.studentId})</span>
                </div>
                {d.answer ? (
                  <div style={{ marginTop: 10, padding: 10, borderRadius: 10, background: "#f0fdf4", border: "1px solid rgba(22,163,74,0.25)" }}>
                    <strong style={{ fontSize: 12.5, color: "#166534" }}>Answer by {d.answeredBy} ({d.answeredAt}):</strong>
                    <p style={{ margin: "4px 0 0", fontSize: 13 }}>{d.answer}</p>
                  </div>
                ) : (
                  <p style={{ fontSize: 12.5, opacity: 0.75, marginTop: 8 }}>Awaiting teacher reply...</p>
                )}
                <div className="event-actions">
                  {isTeacher && (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        setAnswerTarget(d);
                        setAnswerText(d.answer || "");
                      }}
                    >
                      {d.status === "Answered" ? "Edit Answer" : "Give Answer"}
                    </button>
                  )}
                  {(isStudent || isTeacher) && (
                    <button type="button" className="icon-btn del" onClick={() => handleDelete(d._id)}>
                      <i className="fa-solid fa-trash" />
                    </button>
                  )}
                </div>
              </article>
            ))
          ) : (
            <EmptyState icon={HelpCircle} title="No doubts found" description="Questions asked by students and faculty replies will appear here." />
          )}
        </div>
      )}

      <Modal open={askOpen} title="Ask a Doubt to Teacher" onClose={() => setAskOpen(false)}>
        <form className="modal-form" onSubmit={handleAsk}>
          <div>
            <label>Subject</label>
            <select value={askForm.subject} onChange={(e) => setAskForm((p) => ({ ...p, subject: e.target.value }))}>
              {BCA_SUBJECTS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label>Your Doubt / Question</label>
            <textarea
              rows={4}
              value={askForm.question}
              onChange={(e) => setAskForm((p) => ({ ...p, question: e.target.value }))}
              placeholder="Write your question clearly for the teacher..."
              required
            />
          </div>
          <button type="submit" className="btn-primary btn-full">Send Doubt to Teacher</button>
        </form>
      </Modal>

      <Modal open={Boolean(answerTarget)} title={`Answer Doubt — ${answerTarget?.studentName || ""}`} onClose={() => setAnswerTarget(null)}>
        <form className="modal-form" onSubmit={handleAnswer}>
          <div style={{ padding: 10, borderRadius: 10, background: "var(--cream)", fontSize: 13 }}>
            <strong>{answerTarget?.subject}:</strong> {answerTarget?.question}
          </div>
          <div>
            <label>Teacher Answer / Explanation</label>
            <textarea
              rows={4}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="Write a clear explanation for the student..."
              required
            />
          </div>
          <button type="submit" className="btn-primary btn-full">Send Answer</button>
        </form>
      </Modal>
    </div>
  );
}
