import { useEffect, useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import Modal from "../../components/Modal";
import { TIMETABLE_BY_YEAR } from "../../utils/timetable";
import { ALL_YEARS, canTeacherAccessSubject } from "../../utils/teacherScope";

export default function SubstitutionsPanel({ showToast, onNavigateTab }) {
  const { user } = useAuth();
  const isTeacher = user?.role === "teacher";
  const isCoordinator = user?.role === "coordinator";
  const [date, setDate] = useState("");
  const [items, setItems] = useState([]);
  const [staff, setStaff] = useState([]);
  const [editTarget, setEditTarget] = useState(null);
  const [nextSubId, setNextSubId] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [res, staffRes] = await Promise.all([
        api.getSubstitutions(date ? { date } : undefined),
        isCoordinator ? api.getStaff({ date: date || undefined }) : Promise.resolve({ data: [] })
      ]);
      let list = res.data || [];
      if (isTeacher) {
        list = list.filter((sb) => sb.substituteTeacherId === user?.campusId);
      }
      setItems(list);
      setStaff(staffRes.data || []);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [date]);

  const isTeacherBusyAtHour = (teacher, targetDate, slotId) => {
    const [yy, mm, dd] = targetDate.split("-").map(Number);
    const weekday = new Date(yy, mm - 1, dd).toLocaleDateString("en-US", { weekday: "long" });
    return ALL_YEARS.some((yr) => {
      if (!(teacher.years || []).includes(yr)) return false;
      const daySlots = TIMETABLE_BY_YEAR[yr]?.[weekday] || [];
      const slot = daySlots.find((sl) => sl.id === slotId);
      return slot && canTeacherAccessSubject(teacher, slot.subject);
    });
  };

  const getFreeTeachers = (sb) =>
    staff.filter(
      (t) =>
        t.campusId !== sb.absentTeacherId &&
        t.dateStatus === "Present" &&
        !isTeacherBusyAtHour(t, sb.date, sb.slotId)
    );

  const handleChangeTeacher = async (e) => {
    e.preventDefault();
    if (!editTarget || !nextSubId) return;
    const subTeacher = staff.find((t) => t.campusId === nextSubId);
    if (!subTeacher) return;
    try {
      await api.assignSubstitution({
        date: editTarget.date,
        year: editTarget.year,
        slotId: editTarget.slotId,
        time: editTarget.time,
        subject: editTarget.subject,
        absentTeacherId: editTarget.absentTeacherId,
        absentTeacherName: editTarget.absentTeacherName,
        substituteTeacherId: subTeacher.campusId,
        substituteTeacherName: subTeacher.name
      });
      showToast(`Changed substitute teacher to ${subTeacher.name}`);
      setEditTarget(null);
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteSubstitution(id);
      showToast("Substitute assignment deleted");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  return (
    <div className="card-box">
      <div className="card-box-head">
        <div>
          <h3>{isTeacher ? "My Substitute Periods" : "Substitute Periods"}</h3>
          <p>{isTeacher ? "Classes assigned to you when another teacher is absent" : "Manage substitute teacher assignments across years"}</p>
        </div>
        <div className="search-filters">
          <input type="date" className="date-input" value={date} onChange={(e) => setDate(e.target.value)} />
          {date && (
            <button type="button" className="btn-soft" onClick={() => setDate("")}>All Dates</button>
          )}
        </div>
      </div>

      {loading ? (
        <p>Loading substitute periods...</p>
      ) : items.length ? (
        <div className="cards-grid">
          {items.map((sb) => (
            <article key={sb._id} className="item-card">
              <div className="item-card-top">
                <span className="badge badge-sage">{sb.year} · {sb.subject}</span>
                <span className="badge badge-warn">{sb.date} · {sb.time}</span>
              </div>
              <h3>Substitute Period: {sb.subject}</h3>
              <p>
                Timing: <strong>{sb.time}</strong> ({sb.date})
              </p>
              <div className="item-card-meta">
                <span>Substitute: {sb.substituteTeacherName}</span>
                <span>Covering for: {sb.absentTeacherName}</span>
              </div>
              <div className="event-actions">
                {isTeacher && onNavigateTab && (
                  <button type="button" className="btn-primary" onClick={() => onNavigateTab("attendance")}>
                    <i className="fa-solid fa-clipboard-check" /> Mark Attendance
                  </button>
                )}
                {isCoordinator && (
                  <>
                    <button
                      type="button"
                      className="btn-soft"
                      onClick={() => {
                        const free = getFreeTeachers(sb);
                        setEditTarget(sb);
                        setNextSubId(free[0]?.campusId || "");
                      }}
                    >
                      <i className="fa-solid fa-pen" /> Change Teacher
                    </button>
                    <button type="button" className="icon-btn del" title="Delete" onClick={() => handleDelete(sb._id)}>
                      <i className="fa-solid fa-trash" />
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p>No substitute periods assigned.</p>
      )}

      <Modal open={Boolean(editTarget)} title={`Change Substitute — ${editTarget?.year || ""} (${editTarget?.time || ""})`} onClose={() => setEditTarget(null)}>
        {editTarget && (() => {
          const free = getFreeTeachers(editTarget);
          return (
            <form className="modal-form" onSubmit={handleChangeTeacher}>
              <div style={{ padding: 10, borderRadius: 10, background: "var(--cream)", fontSize: 13 }}>
                <strong>{editTarget.subject}</strong> · {editTarget.date} ({editTarget.time})<br />
                <span>Covering for: {editTarget.absentTeacherName}</span>
              </div>
              <div>
                <label>Select New Free Teacher</label>
                {free.length ? (
                  <select value={nextSubId} onChange={(e) => setNextSubId(e.target.value)} required>
                    {free.map((t) => (
                      <option key={t.campusId} value={t.campusId}>
                        {t.name} ({t.campusId} · {(t.subjects || []).join(", ")})
                      </option>
                    ))}
                  </select>
                ) : (
                  <p style={{ color: "#991b1b", fontSize: 13 }}>No free teachers available at this hour.</p>
                )}
              </div>
              <button type="submit" className="btn-primary btn-full" disabled={!free.length}>
                Update Substitute Teacher
              </button>
            </form>
          );
        })()}
      </Modal>
    </div>
  );
}
