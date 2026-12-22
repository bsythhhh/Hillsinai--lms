import { useEffect, useState } from "react";
import { CheckCircle2, Code2, Edit3, FileText, Globe, Plus, Trash2, Users, XCircle } from "lucide-react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { getTeacherCodingSubjects, getTeacherYears } from "../../utils/teacherScope";
import KpiCard from "../../components/KpiCard";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";

export default function TeacherCodingLabPanel({ showToast }) {
  const { user } = useAuth();
  const eligibleSubjects = getTeacherCodingSubjects(user);
  const teacherYears = getTeacherYears(user);

  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState("all");

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    subject: eligibleSubjects[0] || "",
    year: teacherYears[0] || "1st Year",
    language: "python",
    difficulty: "Easy",
    instructions: "",
    sampleInput: "",
    sampleOutput: "",
    starterCode: "",
    starterHtml: "",
    starterCss: "",
    starterJs: "",
    maxMarks: "20",
    deadline: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    testCases: [{ input: "", expectedOutput: "", isHidden: false }]
  });

  // Submissions Modal
  const [subTarget, setSubTarget] = useState(null);
  const [reviewDrafts, setReviewDrafts] = useState({});
  const [savingReviewId, setSavingReviewId] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getTeacherCodingAssignments({ subject: subjectFilter, year: yearFilter });
      setAssignments(res.data || []);
    } catch (err) {
      showToast(err.message || "Failed to load coding assignments", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (eligibleSubjects.length) load();
  }, [subjectFilter, yearFilter]);

  if (!eligibleSubjects.length) {
    return (
      <div className="card-box">
        <EmptyState
          icon={Code2}
          title="Restricted to Programming & OJT Faculty"
          description="Coding Lab Management is available only to teachers assigned to Programming & Software Eng. Foundations or OJT."
        />
      </div>
    );
  }

  const openCreate = () => {
    setEditingId(null);
    setForm({
      title: "",
      subject: eligibleSubjects[0] || "",
      year: teacherYears[0] || "1st Year",
      language: "python",
      difficulty: "Easy",
      instructions: "",
      sampleInput: "",
      sampleOutput: "",
      starterCode: "",
      starterHtml: "",
      starterCss: "",
      starterJs: "",
      maxMarks: "20",
      deadline: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      testCases: [{ input: "", expectedOutput: "", isHidden: false }]
    });
    setFormOpen(true);
  };

  const openEdit = (a) => {
    setEditingId(a._id);
    setForm({
      title: a.title,
      subject: a.subject,
      year: a.year,
      language: a.language,
      difficulty: a.difficulty || "Easy",
      instructions: a.instructions || "",
      sampleInput: a.sampleInput || "",
      sampleOutput: a.sampleOutput || "",
      starterCode: a.starterCode || "",
      starterHtml: a.starterHtml || "",
      starterCss: a.starterCss || "",
      starterJs: a.starterJs || "",
      maxMarks: String(a.maxMarks ?? 20),
      deadline: a.deadline,
      testCases: (a.testCases || []).length ? a.testCases : [{ input: "", expectedOutput: "", isHidden: false }]
    });
    setFormOpen(true);
  };

  const handleSave = async (status) => {
    if (saving) return;
    if (!form.title.trim() || !form.instructions.trim() || !form.deadline) {
      return showToast("Title, instructions, and deadline are required", "error");
    }
    setSaving(true);
    try {
      const payload = { ...form, maxMarks: Number(form.maxMarks) || 20, status };
      if (editingId) {
        await api.updateTeacherCodingAssignment(editingId, payload);
        showToast(status === "published" ? "Coding assignment updated & published!" : "Draft saved");
      } else {
        await api.createTeacherCodingAssignment(payload);
        showToast(status === "published" ? "Coding assignment published!" : "Draft saved");
      }
      setFormOpen(false);
      load();
    } catch (err) {
      showToast(err.message || "Could not save coding assignment", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (a) => {
    const next = a.status === "published" ? "draft" : "published";
    try {
      await api.updateTeacherCodingAssignment(a._id, { status: next });
      showToast(next === "published" ? "Assignment published" : "Moved to Drafts");
      load();
    } catch (err) {
      showToast(err.message || "Failed to update status", "error");
    }
  };

  const handleDelete = async (a) => {
    if (!window.confirm(`Delete coding assignment "${a.title}"?`)) return;
    try {
      await api.deleteTeacherCodingAssignment(a._id);
      showToast("Coding assignment deleted");
      load();
    } catch (err) {
      showToast(err.message || "Delete failed", "error");
    }
  };

  const handleReviewSubmission = async (studentId, verdictStatus = null) => {
    if (!subTarget || savingReviewId) return;
    const draft = reviewDrafts[studentId] || {};
    const nextMarks =
      verdictStatus === "Correct Code"
        ? subTarget.maxMarks
        : verdictStatus === "Wrong Code"
        ? 0
        : draft.marks;

    setSavingReviewId(studentId);
    try {
      await api.reviewCodingSubmission(subTarget._id, studentId, {
        marks: nextMarks,
        feedback: draft.feedback || "",
        ...(verdictStatus ? { resultStatus: verdictStatus } : {})
      });
      if (verdictStatus) {
        setReviewDrafts((p) => ({
          ...p,
          [studentId]: { ...draft, marks: nextMarks }
        }));
      }
      showToast(verdictStatus ? `Marked as ${verdictStatus}` : "Evaluation saved!");
      const res = await api.getTeacherCodingAssignments({ subject: subjectFilter, year: yearFilter });
      setAssignments(res.data || []);
      const updated = (res.data || []).find((x) => x._id === subTarget._id);
      if (updated) setSubTarget(updated);
    } catch (err) {
      showToast(err.message || "Failed to save review", "error");
    } finally {
      setSavingReviewId("");
    }
  };

  const totalCount = assignments.length;
  const pubCount = assignments.filter((a) => a.status === "published").length;
  const draftCount = totalCount - pubCount;
  const totalSubs = assignments.reduce((s, a) => s + (a.submissions?.length || 0), 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box-head" style={{ marginBottom: 0 }}>
        <div>
          <h2 style={{ fontSize: 20, color: "#1b261d" }}>Coding Lab Management</h2>
          <p style={{ fontSize: 13, color: "#5b705d" }}>
            Eligible Subjects: {eligibleSubjects.join(", ")}
          </p>
        </div>
        <div className="search-filters">
          <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} aria-label="Filter eligible subject">
            <option value="all">All Eligible Subjects</option>
            {eligibleSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} aria-label="Filter year">
            <option value="all">All My Years</option>
            {teacherYears.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <button type="button" className="btn-primary" onClick={openCreate} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Plus size={15} /> Create Coding Assignment
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <KpiCard label="Total Coding Tasks" value={totalCount} subtext="Authorized subjects" iconComponent={Code2} />
        <KpiCard label="Published" value={pubCount} subtext="Visible to students" iconComponent={Globe} />
        <KpiCard label="Drafts" value={draftCount} subtext="Unpublished" iconComponent={FileText} />
        <KpiCard label="Total Submissions" value={totalSubs} subtext="Auto-evaluated & reviewed" iconComponent={Users} />
      </div>

      {loading ? (
        <div className="card-box"><p>Loading coding lab assignments...</p></div>
      ) : assignments.length ? (
        <div className="cards-grid">
          {assignments.map((a) => (
            <article key={a._id} className="item-card">
              <div className="item-card-top">
                <span className="badge badge-sage">{a.subject} · {a.year}</span>
                <span className={`badge ${a.status === "published" ? "badge-success" : "badge-warn"}`}>
                  {a.status === "published" ? "Published" : "Draft"}
                </span>
              </div>
              <h3>{a.title}</h3>
              <p>{a.instructions}</p>
              <div className="att-mini-stats" style={{ margin: "6px 0" }}>
                <span className="att-mini-pill">{a.language.toUpperCase()}</span>
                <span className="att-mini-pill">{a.difficulty}</span>
                <span className="att-mini-pill">Max: {a.maxMarks}</span>
                <span className="att-mini-pill">Accepted: {a.stats?.acceptedCount ?? 0}/{a.stats?.submittedCount ?? 0}</span>
              </div>
              <div className="event-actions" style={{ flexWrap: "wrap", gap: 6 }}>
                <button type="button" className="btn-soft" onClick={() => setSubTarget(a)}>
                  <Users size={14} /> Submissions ({(a.submissions || []).length})
                </button>
                <button type="button" className="btn-soft" onClick={() => openEdit(a)}>
                  <Edit3 size={14} /> Edit
                </button>
                <button type="button" className="btn-primary" onClick={() => handleTogglePublish(a)}>
                  <Globe size={14} /> {a.status === "published" ? "Unpublish" : "Publish"}
                </button>
                <button type="button" className="icon-btn del" onClick={() => handleDelete(a)} aria-label="Delete coding assignment">
                  <Trash2 size={14} />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="card-box">
          <EmptyState
            icon={Code2}
            title="No coding assignments yet"
            description="Create a Python, JavaScript, or HTML/CSS/JS lab challenge with automated test cases."
            action={<button type="button" className="btn-primary" onClick={openCreate}>+ Create Coding Assignment</button>}
          />
        </div>
      )}

      {/* Create / Edit Coding Assignment Modal */}
      <Modal open={formOpen} title={editingId ? "Edit Coding Assignment" : "Create Coding Assignment"} onClose={() => setFormOpen(false)}>
        <div className="modal-form">
          <div>
            <label>Title</label>
            <input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} placeholder="e.g. Palindrome Checker" />
          </div>
          <div className="modal-form-row">
            <div>
              <label>Eligible Subject</label>
              <select value={form.subject} onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}>
                {eligibleSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label>Assigned Class</label>
              <select value={form.year} onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}>
                {teacherYears.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>
          <div className="modal-form-row">
            <div>
              <label>Language</label>
              <select value={form.language} onChange={(e) => setForm((p) => ({ ...p, language: e.target.value }))}>
                <option value="python">Python 3</option>
                <option value="javascript">JavaScript</option>
                <option value="web">HTML / CSS / JS</option>
              </select>
            </div>
            <div>
              <label>Difficulty</label>
              <select value={form.difficulty} onChange={(e) => setForm((p) => ({ ...p, difficulty: e.target.value }))}>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>
          </div>
          <div className="modal-form-row">
            <div>
              <label>Max Marks</label>
              <input
                type="number"
                min={1}
                max={500}
                value={form.maxMarks}
                onChange={(e) => setForm((p) => ({ ...p, maxMarks: e.target.value.replace(/^0+(?=\d)/, "") }))}
              />
            </div>
            <div>
              <label>Deadline</label>
              <input type="date" value={form.deadline} onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))} />
            </div>
          </div>
          <div>
            <label>Instructions</label>
            <textarea rows={2} value={form.instructions} onChange={(e) => setForm((p) => ({ ...p, instructions: e.target.value }))} placeholder="Describe problem statement and constraints..." />
          </div>
          {form.language !== "web" && (
            <>
              <div className="modal-form-row">
                <div><label>Sample Input</label><input value={form.sampleInput} onChange={(e) => setForm((p) => ({ ...p, sampleInput: e.target.value }))} /></div>
                <div><label>Sample Output</label><input value={form.sampleOutput} onChange={(e) => setForm((p) => ({ ...p, sampleOutput: e.target.value }))} /></div>
              </div>
              <div>
                <label>Starter Code</label>
                <textarea rows={3} value={form.starterCode} onChange={(e) => setForm((p) => ({ ...p, starterCode: e.target.value }))} />
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <label>Automated Test Cases</label>
                  <button
                    type="button"
                    className="btn-soft"
                    onClick={() => setForm((p) => ({ ...p, testCases: [...p.testCases, { input: "", expectedOutput: "", isHidden: false }] }))}
                  >
                    + Add Test Case
                  </button>
                </div>
                <div className="fc-editor-list">
                  {form.testCases.map((tc, idx) => (
                    <div key={idx} className="fc-editor-card">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <strong>Case #{idx + 1}</strong>
                        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
                          <input
                            type="checkbox"
                            checked={tc.isHidden}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                testCases: p.testCases.map((item, i) => (i === idx ? { ...item, isHidden: e.target.checked } : item))
                              }))
                            }
                            style={{ width: "auto" }}
                          />
                          Hidden
                        </label>
                      </div>
                      <input
                        placeholder="Stdin Input (optional)"
                        value={tc.input}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            testCases: p.testCases.map((item, i) => (i === idx ? { ...item, input: e.target.value } : item))
                          }))
                        }
                      />
                      <input
                        placeholder="Expected Stdout Output"
                        value={tc.expectedOutput}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            testCases: p.testCases.map((item, i) => (i === idx ? { ...item, expectedOutput: e.target.value } : item))
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn-soft" style={{ flex: 1 }} disabled={saving} onClick={() => handleSave("draft")}>Save Draft</button>
            <button type="button" className="btn-primary" style={{ flex: 1 }} disabled={saving} onClick={() => handleSave("published")}>
              {saving ? "Saving..." : "Publish Challenge"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Submissions Modal */}
      <Modal open={Boolean(subTarget)} title={`Submissions — ${subTarget?.title || ""}`} onClose={() => setSubTarget(null)}>
        {subTarget && (
          <div className="compact-list">
            {(subTarget.submissions || []).length ? subTarget.submissions.map((s) => {
              const draft = reviewDrafts[s.studentId] || { marks: s.marks ?? s.autoMarks ?? "", feedback: s.feedback || "" };
              return (
                <div key={s.studentId} className="compact-item" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <div>
                      <strong>{s.studentName} ({s.studentId})</strong>
                      <div>{s.passedCount}/{s.totalCases} test cases passed · Auto Score: {s.autoMarks}/{subTarget.maxMarks}</div>
                    </div>
                    <span className={`badge ${["Accepted", "Correct Code"].includes(s.resultStatus) ? "badge-success" : ["Wrong Code", "Wrong Answer"].includes(s.resultStatus) ? "badge-danger" : "badge-warn"}`}>{s.resultStatus}</span>
                  </div>
                  <pre style={{ background: "#1b261d", color: "#f6f8f4", padding: 10, borderRadius: 8, fontSize: 12, overflowX: "auto", maxHeight: 160 }}>
                    {s.language === "web" ? `${s.htmlCode}\n/* CSS */\n${s.cssCode}` : s.code}
                  </pre>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <input
                      type="number"
                      min={0}
                      max={subTarget.maxMarks}
                      value={draft.marks}
                      onChange={(e) => setReviewDrafts((p) => ({ ...p, [s.studentId]: { ...draft, marks: e.target.value } }))}
                      placeholder="Marks"
                      style={{ width: 90 }}
                    />
                    <input
                      value={draft.feedback}
                      onChange={(e) => setReviewDrafts((p) => ({ ...p, [s.studentId]: { ...draft, feedback: e.target.value } }))}
                      placeholder="Feedback"
                      style={{ flex: 1, minWidth: 160 }}
                    />
                    <button
                      type="button"
                      className="btn-soft"
                      style={{ background: "#dcfce7", color: "#166534", borderColor: "#86efac" }}
                      disabled={savingReviewId === s.studentId}
                      onClick={() => handleReviewSubmission(s.studentId, "Correct Code")}
                    >
                      <CheckCircle2 size={14} /> Correct Code
                    </button>
                    <button
                      type="button"
                      className="btn-soft"
                      style={{ background: "#fee2e2", color: "#991b1b", borderColor: "#fca5a5" }}
                      disabled={savingReviewId === s.studentId}
                      onClick={() => handleReviewSubmission(s.studentId, "Wrong Code")}
                    >
                      <XCircle size={14} /> Wrong Code
                    </button>
                    <button type="button" className="btn-primary" disabled={savingReviewId === s.studentId} onClick={() => handleReviewSubmission(s.studentId)}>
                      <CheckCircle2 size={14} /> {savingReviewId === s.studentId ? "Saving..." : "Save Review"}
                    </button>
                  </div>
                </div>
              );
            }) : <p>No student submissions yet.</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}
