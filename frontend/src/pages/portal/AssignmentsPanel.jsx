import { useEffect, useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import Modal from "../../components/Modal";
import StudentSubjectPicker from "../../components/StudentSubjectPicker";
import { getTeacherSubjects, getTeacherYears } from "../../utils/teacherScope";

const TODAY = new Date().toISOString().slice(0, 10);

export default function AssignmentsPanel({ showToast, subjectFilter }) {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const canManage = ["teacher"].includes(user?.role);
  const teacherSubjects = getTeacherSubjects(user);
  const teacherYears = getTeacherYears(user);

  const [items, setItems] = useState([]);
  const [yearFilter, setYearFilter] = useState("all");
  const [pickedSubject, setPickedSubject] = useState("");
  const activeSubject = subjectFilter || pickedSubject;
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [submitTarget, setSubmitTarget] = useState(null);
  const [viewTarget, setViewTarget] = useState(null);

  const [form, setForm] = useState({ title: "", year: teacherYears[0] || "1st Year", subject: teacherSubjects[0] || "", dueDate: TODAY, description: "" });
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [subForm, setSubForm] = useState({ file: "", fileLink: "", note: "" });

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getAssignments({ year: yearFilter });
      setItems(res.data || []);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [yearFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      let payload;
      if (attachmentFile) {
        payload = new FormData();
        payload.append("title", form.title);
        payload.append("year", form.year);
        payload.append("subject", form.subject);
        payload.append("dueDate", form.dueDate);
        payload.append("description", form.description);
        payload.append("teacher", user.name);
        payload.append("dept", "Work Integrated BCA");
        payload.append("attachment", attachmentFile);
      } else {
        payload = { ...form, teacher: user.name, dept: "Work Integrated BCA" };
      }
      await api.createAssignment(payload);
      showToast(`Assigned "${form.title}"`);
      setCreateOpen(false);
      setForm({ title: "", year: teacherYears[0] || "1st Year", subject: teacherSubjects[0] || "", dueDate: TODAY, description: "" });
      setAttachmentFile(null);
      load();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await api.submitAssignment(submitTarget._id, {
        studentId: user.studentId || user.campusId,
        studentName: user.name,
        file: subForm.file || "submission.pdf",
        fileLink: subForm.fileLink,
        note: subForm.note
      });
      showToast("Assignment submitted!");
      setSubmitTarget(null);
      setSubForm({ file: "", fileLink: "", note: "" });
      load();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteAssignment(id);
      showToast("Assignment removed");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  if (isStudent && !activeSubject) {
    return (
      <StudentSubjectPicker
        title="Assignments — Select Subject"
        subtitle="Click a subject to view and submit its assignments"
        items={items}
        singularLabel="Assignment"
        pluralLabel="Assignments"
        onSelectSubject={setPickedSubject}
      />
    );
  }

  return (
    <div className="card-box">
      <div className="card-box-head">
        <div><h3>Assignments &amp; Submissions</h3><p>BCA coursework &amp; student PDF submissions</p></div>
        <div className="search-filters">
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
          {canManage && <button type="button" className="btn-primary" onClick={() => setCreateOpen(true)}>+ Assign Task</button>}
        </div>
      </div>

      {loading ? <p>Loading assignments...</p> : (
        <div className="cards-grid">
          {items.filter((a) => !activeSubject || a.subject === activeSubject).map((a) => {
            const myId = user?.studentId || user?.campusId;
            const mySub = (a.submissions || []).find((s) => s.studentId === myId);
            return (
              <article key={a._id} className="item-card">
                <div className="item-card-top">
                  <span className="badge badge-sage">{a.year} · {a.dept}</span>
                  <span className="badge badge-warn">Due {a.dueDate}</span>
                </div>
                <h3>{a.title}</h3>
                <p>{a.description}</p>
                {a.attachmentUrl && (
                  <div style={{ margin: "10px 0" }}>
                    {a.attachmentType === "image" || /\.(png|jpe?g|webp|gif)$/i.test(a.attachmentUrl) ? (
                      <a href={a.attachmentUrl} target="_blank" rel="noreferrer" style={{ display: "block" }}>
                        <img
                          src={a.attachmentUrl}
                          alt={a.attachmentName || a.title}
                          style={{ width: "100%", maxHeight: "180px", objectFit: "cover", borderRadius: "10px", border: "1px solid rgba(52,69,53,0.14)" }}
                        />
                      </a>
                    ) : (
                      <a href={a.attachmentUrl} target="_blank" rel="noreferrer" className="btn-soft" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                        <i className="fa-solid fa-file-pdf" /> {a.attachmentName || "View Task PDF"}
                      </a>
                    )}
                  </div>
                )}
                <div className="item-card-meta"><span>Subject: {a.subject}</span><span>By {a.teacher}</span></div>
                <div className="event-actions">
                  {isStudent ? (
                    mySub ? <span className="badge badge-success">Submitted ({mySub.submittedAt})</span> : (
                      <button type="button" className="btn-primary" onClick={() => setSubmitTarget(a)}>Submit Assignment</button>
                    )
                  ) : (
                    <>
                      <button type="button" className="btn-soft" onClick={() => setViewTarget(a)}>{(a.submissions || []).length} Submission(s)</button>
                      {canManage && <button type="button" className="icon-btn del" onClick={() => handleDelete(a._id)}><i className="fa-solid fa-trash" /></button>}
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={createOpen} title="Assign New Task" onClose={() => setCreateOpen(false)}>
        <form className="modal-form" onSubmit={handleCreate}>
          <div><label>Title</label><input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} required /></div>
          <div className="modal-form-row">
            <div><label>Year</label><select value={form.year} onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}>{teacherYears.map((y) => <option key={y}>{y}</option>)}</select></div>
            <div><label>Subject</label><select value={form.subject} onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}>{teacherSubjects.map((s) => <option key={s}>{s}</option>)}</select></div>
          </div>
          <div><label>Due Date</label><input type="date" value={form.dueDate} onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))} required /></div>
          <div>
            <label>Upload PDF or Image (optional)</label>
            <input type="file" accept="application/pdf,image/*,.pdf,.png,.jpg,.jpeg,.webp" onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)} />
          </div>
          <div><label>Instructions</label><textarea rows={3} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} required /></div>
          <button type="submit" className="btn-primary btn-full">Assign to Students</button>
        </form>
      </Modal>

      <Modal open={Boolean(submitTarget)} title={`Submit: ${submitTarget?.title || ""}`} onClose={() => setSubmitTarget(null)}>
        <form className="modal-form" onSubmit={handleSubmit}>
          <div><label>PDF Filename</label><input type="file" accept="application/pdf,.pdf" onChange={(e) => setSubForm((p) => ({ ...p, file: e.target.files?.[0]?.name || "submission.pdf" }))} /></div>
          <div><label>Link (optional)</label><input value={subForm.fileLink} onChange={(e) => setSubForm((p) => ({ ...p, fileLink: e.target.value }))} placeholder="https://..." /></div>
          <div><label>Note</label><textarea rows={3} value={subForm.note} onChange={(e) => setSubForm((p) => ({ ...p, note: e.target.value }))} required /></div>
          <button type="submit" className="btn-primary btn-full">Submit Work</button>
        </form>
      </Modal>

      <Modal open={Boolean(viewTarget)} title={`Submissions — ${viewTarget?.title || ""}`} onClose={() => setViewTarget(null)}>
        <div className="compact-list">
          {(viewTarget?.submissions || []).length ? (
            viewTarget.submissions.map((s) => (
              <div key={s.studentId} className="compact-item">
                <div><strong>{s.studentName} ({s.studentId})</strong><span>{s.file} · {s.note}</span></div>
                <span className="badge badge-success">{s.submittedAt}</span>
              </div>
            ))
          ) : <p>No student submissions yet.</p>}
        </div>
      </Modal>
    </div>
  );
}
