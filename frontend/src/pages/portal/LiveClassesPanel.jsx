import { useEffect, useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { Video } from "lucide-react";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";
import StudentSubjectPicker from "../../components/StudentSubjectPicker";
import { getTeacherSubjects, getTeacherYears } from "../../utils/teacherScope";

const TODAY = new Date().toISOString().slice(0, 10);

export default function LiveClassesPanel({ showToast, subjectFilter }) {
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
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    year: teacherYears[0] || "1st Year",
    subject: teacherSubjects[0] || "",
    date: TODAY,
    time: "10:00 AM - 11:00 AM",
    meetLink: "",
    description: ""
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getLiveClasses({ year: yearFilter });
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
    try {
      await api.createLiveClass(form);
      showToast(`Scheduled live class "${form.title}"`);
      setModalOpen(false);
      setForm({
        title: "",
        year: teacherYears[0] || "1st Year",
        subject: teacherSubjects[0] || "",
        date: TODAY,
        time: "10:00 AM - 11:00 AM",
        meetLink: "",
        description: ""
      });
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteLiveClass(id);
      showToast("Live class removed");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  if (isStudent && !activeSubject) {
    return (
      <StudentSubjectPicker
        title="Live Classes — Select Subject"
        subtitle="Click a subject to view its scheduled Google Meet live classes"
        items={items}
        singularLabel="Live Class"
        pluralLabel="Live Classes"
        onSelectSubject={setPickedSubject}
      />
    );
  }

  return (
    <div className="card-box">
      <div className="card-box-head">
        <div>
          <h3>Live Classes (Google Meet)</h3>
          <p>Year-wise online classes scheduled by subject teachers</p>
        </div>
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
            <button type="button" className="btn-primary" onClick={() => setModalOpen(true)}>
              + Schedule Live Class
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <p>Loading live classes...</p>
      ) : (
        <div className="cards-grid">
          {items.filter((lc) => !activeSubject || lc.subject === activeSubject).length ? (
            items.filter((lc) => !activeSubject || lc.subject === activeSubject).map((lc) => (
              <article key={lc._id} className="item-card">
                <div className="item-card-top">
                  <span className="badge badge-sage">{lc.year} · {lc.subject}</span>
                  <span className="badge badge-warn">{lc.date} · {lc.time}</span>
                </div>
                <h3>{lc.title}</h3>
                {lc.description && <p>{lc.description}</p>}
                <div className="item-card-meta">
                  <span>Teacher: {lc.teacher}</span>
                  <span>Google Meet</span>
                </div>
                <div className="event-actions">
                  <a
                    href={lc.meetLink}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-primary"
                    style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6 }}
                  >
                    <i className="fa-solid fa-video" /> Join Google Meet
                  </a>
                  {canManage && (
                    <button type="button" className="icon-btn del" onClick={() => handleDelete(lc._id)}>
                      <i className="fa-solid fa-trash" />
                    </button>
                  )}
                </div>
              </article>
            ))
          ) : (
            <EmptyState icon={Video} title="No live classes scheduled yet" description="Scheduled Google Meet sessions will appear here." />
          )}
        </div>
      )}

      <Modal open={modalOpen} title="Schedule Live Class (Google Meet)" onClose={() => setModalOpen(false)}>
        <form className="modal-form" onSubmit={handleCreate}>
          <div>
            <label>Class Title</label>
            <input
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Unit 2 Doubt Clearing Session"
              required
            />
          </div>
          <div className="modal-form-row">
            <div>
              <label>Year</label>
              <select value={form.year} onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}>
                {teacherYears.map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
            </div>
            <div>
              <label>Subject</label>
              <select value={form.subject} onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}>
                {teacherSubjects.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="modal-form-row">
            <div>
              <label>Date</label>
              <input type="date" value={form.date} onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))} required />
            </div>
            <div>
              <label>Time</label>
              <input
                value={form.time}
                onChange={(e) => setForm((p) => ({ ...p, time: e.target.value }))}
                placeholder="10:00 AM - 11:00 AM"
                required
              />
            </div>
          </div>
          <div>
            <label>Google Meet Link</label>
            <input
              value={form.meetLink}
              onChange={(e) => setForm((p) => ({ ...p, meetLink: e.target.value }))}
              placeholder="https://meet.google.com/xxx-yyyy-zzz"
              required
            />
          </div>
          <div>
            <label>Notes (optional)</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Topics to be covered..."
            />
          </div>
          <button type="submit" className="btn-primary btn-full">Publish Live Class</button>
        </form>
      </Modal>
    </div>
  );
}
