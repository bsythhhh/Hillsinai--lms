import { useEffect, useMemo, useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { BookText } from "lucide-react";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";
import SubjectCardGrid from "../../components/SubjectCardGrid";
import { matchesCatalogSubject } from "../../utils/subjectsCatalog";
import { ALL_YEARS, getTeacherSubjects, getTeacherYears } from "../../utils/teacherScope";

function getLocalToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function TeachingLogsPanel({ showToast }) {
  const { user } = useAuth();
  const isSupervisor = user?.role === "admin" || user?.role === "coordinator";
  const isTeacher = user?.role === "teacher";
  const teacherSubjects = getTeacherSubjects(user);
  const teacherYears = getTeacherYears(user);
  const today = getLocalToday();

  const [logs, setLogs] = useState([]);
  const [staff, setStaff] = useState([]);
  const [dateFilter, setDateFilter] = useState("");
  const [alertDate, setAlertDate] = useState(today);
  const [yearFilter, setYearFilter] = useState("all");
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sendingAlertId, setSendingAlertId] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    date: today,
    year: teacherYears[0] || "1st Year",
    slot: "09:00–11:00",
    subject: teacherSubjects[0] || "",
    topic: "",
    details: ""
  });

  const load = async () => {
    setLoading(true);
    try {
      const [logRes, stfRes] = await Promise.all([
        api.getTeachingLogs({ date: dateFilter || undefined }),
        isSupervisor ? api.getStaff() : Promise.resolve({ data: [] })
      ]);
      setLogs(logRes.data || []);
      if (isSupervisor) setStaff(stfRes.data || []);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [dateFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.createTeachingLog(form);
      showToast("Daily teaching report submitted to Coordinator & Admin");
      setModalOpen(false);
      setForm({
        date: today,
        year: teacherYears[0] || "1st Year",
        slot: "09:00–11:00",
        subject: teacherSubjects[0] || "",
        topic: "",
        details: ""
      });
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleReview = async (id) => {
    try {
      await api.reviewTeachingLog(id);
      showToast("Marked as Reviewed");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteTeachingLog(id);
      showToast("Teaching log removed");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const missingTeachers = useMemo(() => {
    if (!isSupervisor) return [];
    const targetDate = dateFilter || alertDate;
    return staff.filter((t) => {
      const tSubjects = Array.isArray(t.subjects) ? t.subjects : [];
      if (selectedSubject && !tSubjects.some((s) => matchesCatalogSubject(s, selectedSubject.name))) {
        return false;
      }
      if (yearFilter !== "all" && Array.isArray(t.years) && t.years.length && !t.years.includes(yearFilter)) {
        return false;
      }
      const submitted = logs.some(
        (l) =>
          l.teacherId === t.campusId &&
          l.date === targetDate &&
          (!selectedSubject || matchesCatalogSubject(l.subject, selectedSubject.name))
      );
      return !submitted;
    });
  }, [isSupervisor, staff, logs, dateFilter, alertDate, selectedSubject, yearFilter]);

  const sendAlertToTeacher = async (teacher) => {
    setSendingAlertId(teacher.campusId);
    try {
      await api.sendTeacherAlert({
        teacherId: teacher.campusId,
        teacherName: teacher.name,
        subject: selectedSubject?.name || teacher.subjects?.[0] || "",
        year: yearFilter !== "all" ? yearFilter : "all",
        alertType: "daily-log"
      });
      showToast(`Alert notification sent to ${teacher.name}`);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSendingAlertId("");
    }
  };

  const sendAlertToAllMissing = async () => {
    if (!missingTeachers.length) return;
    setSendingAlertId("ALL");
    try {
      await api.sendTeacherAlert({
        alerts: missingTeachers.map((t) => ({
          teacherId: t.campusId,
          teacherName: t.name,
          subject: selectedSubject?.name || t.subjects?.[0] || "",
          year: yearFilter !== "all" ? yearFilter : "all",
          alertType: "daily-log"
        }))
      });
      showToast(`Alert sent to ${missingTeachers.length} teacher(s)`);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSendingAlertId("");
    }
  };

  const filteredLogs = useMemo(() => {
    return logs.filter((l) => {
      if (selectedSubject && !matchesCatalogSubject(l.subject, selectedSubject.name)) return false;
      if (yearFilter !== "all" && (l.year || "1st Year") !== yearFilter) return false;
      return true;
    });
  }, [logs, selectedSubject, yearFilter]);

  return (
    <div className="card-box">
      <div className="card-box-head">
        <div>
          <h3>
            {selectedSubject
              ? `Daily Teaching Log — ${selectedSubject.name}`
              : isSupervisor
              ? "Daily Teaching Log (Select Subject)"
              : "Daily Teaching Log"}
          </h3>
          <p>
            {isSupervisor
              ? "Click a subject to view teacher daily logs or send reminder alerts for missing submissions"
              : "Submit your daily lesson topics to Coordinator & Admin"}
          </p>
        </div>
        <div className="search-filters">
          {selectedSubject && (
            <button type="button" className="btn-soft" onClick={() => setSelectedSubject(null)}>
              <i className="fa-solid fa-arrow-left" /> All Subjects
            </button>
          )}
          {isSupervisor && (
            <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
              <option value="all">All Years</option>
              {ALL_YEARS.map((yr) => (
                <option key={yr} value={yr}>{yr}</option>
              ))}
            </select>
          )}
          <input
            type="date"
            className="date-input"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              if (e.target.value) setAlertDate(e.target.value);
            }}
          />
          {dateFilter && <button type="button" className="btn-soft" onClick={() => setDateFilter("")}>All Dates</button>}
          {isTeacher && (
            <button type="button" className="btn-primary" onClick={() => setModalOpen(true)}>
              + Submit Daily Log
            </button>
          )}
        </div>
      </div>

      {isSupervisor && !loading && (
        <div
          style={{
            marginBottom: 16,
            padding: "12px 14px",
            borderRadius: 10,
            border: missingTeachers.length ? "1px solid #fecaca" : "1px solid #bbf7d0",
            background: missingTeachers.length ? "#fef2f2" : "#f0fdf4"
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: missingTeachers.length ? "#991b1b" : "#166534" }}>
              {missingTeachers.length
                ? `${missingTeachers.length} teacher(s) have not submitted Daily Log for ${dateFilter || alertDate}${selectedSubject ? ` (${selectedSubject.name})` : ""}`
                : `All assigned teachers have submitted Daily Log for ${dateFilter || alertDate}${selectedSubject ? ` (${selectedSubject.name})` : ""}`}
            </div>
            {missingTeachers.length > 0 && (
              <button
                type="button"
                className="btn-primary"
                disabled={sendingAlertId === "ALL"}
                onClick={sendAlertToAllMissing}
              >
                <i className="fa-solid fa-bell" /> {sendingAlertId === "ALL" ? "Sending..." : "Alert All Missing"}
              </button>
            )}
          </div>
          {missingTeachers.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
              {missingTeachers.map((t) => (
                <div
                  key={t.campusId}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "6px 10px",
                    background: "#fff",
                    border: "1px solid #fca5a5",
                    borderRadius: 8,
                    fontSize: 13
                  }}
                >
                  <span><strong>{t.name}</strong> ({t.campusId})</span>
                  <button
                    type="button"
                    className="btn-soft"
                    style={{ padding: "4px 10px", fontSize: 12 }}
                    disabled={sendingAlertId === t.campusId}
                    onClick={() => sendAlertToTeacher(t)}
                  >
                    <i className="fa-solid fa-bell" /> {sendingAlertId === t.campusId ? "..." : "Send Alert"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {loading ? (
        <p>Loading teaching logs...</p>
      ) : isSupervisor && !selectedSubject ? (
        <SubjectCardGrid
          onSelect={(sub) => setSelectedSubject(sub)}
          subtitleSuffix={yearFilter === "all" ? "All Years - BCA" : `${yearFilter} - BCA`}
          getBadgeText={(sub) => {
            const subLogs = logs.filter(
              (l) =>
                matchesCatalogSubject(l.subject, sub.name) &&
                (yearFilter === "all" || (l.year || "1st Year") === yearFilter)
            );
            return `${subLogs.length} log${subLogs.length === 1 ? "" : "s"}`;
          }}
          getBadgeTone={(sub) => {
            const subLogs = logs.filter(
              (l) =>
                matchesCatalogSubject(l.subject, sub.name) &&
                (yearFilter === "all" || (l.year || "1st Year") === yearFilter)
            );
            return subLogs.length ? "success" : "warn";
          }}
        />
      ) : (
        <div className="cards-grid">
          {filteredLogs.length ? (
            filteredLogs.map((log) => (
              <article key={log._id} className="item-card">
                <div className="item-card-top">
                  <span className="badge badge-sage">{log.year || "1st Year"} · {log.subject}</span>
                  <span className={`badge ${log.status?.startsWith("Reviewed") ? "badge-success" : "badge-warn"}`}>
                    {log.status}
                  </span>
                </div>
                <h3>{log.topic}</h3>
                <p>{log.details}</p>
                <div className="item-card-meta">
                  <span>{log.teacherName}</span>
                  <span>{log.date} · {log.slot}</span>
                </div>
                <div className="event-actions">
                  {isSupervisor && !log.status?.startsWith("Reviewed") && (
                    <button type="button" className="btn-soft" onClick={() => handleReview(log._id)}>
                      Mark Reviewed
                    </button>
                  )}
                  <button type="button" className="icon-btn del" onClick={() => handleDelete(log._id)}>
                    <i className="fa-solid fa-trash" />
                  </button>
                </div>
              </article>
            ))
          ) : (
            <EmptyState icon={BookText} title="No daily teaching logs found" description="Submitted faculty teaching logs will appear here." />
          )}
        </div>
      )}

      <Modal open={modalOpen} title="Submit Daily Teaching Log" onClose={() => setModalOpen(false)}>
        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="modal-form-row">
            <div>
              <label>Date</label>
              <input type="date" value={form.date} onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))} required />
            </div>
            <div>
              <label>Year</label>
              <select value={form.year} onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}>
                {teacherYears.map((yr) => (
                  <option key={yr} value={yr}>{yr}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="modal-form-row">
            <div>
              <label>Slot</label>
              <select value={form.slot} onChange={(e) => setForm((p) => ({ ...p, slot: e.target.value }))}>
                <option>09:00–11:00</option>
                <option>11:15–12:45</option>
                <option>01:45–03:45</option>
                <option>04:00–05:30</option>
              </select>
            </div>
            <div>
              <label>Subject</label>
              <select value={form.subject} onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}>
                {teacherSubjects.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label>Topic Taught</label>
            <input value={form.topic} onChange={(e) => setForm((p) => ({ ...p, topic: e.target.value }))} required />
          </div>
          <div>
            <label>Lesson Details</label>
            <textarea rows={3} value={form.details} onChange={(e) => setForm((p) => ({ ...p, details: e.target.value }))} required />
          </div>
          <button type="submit" className="btn-primary btn-full">Submit to Coordinator &amp; Admin</button>
        </form>
      </Modal>
    </div>
  );
}
