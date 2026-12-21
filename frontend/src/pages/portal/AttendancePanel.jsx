import { useEffect, useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import KpiCard from "../../components/KpiCard";
import Modal from "../../components/Modal";
import AttendanceGraph from "../../components/AttendanceGraph";
import { canTeacherAccessSubject, getTeacherYears } from "../../utils/teacherScope";
import { TIMETABLE_BY_YEAR, getSlotsForDate } from "../../utils/timetable";
import { getCalendarDayInfo } from "../../utils/academicCalendar";

function getLocalToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

const TODAY = getLocalToday();

export default function AttendancePanel({ showToast }) {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const canMark = ["teacher"].includes(user?.role);
  const teacherYears = getTeacherYears(user);

  const [date, setDate] = useState(TODAY);
  const [year, setYear] = useState(teacherYears[0] || "1st Year");
  const [gender, setGender] = useState("all");
  const [selectedSlotId, setSelectedSlotId] = useState("slot1");
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState([]);
  const [substitutions, setSubstitutions] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [studentSummary, setStudentSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ttOpen, setTtOpen] = useState(false);
  const [leaveModal, setLeaveModal] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ date: TODAY, slotId: "slot1", reason: "" });
  const [draftMarks, setDraftMarks] = useState({});
  const [submittingAtt, setSubmittingAtt] = useState(false);
  const [nowHour, setNowHour] = useState(() => new Date().getHours());

  useEffect(() => {
    const timer = setInterval(() => setNowHour(new Date().getHours()), 30000);
    return () => clearInterval(timer);
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      if (isStudent) {
        const sid = user.studentId || user.campusId;
        const [sumRes, lvRes, holRes] = await Promise.all([
          api.getStudentAttendanceSummary(sid),
          api.getLeaves({ studentId: sid }),
          api.getHolidays()
        ]);
        setStudentSummary(sumRes.data);
        setLeaves(lvRes.data || []);
        setHolidays(holRes.data || []);
      } else {
        const [stRes, attRes, lvRes, subRes, holRes] = await Promise.all([
          api.getStudents({ year, gender }),
          api.getAttendance({ date, year }),
          api.getLeaves({ year }),
          api.getSubstitutions({ date }),
          api.getHolidays()
        ]);
        setStudents(stRes.data || []);
        setRecords(attRes.data || []);
        setLeaves(lvRes.data || []);
        setSubstitutions(subRes.data || []);
        setHolidays(holRes.data || []);
      }
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [date, year, gender, isStudent]);

  const dayInfo = getCalendarDayInfo(date, holidays);
  const isSpecialWorkingDay = !dayInfo.isLeave && (dayInfo.source === "Special Class" || dayInfo.source === "Working Override");
  const { day, slots } = getSlotsForDate(date, year, isSpecialWorkingDay);
  const todayInfo = getCalendarDayInfo(TODAY, holidays);
  const localToday = getLocalToday();
  const isAttendanceClosed = date < localToday || (date === localToday && nowHour >= 21);
  const isMarkingBlocked = dayInfo.isLeave || isAttendanceClosed;
  const subYears = substitutions
    .filter((sb) => sb.substituteTeacherId === user?.campusId)
    .map((sb) => sb.year);
  const availableYears = Array.from(new Set([...teacherYears, ...subYears]));
  const isSubstituteForSlot = (slotId) =>
    user?.role === "teacher" &&
    substitutions.some((sb) => sb.year === year && sb.slotId === slotId && sb.substituteTeacherId === user?.campusId);
  const allowedSlots = slots.filter((sl) => canTeacherAccessSubject(user, sl.subject) || isSubstituteForSlot(sl.id));
  const activeSlot = allowedSlots.find((s) => s.id === selectedSlotId) || allowedSlots[0] || null;
  const activeSlotId = activeSlot?.id || "";

  useEffect(() => {
    setDraftMarks({});
  }, [date, year, activeSlotId]);

  const handleMarkOne = (st, status) => {
    if (!activeSlot) return;
    setDraftMarks((prev) => ({ ...prev, [st.studentId]: status }));
  };

  const handleMarkAll = (status) => {
    if (!activeSlot || !students.length) return;
    const next = {};
    students.forEach((st) => {
      next[st.studentId] = status;
    });
    setDraftMarks((prev) => ({ ...prev, ...next }));
  };

  const handleSubmitAttendance = async () => {
    if (!activeSlot) return;
    const savedMap = Object.fromEntries(
      records.filter((r) => r.slotId === activeSlot.id).map((r) => [r.studentId, r.status])
    );
    const entries = students
      .map((st) => {
        const status = draftMarks[st.studentId] || savedMap[st.studentId];
        if (!status) return null;
        return {
          date,
          slotId: activeSlot.id,
          time: activeSlot.time,
          subject: activeSlot.subject,
          faculty: activeSlot.faculty,
          studentId: st.studentId,
          year: st.year,
          status
        };
      })
      .filter(Boolean);

    if (!entries.length) {
      return showToast("Please mark Present or Absent for at least one student before submitting", "error");
    }

    setSubmittingAtt(true);
    try {
      await api.markAttendance(entries);
      setDraftMarks({});
      showToast("Attendance submitted to Coordinator & Admin");
      loadData();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSubmittingAtt(false);
    }
  };

  const handleSubmitLeave = async (e) => {
    e.preventDefault();
    const { slots: daySlots } = getSlotsForDate(leaveForm.date, user?.years?.[0] || "1st Year");
    const sl = daySlots.find((s) => s.id === leaveForm.slotId);
    try {
      await api.submitLeave({
        studentId: user.studentId || user.campusId,
        studentName: user.name,
        year: user.years?.[0] || "1st Year",
        date: leaveForm.date,
        slotId: leaveForm.slotId,
        slotLabel: sl ? `${sl.time} · ${sl.subject}` : "Full Day (All Hours)",
        subject: sl ? sl.subject : "All Subjects",
        reason: leaveForm.reason
      });
      showToast("Leave reason sent to teacher");
      setLeaveModal(false);
      setLeaveForm({ date: TODAY, slotId: "slot1", reason: "" });
      loadData();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleApproveLeave = async (id) => {
    try {
      await api.approveLeave(id);
      showToast("Leave approved");
      loadData();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  if (loading) return <div className="card-box"><p>Loading attendance...</p></div>;

  if (isStudent && studentSummary) {
    const pct = studentSummary.overallPct || 0;
    const offset = 326.7 - (pct / 100) * 326.7;
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div className="card-box">
          <div className="card-box-head">
            <div><h3>{user.name}</h3><p>{user.studentId || user.campusId} · {user.years?.[0] || "1st Year"}</p></div>
            <button type="button" className="btn-primary" onClick={() => setLeaveModal(true)}>+ Submit Leave Reason</button>
          </div>
          {todayInfo.isLeave && (
            <div style={{ marginBottom: 14, padding: "10px 14px", borderRadius: 12, background: "#fef2f2", border: "1px solid rgba(220,38,38,0.3)", color: "#991b1b", fontWeight: 600 }}>
              <i className="fa-solid fa-calendar-xmark" /> Today ({TODAY}) is a {todayInfo.source}: {todayInfo.label}
            </div>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 24, flexWrap: "wrap" }}>
            <svg width="124" height="124" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="52" stroke="#DFE9DB" strokeWidth="10" fill="none" />
              <circle cx="60" cy="60" r="52" stroke="#344535" strokeWidth="10" fill="none" strokeDasharray="326.7" strokeDashoffset={offset} strokeLinecap="round" transform="rotate(-90 60 60)" />
              <text x="60" y="65" textAnchor="middle" fontSize="22" fontWeight="800" fill="#1b261d">{pct}%</text>
            </svg>
            <div className="att-mini-stats">
              <span className="att-mini-pill">Present: {studentSummary.present} hrs</span>
              <span className="att-mini-pill">Absent: {studentSummary.absent} hrs</span>
              <span className="att-mini-pill">Total: {studentSummary.total} hrs</span>
            </div>
          </div>
        </div>

        <AttendanceGraph
          records={studentSummary.records || []}
          title="Attendance Trend Graph"
          subtitle="Daily hourly attendance percentage"
        />

        <div className="card-box">
          <h3 style={{ marginBottom: 12 }}>Subject-Wise Attendance</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {(studentSummary.bySubject || []).map((s) => (
              <div key={s.subject}>
                <div className="bar-row-head"><span>{s.subject}</span><span>{s.pct}% ({s.present}/{s.total} hrs)</span></div>
                <div className="bar-track"><div className="bar-fill" style={{ width: `${s.pct}%` }} /></div>
              </div>
            ))}
          </div>
        </div>

        <div className="card-box">
          <h3 style={{ marginBottom: 12 }}>Hourly Attendance Log</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Date</th><th>Time</th><th>Subject</th><th>Status</th><th>Leave Reason</th></tr></thead>
              <tbody>
                {(studentSummary.records || []).map((r) => {
                  const lv = leaves.find((l) => l.date === r.date && l.slotId === r.slotId);
                  return (
                    <tr key={r._id}>
                      <td>{r.date}</td>
                      <td>{r.time}</td>
                      <td>{r.subject}</td>
                      <td><span className={`badge ${r.status === "Present" ? "badge-success" : "badge-danger"}`}>{r.status}</span></td>
                      <td>{lv ? `${lv.reason} (${lv.status})` : r.status === "Absent" ? <button type="button" className="btn-soft" onClick={() => { setLeaveForm({ date: r.date, slotId: r.slotId, reason: "" }); setLeaveModal(true); }}>Give Reason</button> : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <Modal open={leaveModal} title="Submit Leave Reason" onClose={() => setLeaveModal(false)}>
          <form className="modal-form" onSubmit={handleSubmitLeave}>
            <div className="modal-form-row">
              <div><label>Date</label><input type="date" value={leaveForm.date} onChange={(e) => setLeaveForm((p) => ({ ...p, date: e.target.value }))} required /></div>
              <div>
                <label>Slot</label>
                <select value={leaveForm.slotId} onChange={(e) => setLeaveForm((p) => ({ ...p, slotId: e.target.value }))}>
                  {getSlotsForDate(leaveForm.date, user?.years?.[0] || "1st Year").slots.map((sl) => <option key={sl.id} value={sl.id}>{sl.time} · {sl.subject}</option>)}
                  <option value="full-day">Full Day</option>
                </select>
              </div>
            </div>
            <div><label>Reason</label><textarea rows={3} value={leaveForm.reason} onChange={(e) => setLeaveForm((p) => ({ ...p, reason: e.target.value }))} required /></div>
            <button type="submit" className="btn-primary btn-full">Submit Leave Reason</button>
          </form>
        </Modal>
      </div>
    );
  }

  const savedSlotMap = Object.fromEntries(
    records.filter((r) => r.slotId === (activeSlot?.id || "slot1")).map((r) => [r.studentId, r.status])
  );
  const slotMap = { ...savedSlotMap, ...draftMarks };
  const hasUnsavedMarks = Object.keys(draftMarks).length > 0;
  const isSlotSubmitted = students.length > 0 && students.every((s) => savedSlotMap[s.studentId]) && !hasUnsavedMarks;
  const presentCount = students.filter((s) => slotMap[s.studentId] === "Present").length;
  const absentCount = students.filter((s) => slotMap[s.studentId] === "Absent").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box">
        <div className="card-box-head">
          <div><h3>{day} ({date}) — Timetable Hours</h3><p>Mark hourly attendance per student</p></div>
          <div className="search-filters">
            <input type="date" className="date-input" value={date} onChange={(e) => setDate(e.target.value)} />
            <select value={year} onChange={(e) => setYear(e.target.value)}>
              {availableYears.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <select value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="all">All Genders</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
            </select>
            <button type="button" className="btn-soft" onClick={() => setTtOpen(true)}>Weekly Timetable</button>
            {canMark && activeSlot && !isMarkingBlocked && (
              <>
                <button type="button" className="btn-soft" onClick={() => handleMarkAll("Present")}>All Present</button>
                <button type="button" className="btn-soft" onClick={() => handleMarkAll("Absent")}>All Absent</button>
                <button
                  type="button"
                  className={isSlotSubmitted ? "btn-soft" : "btn-primary"}
                  disabled={submittingAtt || isSlotSubmitted}
                  onClick={handleSubmitAttendance}
                >
                  <i className={`fa-solid ${isSlotSubmitted ? "fa-circle-check" : "fa-paper-plane"}`} />{" "}
                  {submittingAtt ? "Submitting..." : isSlotSubmitted ? "Submitted" : "Submit Attendance"}
                </button>
              </>
            )}
          </div>
        </div>

        {dayInfo.isLeave && (
          <div style={{ marginBottom: 14, padding: "12px 14px", borderRadius: 12, background: "#fef2f2", border: "1px solid rgba(220,38,38,0.35)", color: "#991b1b", fontWeight: 700 }}>
            <i className="fa-solid fa-calendar-xmark" /> {dayInfo.source}: {dayInfo.label} ({date}) — Attendance marking is closed for this leave day.
          </div>
        )}

        {!dayInfo.isLeave && isAttendanceClosed && (
          <div style={{ marginBottom: 14, padding: "12px 14px", borderRadius: 12, background: "#fffbeb", border: "1px solid rgba(217,119,6,0.4)", color: "#92400e", fontWeight: 700 }}>
            <i className="fa-solid fa-clock" /> Attendance Closed (9:00 PM Cutoff) — Attendance for {date} cannot be marked or edited after 9:00 PM.
          </div>
        )}

        <div className="slot-grid" style={{ marginBottom: 16 }}>
          {slots.length ? slots.map((sl) => {
            const isSub = isSubstituteForSlot(sl.id);
            const isAllowed = canTeacherAccessSubject(user, sl.subject) || isSub;
            return (
              <button
                key={sl.id}
                type="button"
                disabled={!isAllowed}
                className={`slot-card ${activeSlot?.id === sl.id ? "is-active" : ""}`}
                style={!isAllowed ? { opacity: 0.45, cursor: "not-allowed" } : undefined}
                onClick={() => isAllowed && setSelectedSlotId(sl.id)}
              >
                <div className="slot-card-top">
                  <span className="slot-time">{sl.time}</span>
                  <span className="slot-type-pill">{isSub ? "Substitute" : isAllowed ? sl.type : "Locked"}</span>
                </div>
                <div className="slot-subject">{sl.subject}</div>
                <div className="slot-faculty">{isSub ? `Covering as Substitute (${user.name})` : isAllowed ? sl.faculty : "Not assigned to you"}</div>
              </button>
            );
          }) : <p>Sunday — Holiday</p>}
        </div>
        {slots.length > 0 && !allowedSlots.length && (
          <p style={{ marginBottom: 14, color: "#991b1b", fontWeight: 600 }}>
            No classes scheduled for your assigned subject(s) on {day}.
          </p>
        )}

        <div className="kpi-grid" style={{ marginBottom: 16 }}>
          <KpiCard label="Selected Slot" value={activeSlot?.time || "—"} subtext={activeSlot?.subject} icon="fa-clock" />
          <KpiCard label="Present" value={presentCount} subtext={`of ${students.length}`} icon="fa-user-check" />
          <KpiCard label="Absent" value={absentCount} icon="fa-user-xmark" />
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>ID</th><th>Name</th><th>Gender</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {students.map((st) => {
                const status = slotMap[st.studentId] || "Unmarked";
                return (
                  <tr key={st._id}>
                    <td><strong>{st.studentId}</strong></td>
                    <td>{st.name}</td>
                    <td>{st.gender}</td>
                    <td><span className={`badge ${status === "Present" ? "badge-success" : status === "Absent" ? "badge-danger" : "badge-warn"}`}>{status}</span></td>
                    <td>
                      {canMark && activeSlot && !isMarkingBlocked ? (
                        <div className="action-btns">
                          <button
                            type="button"
                            className={status === "Present" ? "btn-primary" : "btn-soft"}
                            onClick={() => handleMarkOne(st, "Present")}
                          >
                            Present
                          </button>
                          <button
                            type="button"
                            className={status === "Absent" ? "btn-primary" : "btn-soft"}
                            onClick={() => handleMarkOne(st, "Absent")}
                          >
                            Absent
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
        {canMark && activeSlot && !isMarkingBlocked && students.length > 0 && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
            <span style={{ fontSize: 13, color: isSlotSubmitted ? "#166534" : hasUnsavedMarks ? "#92400e" : "#4a5d4c", fontWeight: 600 }}>
              {isSlotSubmitted
                ? "Attendance submitted to Coordinator & Admin. Edit any student above if you need to update before 9:00 PM."
                : hasUnsavedMarks
                ? "You have unmarked/draft changes — click Submit Attendance to send to Coordinator & Admin."
                : "Click Present / Absent for each student, then click Submit Attendance."}
            </span>
            <button
              type="button"
              className={isSlotSubmitted ? "btn-soft" : "btn-primary"}
              disabled={submittingAtt || isSlotSubmitted}
              onClick={handleSubmitAttendance}
            >
              <i className={`fa-solid ${isSlotSubmitted ? "fa-circle-check" : "fa-paper-plane"}`} />{" "}
              {submittingAtt ? "Submitting..." : isSlotSubmitted ? "Submitted" : "Submit Attendance"}
            </button>
          </div>
        )}
      </div>

      <div className="card-box">
        <h3 style={{ marginBottom: 10 }}>Student Leave Reasons ({year})</h3>
        <div className="compact-list">
          {leaves.length ? leaves.map((lv) => (
            <div key={lv._id} className="compact-item">
              <div><strong>{lv.studentName} ({lv.studentId})</strong><span>{lv.date} · {lv.slotLabel} · Reason: {lv.reason}</span></div>
              {lv.status === "Approved" ? (
                <span className="badge badge-success">Approved ✓</span>
              ) : (
                canMark && <button type="button" className="btn-soft" onClick={() => handleApproveLeave(lv._id)}>Approve</button>
              )}
            </div>
          )) : <p>No leave reasons submitted.</p>}
        </div>
      </div>

      <Modal open={ttOpen} title={`BCA ${year} Weekly Timetable`} wide onClose={() => setTtOpen(false)}>
        <div className="table-wrap">
          <table className="tt-table">
            <thead><tr><th>Day</th><th>09:00–11:00</th><th>11:15–12:45</th><th>01:45–03:45</th><th>04:00–05:30</th></tr></thead>
            <tbody>
              {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((d) => {
                const tt = TIMETABLE_BY_YEAR[year] || TIMETABLE_BY_YEAR["1st Year"];
                return (
                  <tr key={d}>
                    <th>{d}</th>
                    {[0, 1, 2, 3].map((i) => (
                      <td key={i}>{tt[d][i] ? <><strong>{tt[d][i].subject}</strong><br /><small>{tt[d][i].faculty}</small></> : <em>End of Day</em>}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Modal>
    </div>
  );
}
