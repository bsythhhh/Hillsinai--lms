import { useEffect, useState } from "react";
import { Bell, CheckCircle2, Download, Edit3, Eye, FileText, Globe, Plus, Trash2, Users } from "lucide-react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { getTeacherSubjects, getTeacherYears } from "../../utils/teacherScope";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";

const STATUS_BADGE = {
  Submitted: "badge-success",
  "Not Submitted": "badge-danger",
  "Late Submitted": "badge-warn",
  Reviewed: "badge-info",
  "Marks Published": "badge-info"
};

export default function TeacherModuleTestsPanel({ showToast }) {
  const { user } = useAuth();
  const teacherSubjects = getTeacherSubjects(user);
  const teacherYears = getTeacherYears(user);

  const [activeSubject, setActiveSubject] = useState(teacherSubjects[0] || "all");
  const [yearFilter, setYearFilter] = useState("all");
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [pdfFile, setPdfFile] = useState(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState("");
  const [form, setForm] = useState({
    title: "",
    subject: teacherSubjects[0] || "",
    year: teacherYears[0] || "1st Year",
    instructions: "",
    testDate: new Date().toISOString().slice(0, 10),
    deadline: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    totalMarks: "50",
    allowLateSubmission: true,
    allowResubmission: false
  });

  // Submissions Modal
  const [subModal, setSubModal] = useState(null); // { test, stats, rows }
  const [reviewDrafts, setReviewDrafts] = useState({});
  const [savingReviewId, setSavingReviewId] = useState("");

  // PDF Preview Modal
  const [pdfViewer, setPdfViewer] = useState({ open: false, title: "", url: "" });

  const loadTests = async () => {
    setLoading(true);
    try {
      const res = await api.getTeacherModuleTests({ subject: activeSubject, year: yearFilter });
      setTests(res.data || []);
    } catch (err) {
      showToast(err.message || "Failed to load module tests", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTests();
  }, [activeSubject, yearFilter]);

  const openCreate = () => {
    setEditingId(null);
    setPdfFile(null);
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl("");
    setForm({
      title: "",
      subject: activeSubject !== "all" ? activeSubject : teacherSubjects[0] || "",
      year: yearFilter !== "all" ? yearFilter : teacherYears[0] || "1st Year",
      instructions: "",
      testDate: new Date().toISOString().slice(0, 10),
      deadline: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
      totalMarks: 50,
      allowLateSubmission: true,
      allowResubmission: false
    });
    setFormOpen(true);
  };

  const openEdit = (t) => {
    setEditingId(t._id);
    setPdfFile(null);
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl("");
    setForm({
      title: t.title,
      subject: t.subject,
      year: t.year,
      instructions: t.instructions || "",
      testDate: t.testDate,
      deadline: t.deadline,
      totalMarks: String(t.totalMarks ?? 50),
      allowLateSubmission: Boolean(t.allowLateSubmission),
      allowResubmission: Boolean(t.allowResubmission)
    });
    setFormOpen(true);
  };

  const handleSaveTest = async (publishStatus) => {
    if (saving) return;
    if (!form.title.trim() || !form.subject || !form.year || !form.testDate || !form.deadline) {
      return showToast("Please fill in title, subject, class, test date, and deadline", "error");
    }
    if (!editingId && publishStatus === "published" && !pdfFile) {
      return showToast("Please upload the question paper PDF before publishing", "error");
    }

    setSaving(true);
    setUploadPct(0);
    try {
      const fd = new FormData();
      fd.append("title", form.title.trim());
      fd.append("subject", form.subject);
      fd.append("year", form.year);
      fd.append("instructions", form.instructions);
      fd.append("testDate", form.testDate);
      fd.append("deadline", form.deadline);
      fd.append("totalMarks", String(form.totalMarks || 50));
      fd.append("allowLateSubmission", String(form.allowLateSubmission));
      fd.append("allowResubmission", String(form.allowResubmission));
      fd.append("status", publishStatus);
      if (pdfFile) fd.append("questionPaper", pdfFile);

      const onProg = (evt) => {
        if (evt.total) setUploadPct(Math.round((evt.loaded * 100) / evt.total));
      };

      if (editingId) {
        await api.updateModuleTest(editingId, fd, onProg);
        showToast(publishStatus === "published" ? "Module test updated & published!" : "Draft saved");
      } else {
        await api.createModuleTest(fd, onProg);
        showToast(publishStatus === "published" ? "Module test published to students!" : "Module test saved as draft");
      }
      setFormOpen(false);
      loadTests();
    } catch (err) {
      showToast(err.message || "Failed to save module test", "error");
    } finally {
      setSaving(false);
      setUploadPct(0);
    }
  };

  const handleTogglePublish = async (t) => {
    const next = t.status === "published" ? "draft" : "published";
    try {
      await api.togglePublishModuleTest(t._id, next);
      showToast(next === "published" ? "Module test published!" : "Moved to Drafts");
      loadTests();
    } catch (err) {
      showToast(err.message || "Failed to update status", "error");
    }
  };

  const handleDelete = async (t) => {
    if (!window.confirm(`Delete "${t.title}" and all its PDFs?`)) return;
    try {
      await api.deleteModuleTest(t._id);
      showToast("Module test deleted");
      loadTests();
    } catch (err) {
      showToast(err.message || "Failed to delete", "error");
    }
  };

  const openSubmissions = async (t) => {
    try {
      const res = await api.getModuleTestSubmissions(t._id);
      setSubModal(res.data);
    } catch (err) {
      showToast(err.message || "Failed to load submissions", "error");
    }
  };

  const handleReviewStudent = async (studentId, publishMarks = false) => {
    if (!subModal?.test?._id || savingReviewId) return;
    const draft = reviewDrafts[studentId] || {};
    setSavingReviewId(studentId);
    try {
      await api.reviewModuleTestSubmission(subModal.test._id, studentId, {
        marks: draft.marks,
        feedback: draft.feedback || "",
        publishMarks
      });
      showToast(publishMarks ? "Marks published!" : "Submission marked as Reviewed");
      const res = await api.getModuleTestSubmissions(subModal.test._id);
      setSubModal(res.data);
      loadTests();
    } catch (err) {
      showToast(err.message || "Failed to save review", "error");
    } finally {
      setSavingReviewId("");
    }
  };

  const handleViewQuestionPaper = async (t, download = false) => {
    try {
      const rawBlob = await api.getModuleTestQuestionPaperBlob(t._id, download);
      const pdfBlob = rawBlob.type === "application/pdf" ? rawBlob : new Blob([rawBlob], { type: "application/pdf" });
      const url = URL.createObjectURL(pdfBlob);
      if (download) {
        const a = document.createElement("a");
        a.href = url;
        a.download = t.questionPaperName || `${t.title}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      } else {
        setPdfViewer({ open: true, title: `${t.title} — Question Paper`, url, fileName: t.questionPaperName || `${t.title}.pdf` });
      }
    } catch (err) {
      showToast(err.message || "Could not open question paper PDF", "error");
    }
  };

  const handleViewStudentPdf = async (testId, row, download = false) => {
    try {
      const rawBlob = await api.getModuleTestSubmissionBlob(testId, row.studentId, download);
      const pdfBlob = rawBlob.type === "application/pdf" ? rawBlob : new Blob([rawBlob], { type: "application/pdf" });
      const url = URL.createObjectURL(pdfBlob);
      if (download) {
        const a = document.createElement("a");
        a.href = url;
        a.download = row.answerPdfName || `${row.studentId}-answer.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      } else {
        setPdfViewer({ open: true, title: `${row.studentName} (${row.studentId}) — Answer PDF`, url, fileName: row.answerPdfName || `${row.studentId}-answer.pdf` });
      }
    } catch (err) {
      showToast(err.message || "Could not open student answer PDF", "error");
    }
  };

  const handleSendReminders = async (t) => {
    try {
      const res = await api.sendModuleTestReminders(t._id);
      showToast(res.message || "Deadline reminders sent");
    } catch (err) {
      showToast(err.message || "Failed to send reminders", "error");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box-head" style={{ marginBottom: 0 }}>
        <div>
          <h2 style={{ fontSize: 20, color: "#1b261d" }}>Module Test Management</h2>
          <p style={{ fontSize: 13, color: "#5b705d" }}>Theoretical PDF examinations · Subject-wise question papers &amp; answer-sheet tracking</p>
        </div>
        <div className="search-filters">
          <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} aria-label="Filter class">
            <option value="all">All Assigned Years</option>
            {teacherYears.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <button type="button" className="btn-primary" onClick={openCreate} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Plus size={15} /> Create Module Test
          </button>
        </div>
      </div>

      {/* Subject-wise separate tabs */}
      <div className="subject-tabs-row" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {teacherSubjects.map((subj) => (
          <button
            key={subj}
            type="button"
            className={activeSubject === subj ? "btn-primary" : "btn-soft"}
            onClick={() => setActiveSubject(subj)}
          >
            {subj}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card-box"><p>Loading module tests...</p></div>
      ) : tests.length ? (
        <div className="cards-grid">
          {tests.map((t) => (
            <article key={t._id} className="item-card">
              <div className="item-card-top">
                <span className="badge badge-sage">{t.subject} · {t.year}</span>
                <span className={`badge ${t.status === "published" ? "badge-success" : "badge-warn"}`}>
                  {t.status === "published" ? "Published" : "Draft"}
                </span>
              </div>
              <h3>{t.title}</h3>
              <p>{t.instructions || "Theoretical PDF examination"}</p>
              <div className="att-mini-stats" style={{ margin: "6px 0" }}>
                <span className="att-mini-pill">Test: {t.testDate}</span>
                <span className="att-mini-pill">Deadline: {t.deadline}</span>
                <span className="att-mini-pill">Marks: {t.totalMarks}</span>
              </div>
              <div className="att-mini-stats" style={{ marginBottom: 8 }}>
                <span className="badge badge-success">Submitted: {t.stats?.submittedCount ?? 0}/{t.stats?.totalAssigned ?? 0} ({t.stats?.submissionPct ?? 0}%)</span>
                <span className="badge badge-danger">Not Submitted: {t.stats?.notSubmittedCount ?? 0}</span>
              </div>
              <div className="event-actions" style={{ flexWrap: "wrap", gap: 6 }}>
                {t.questionPaperUrl && (
                  <button type="button" className="btn-soft" onClick={() => handleViewQuestionPaper(t, false)}>
                    <Eye size={14} /> Question PDF
                  </button>
                )}
                <button type="button" className="btn-soft" onClick={() => openSubmissions(t)}>
                  <Users size={14} /> Submissions ({t.stats?.submittedCount ?? 0})
                </button>
                <button type="button" className="btn-soft" onClick={() => openEdit(t)}>
                  <Edit3 size={14} /> Edit
                </button>
                <button type="button" className="btn-primary" onClick={() => handleTogglePublish(t)}>
                  <Globe size={14} /> {t.status === "published" ? "Unpublish" : "Publish"}
                </button>
                {t.status === "published" && (t.stats?.notSubmittedCount ?? 0) > 0 && (
                  <button type="button" className="btn-soft" onClick={() => handleSendReminders(t)} title="Send reminder to students who have not submitted">
                    <Bell size={14} /> Remind
                  </button>
                )}
                <button type="button" className="icon-btn del" onClick={() => handleDelete(t)} aria-label="Delete module test">
                  <Trash2 size={14} />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="card-box">
          <EmptyState
            icon={FileText}
            title={`No module tests for ${activeSubject}`}
            description="Create a theoretical module test, upload the question paper PDF, and publish it to your assigned class."
            action={
              <button type="button" className="btn-primary" onClick={openCreate}>
                <Plus size={15} /> Create Module Test
              </button>
            }
          />
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal open={formOpen} title={editingId ? "Edit Module Test" : "Create Module Test"} onClose={() => setFormOpen(false)}>
        <div className="modal-form">
          <div>
            <label>Module Test Title</label>
            <input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} placeholder="e.g. Module Test 1 — Unit I & II" />
          </div>
          <div className="modal-form-row">
            <div>
              <label>Subject</label>
              <select value={form.subject} onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}>
                {teacherSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label>Class / Year</label>
              <select value={form.year} onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}>
                {teacherYears.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>
          <div className="modal-form-row">
            <div>
              <label>Test Date</label>
              <input type="date" value={form.testDate} onChange={(e) => setForm((p) => ({ ...p, testDate: e.target.value }))} />
            </div>
            <div>
              <label>Submission Deadline</label>
              <input type="date" value={form.deadline} onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))} />
            </div>
          </div>
          <div className="modal-form-row">
            <div>
              <label>Total Marks</label>
              <input
                type="number"
                min={1}
                max={1000}
                value={form.totalMarks}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/^0+(?=\d)/, "");
                  setForm((p) => ({ ...p, totalMarks: cleaned }));
                }}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, justifyContent: "center" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
                <input type="checkbox" checked={form.allowLateSubmission} onChange={(e) => setForm((p) => ({ ...p, allowLateSubmission: e.target.checked }))} style={{ width: "auto" }} />
                Allow Late Submissions
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
                <input type="checkbox" checked={form.allowResubmission} onChange={(e) => setForm((p) => ({ ...p, allowResubmission: e.target.checked }))} style={{ width: "auto" }} />
                Allow Student Resubmission
              </label>
            </div>
          </div>
          <div>
            <label>Test Instructions</label>
            <textarea rows={2} value={form.instructions} onChange={(e) => setForm((p) => ({ ...p, instructions: e.target.value }))} placeholder="Write exam instructions, word limits, or upload rules..." />
          </div>
          <div>
            <label>Question Paper PDF {editingId ? "(upload new PDF to replace)" : "(Required to publish)"}</label>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                setPdfFile(f);
                if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
                setLocalPreviewUrl(f ? URL.createObjectURL(f) : "");
              }}
            />
            {pdfFile && (
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
                <span className="badge badge-sage">{pdfFile.name}</span>
                {localPreviewUrl && (
                  <button type="button" className="btn-soft" onClick={() => setPdfViewer({ open: true, title: `Preview — ${pdfFile.name}`, url: localPreviewUrl })}>
                    <Eye size={13} /> Preview Selected PDF
                  </button>
                )}
              </div>
            )}
          </div>
          {saving && uploadPct > 0 && (
            <div className="bar-track"><div className="bar-fill" style={{ width: `${uploadPct}%` }} /></div>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn-soft" style={{ flex: 1 }} disabled={saving} onClick={() => handleSaveTest("draft")}>
              Save as Draft
            </button>
            <button type="button" className="btn-primary" style={{ flex: 1 }} disabled={saving} onClick={() => handleSaveTest("published")}>
              {saving ? "Uploading..." : "Publish Module Test"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Submissions & Review Modal */}
      <Modal open={Boolean(subModal)} title={`Submissions — ${subModal?.test?.title || ""}`} onClose={() => setSubModal(null)}>
        {subModal && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="att-mini-stats">
              <span className="att-mini-pill">Assigned: {subModal.stats.totalAssigned}</span>
              <span className="badge badge-success">Submitted: {subModal.stats.submittedCount} ({subModal.stats.submissionPct}%)</span>
              <span className="badge badge-danger">Not Submitted: {subModal.stats.notSubmittedCount}</span>
              {subModal.stats.lateCount > 0 && <span className="badge badge-warn">Late: {subModal.stats.lateCount}</span>}
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Student</th><th>ID</th><th>Status</th><th>Answer PDF</th><th>Marks &amp; Review</th></tr>
                </thead>
                <tbody>
                  {subModal.rows.map((r) => {
                    const draft = reviewDrafts[r.studentId] || { marks: r.marks ?? "", feedback: r.feedback || "" };
                    return (
                      <tr key={r.studentId}>
                        <td><strong>{r.studentName}</strong></td>
                        <td>{r.studentId}</td>
                        <td><span className={`badge ${STATUS_BADGE[r.status] || "badge-warn"}`}>{r.status}</span></td>
                        <td>
                          {r.hasPdf ? (
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <button type="button" className="btn-soft" onClick={() => handleViewStudentPdf(subModal.test._id, r, false)}>
                                <Eye size={13} /> View
                              </button>
                              <button type="button" className="btn-soft" onClick={() => handleViewStudentPdf(subModal.test._id, r, true)}>
                                <Download size={13} />
                              </button>
                            </div>
                          ) : (
                            <span style={{ color: "#991b1b", fontSize: 12 }}>Not Available</span>
                          )}
                        </td>
                        <td>
                          {r.hasPdf ? (
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                              <input
                                type="number"
                                min={0}
                                max={subModal.test.totalMarks}
                                placeholder={`/${subModal.test.totalMarks}`}
                                value={draft.marks}
                                onChange={(e) => setReviewDrafts((p) => ({ ...p, [r.studentId]: { ...draft, marks: e.target.value } }))}
                                style={{ width: 68, padding: "5px 6px" }}
                              />
                              <input
                                placeholder="Feedback"
                                value={draft.feedback}
                                onChange={(e) => setReviewDrafts((p) => ({ ...p, [r.studentId]: { ...draft, feedback: e.target.value } }))}
                                style={{ width: 120, padding: "5px 6px" }}
                              />
                              <button
                                type="button"
                                className="btn-soft"
                                disabled={savingReviewId === r.studentId}
                                onClick={() => handleReviewStudent(r.studentId, false)}
                              >
                                <CheckCircle2 size={13} /> Review
                              </button>
                              <button
                                type="button"
                                className="btn-primary"
                                disabled={savingReviewId === r.studentId}
                                onClick={() => handleReviewStudent(r.studentId, true)}
                              >
                                Release Marks
                              </button>
                            </div>
                          ) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>

      {/* Protected In-App PDF Viewer Modal */}
      <Modal
        open={pdfViewer.open}
        title={pdfViewer.title}
        onClose={() => {
          if (pdfViewer.url && pdfViewer.url !== localPreviewUrl) URL.revokeObjectURL(pdfViewer.url);
          setPdfViewer({ open: false, title: "", url: "" });
        }}
      >
        {pdfViewer.url && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
              <a href={pdfViewer.url} target="_blank" rel="noreferrer" className="btn-soft">
                <Eye size={14} /> Open in New Tab
              </a>
              <a href={pdfViewer.url} download={pdfViewer.fileName || "document.pdf"} className="btn-primary">
                <Download size={14} /> Download PDF
              </a>
            </div>
            <iframe
              src={pdfViewer.url}
              title={pdfViewer.title}
              style={{ width: "100%", height: "66vh", border: "1px solid rgba(52,69,53,0.16)", borderRadius: 12 }}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
