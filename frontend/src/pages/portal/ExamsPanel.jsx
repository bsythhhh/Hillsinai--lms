import { useEffect, useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import DataTable from "../../components/DataTable";
import Modal from "../../components/Modal";
import StudentSubjectPicker from "../../components/StudentSubjectPicker";
import { getTeacherSubjects, getTeacherYears } from "../../utils/teacherScope";

export default function ExamsPanel({ showToast, subjectFilter }) {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const canManage = ["teacher"].includes(user?.role);
  const teacherSubjects = getTeacherSubjects(user);
  const teacherYears = getTeacherYears(user);

  const [exams, setExams] = useState([]);
  const [yearFilter, setYearFilter] = useState("all");
  const [pickedSubject, setPickedSubject] = useState("");
  const activeSubject = subjectFilter || pickedSubject;
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [students, setStudents] = useState([]);
  const [form, setForm] = useState({ studentId: "", subject: teacherSubjects[0] || "", internal: 26, semester: 60, published: true });

  const load = async () => {
    setLoading(true);
    try {
      const [exRes, stRes] = await Promise.all([
        api.getExams({ year: yearFilter }),
        canManage ? api.getStudents() : Promise.resolve({ data: [] })
      ]);
      setExams(exRes.data || []);
      const filteredStudents = (stRes.data || []).filter((s) => teacherYears.includes(s.year));
      setStudents(filteredStudents);
      if (filteredStudents.length && !form.studentId) {
        setForm((p) => ({ ...p, studentId: filteredStudents[0].studentId }));
      }
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [yearFilter]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.updateExam(editing._id, {
          internal: Number(form.internal),
          semester: Number(form.semester),
          published: form.published
        });
        showToast("Updated exam marks");
      } else {
        const st = students.find((s) => s.studentId === form.studentId);
        await api.createExam({
          studentId: form.studentId,
          studentName: st?.name || form.studentId,
          dept: st?.dept || "Work Integrated BCA",
          year: st?.year || "1st Year",
          subject: form.subject,
          internal: Number(form.internal),
          semester: Number(form.semester),
          published: form.published
        });
        showToast("Published exam result");
      }
      setModalOpen(false);
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const togglePublish = async (ex) => {
    try {
      await api.updateExam(ex._id, { published: !ex.published });
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteExam(id);
      showToast("Exam result removed");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const columns = [
    { key: "student", label: "Student", render: (r) => <><strong>{r.studentName}</strong><br /><small>{r.studentId}</small></> },
    { key: "year", label: "Year", render: (r) => <span className="badge badge-sage">{r.year}</span> },
    { key: "subject", label: "Subject" },
    { key: "internal", label: "Internal (30)" },
    { key: "semester", label: "Sem (70)" },
    { key: "total", label: "Total (100)", render: (r) => <strong>{r.total ?? r.internal + r.semester}</strong> },
    { key: "grade", label: "Grade", render: (r) => <span className="badge badge-success">{r.grade}</span> },
    {
      key: "published",
      label: "Status",
      render: (r) => canManage ? (
        <button type="button" className={`badge ${r.published ? "badge-success" : "badge-warn"}`} style={{ border: "none", cursor: "pointer" }} onClick={() => togglePublish(r)}>
          {r.published ? "Published" : "Draft"}
        </button>
      ) : <span className="badge badge-success">Published</span>
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => canManage ? (
        <div className="action-btns">
          <button type="button" className="icon-btn" onClick={() => { setEditing(r); setForm({ studentId: r.studentId, subject: r.subject, internal: r.internal, semester: r.semester, published: r.published }); setModalOpen(true); }}><i className="fa-solid fa-pen" /></button>
          <button type="button" className="icon-btn del" onClick={() => handleDelete(r._id)}><i className="fa-solid fa-trash" /></button>
        </div>
      ) : "—"
    }
  ];

  if (isStudent && !activeSubject) {
    return (
      <StudentSubjectPicker
        title="Exam Results — Select Subject"
        subtitle="Click a subject to view your published internal and semester marks"
        items={exams}
        singularLabel="Result"
        pluralLabel="Results"
        onSelectSubject={setPickedSubject}
      />
    );
  }

  return (
    <div className="card-box">
      <div className="card-box-head">
        <div><h3>Examinations &amp; Results</h3><p>Internal (0–30) &amp; Semester (0–70) with auto-computed grade</p></div>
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
          {canManage && (
            <button type="button" className="btn-primary" onClick={() => { setEditing(null); setModalOpen(true); }}>+ Enter Marks</button>
          )}
        </div>
      </div>

      {loading ? <p>Loading exam results...</p> : <DataTable columns={columns} rows={exams.filter((ex) => !activeSubject || ex.subject === activeSubject)} />}

      <Modal open={modalOpen} title={editing ? `Edit Marks — ${editing.studentName}` : "Give Internal & Semester Marks"} onClose={() => setModalOpen(false)}>
        <form className="modal-form" onSubmit={handleSave}>
          {!editing && (
            <>
              <div>
                <label>Student</label>
                <select value={form.studentId} onChange={(e) => setForm((p) => ({ ...p, studentId: e.target.value }))} required>
                  {students.map((s) => <option key={s.studentId} value={s.studentId}>{s.name} ({s.year})</option>)}
                </select>
              </div>
              <div>
                <label>Subject</label>
                <select value={form.subject} onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}>{teacherSubjects.map((s) => <option key={s}>{s}</option>)}</select>
              </div>
            </>
          )}
          <div className="modal-form-row">
            <div><label>Internal Marks (0–30)</label><input type="number" min={0} max={30} value={form.internal} onChange={(e) => setForm((p) => ({ ...p, internal: e.target.value }))} required /></div>
            <div><label>Semester Marks (0–70)</label><input type="number" min={0} max={70} value={form.semester} onChange={(e) => setForm((p) => ({ ...p, semester: e.target.value }))} required /></div>
          </div>
          <button type="submit" className="btn-primary btn-full">{editing ? "Save Marks" : "Save & Publish"}</button>
        </form>
      </Modal>
    </div>
  );
}
