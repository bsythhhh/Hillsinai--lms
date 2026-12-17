import { useEffect, useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import Modal from "../../components/Modal";
import { getCalendarDayInfo } from "../../utils/academicCalendar";
import { getSlotsForDate } from "../../utils/timetable";
import { matchesCatalogSubject } from "../../utils/subjectsCatalog";

const TODAY = new Date().toISOString().slice(0, 10);
const ALL_YEARS = ["1st Year", "2nd Year", "3rd Year"];
const MONTHS = [
  { value: "2026-08", label: "August 2026" },
  { value: "2026-09", label: "September 2026" },
  { value: "2026-10", label: "October 2026" },
  { value: "2026-11", label: "November 2026" },
  { value: "2026-12", label: "December 2026" },
  { value: "2027-01", label: "January 2027" },
  { value: "2027-02", label: "February 2027" },
  { value: "2027-03", label: "March 2027" },
  { value: "2027-04", label: "April 2027" },
  { value: "2027-05", label: "May 2027" },
  { value: "2027-06", label: "June 2027" },
  { value: "2027-07", label: "July 2027" }
];

export default function CalendarPanel({ showToast }) {
  const { user } = useAuth();
  const isSupervisor = ["admin", "coordinator"].includes(user?.role);

  const currentYm = TODAY.slice(0, 7);
  const defaultMonth = MONTHS.some((m) => m.value === currentYm) ? currentYm : "2026-12";

  const [month, setMonth] = useState(defaultMonth);
  const [yearFilter, setYearFilter] = useState("all");
  const [holidays, setHolidays] = useState([]);
  const [attRecords, setAttRecords] = useState([]);
  const [staff, setStaff] = useState([]);
  const [substitutions, setSubstitutions] = useState([]);
  const [sendingAlertKey, setSendingAlertKey] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState(null);
  const [leaveForm, setLeaveForm] = useState({ date: TODAY, reason: "", type: "Sudden Leave" });

  const load = async () => {
    setLoading(true);
    try {
      const [holRes, attRes, stfRes, subRes] = await Promise.all([
        api.getHolidays(),
        isSupervisor
          ? api.getAttendance({ year: yearFilter === "all" ? undefined : yearFilter })
          : Promise.resolve({ data: [] }),
        isSupervisor ? api.getStaff() : Promise.resolve({ data: [] }),
        isSupervisor ? api.getSubstitutions() : Promise.resolve({ data: [] })
      ]);
      setHolidays(holRes.data || []);
      setAttRecords(attRes.data || []);
      if (isSupervisor) {
        setStaff(stfRes.data || []);
        setSubstitutions(subRes.data || []);
      }
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [yearFilter, isSupervisor]);

  const handlePublishLeave = async (e) => {
    e.preventDefault();
    try {
      await api.createHoliday(leaveForm);
      const isWorking = leaveForm.type === "Special Class" || leaveForm.type === "Working Override";
      showToast(
        isWorking
          ? `Special Class / Working Day declared for ${leaveForm.date} & all panels notified`
          : `Leave published for ${leaveForm.date} & all panels notified`
      );
      setModalOpen(false);
      setLeaveForm({ date: TODAY, reason: "", type: "Sudden Leave" });
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const findTeachersForSlot = (dateStr, yr, sl) => {
    const sub = substitutions.find((s) => s.date === dateStr && s.year === yr && s.slotId === sl.id);
    if (sub?.substituteTeacherId) {
      const subTeacher = staff.find((t) => t.campusId === sub.substituteTeacherId);
      if (subTeacher) return [subTeacher];
    }
    return staff.filter((t) => {
      const tSubjects = Array.isArray(t.subjects) ? t.subjects : [];
      const tYears = Array.isArray(t.years) && t.years.length ? t.years : ALL_YEARS;
      return (
        tYears.includes(yr) &&
        tSubjects.some((s) => s === sl.subject || matchesCatalogSubject(s, sl.subject) || (sl.subject.startsWith("OJT") && s.startsWith("OJT")))
      );
    });
  };

  const handleAlertSlot = async (dateStr, yr, sl) => {
    const targets = findTeachersForSlot(dateStr, yr, sl);
    if (!targets.length) {
      return showToast(`No assigned teacher found for ${sl.subject} (${yr})`, "error");
    }
    const key = `${dateStr}-${yr}-${sl.id}`;
    setSendingAlertKey(key);
    try {
      await api.sendTeacherAlert({
        alerts: targets.map((t) => ({
          teacherId: t.campusId,
          subject: sl.subject,
          year: yr,
          date: dateStr,
          slotTime: sl.time,
          alertType: "attendance"
        }))
      });
      showToast(`Attendance alert sent to ${targets.map((t) => t.name).join(", ")}`);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSendingAlertKey("");
    }
  };

  const handleAlertAllUnmarked = async (dateStr) => {
    const alerts = [];
    ALL_YEARS.forEach((yr) => {
      const { slots } = getSlotsForDate(dateStr, yr);
      slots.forEach((sl) => {
        const slotRecs = attRecords.filter((r) => r.date === dateStr && r.year === yr && r.slotId === sl.id);
        if (slotRecs.length === 0) {
          findTeachersForSlot(dateStr, yr, sl).forEach((t) => {
            alerts.push({
              teacherId: t.campusId,
              subject: sl.subject,
              year: yr,
              date: dateStr,
              slotTime: sl.time,
              alertType: "attendance"
            });
          });
        }
      });
    });
    if (!alerts.length) {
      return showToast("No unmarked teacher slots found for this day");
    }
    setSendingAlertKey(`ALL-${dateStr}`);
    try {
      const res = await api.sendTeacherAlert({ alerts });
      showToast(res.message || `Sent ${alerts.length} attendance alert(s)`);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSendingAlertKey("");
    }
  };

  const handleDeleteLeave = async (id) => {
    try {
      await api.deleteHoliday(id);
      showToast("Holiday update removed");
      setSelectedDay(null);
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleRemoveCalendarHoliday = async (dateStr) => {
    try {
      await api.createHoliday({
        date: dateStr,
        type: "Working Override",
        reason: "Working day (scheduled holiday removed by Coordinator)"
      });
      showToast(`Removed holiday on ${dateStr} — marked as Working Day`);
      setSelectedDay(null);
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const [yrNum, moNum] = month.split("-").map(Number);
  const daysInMonth = new Date(yrNum, moNum, 0).getDate();
  const firstDow = new Date(yrNum, moNum - 1, 1).getDay();

  const attCountByDate = attRecords.reduce((acc, r) => {
    acc[r.date] = (acc[r.date] || 0) + 1;
    return acc;
  }, {});

  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${month}-${String(d).padStart(2, "0")}`;
    cells.push({
      day: d,
      dateStr,
      info: getCalendarDayInfo(dateStr, holidays),
      markedCount: attCountByDate[dateStr] || 0
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box">
        <div className="card-box-head">
          <div>
            <h3>Academic &amp; Attendance Calendar (2026–27)</h3>
            <p>
              {isSupervisor
                ? "Click any day to check hourly attendance across 1st, 2nd & 3rd Year"
                : "College working days, public holidays & sudden leaves"}
            </p>
          </div>
          <div className="search-filters">
            <select value={month} onChange={(e) => setMonth(e.target.value)}>
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
            {isSupervisor && (
              <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
                <option value="all">All 3 Years</option>
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
              </select>
            )}
            {isSupervisor && (
              <button type="button" className="btn-primary" onClick={() => setModalOpen(true)}>
                + Publish Sudden Leave
              </button>
            )}
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14, fontSize: 12 }}>
          {isSupervisor ? (
            <>
              <span className="badge badge-success">Attendance Marked</span>
              <span className="badge badge-warn">Working Day · Not Marked</span>
              <span className="badge badge-danger">Holiday / Leave Day</span>
              <span className="badge badge-sage">Upcoming Working Day</span>
            </>
          ) : (
            <>
              <span className="badge badge-sage">Working Day</span>
              <span className="badge badge-danger">Holiday / Leave Day</span>
            </>
          )}
        </div>

        {loading ? (
          <p>Loading calendar...</p>
        ) : (
          <div className="table-wrap">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(110px, 1fr))", gap: 8 }}>
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((wd) => (
                <div key={wd} style={{ textAlign: "center", fontWeight: 700, fontSize: 12.5, padding: "6px 0", color: "#344535" }}>
                  {wd}
                </div>
              ))}
              {cells.map((cell, idx) => {
                if (!cell) return <div key={`empty-${idx}`} />;
                const { day, dateStr, info, markedCount } = cell;
                const isPastOrToday = dateStr <= TODAY;
                let bg = "#f8faf7";
                let border = "rgba(52,69,53,0.12)";
                let statusBadge = <span className="badge badge-sage" style={{ fontSize: 10.5 }}>Working</span>;

                if (info.isLeave) {
                  bg = "#fef2f2";
                  border = "rgba(220,38,38,0.3)";
                  statusBadge = <span className="badge badge-danger" style={{ fontSize: 10.5 }}>Leave</span>;
                } else if (isSupervisor) {
                  if (markedCount > 0) {
                    bg = "#f0fdf4";
                    border = "rgba(22,163,74,0.35)";
                    statusBadge = <span className="badge badge-success" style={{ fontSize: 10.5 }}>Marked ({markedCount})</span>;
                  } else if (isPastOrToday) {
                    bg = "#fffbeb";
                    border = "rgba(217,119,6,0.35)";
                    statusBadge = <span className="badge badge-warn" style={{ fontSize: 10.5 }}>Not Marked</span>;
                  }
                }

                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => isSupervisor && setSelectedDay(cell)}
                    style={{
                      minHeight: 84,
                      padding: 8,
                      borderRadius: 10,
                      border: `1px solid ${border}`,
                      background: bg,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      gap: 4,
                      textAlign: "left",
                      cursor: isSupervisor ? "pointer" : "default"
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                      <strong style={{ fontSize: 13, color: "#1b261d" }}>{day}</strong>
                      {statusBadge}
                    </div>
                    <small style={{ fontSize: 11, color: "#4a5d4c", lineHeight: 1.3 }}>
                      {info.isLeave
                        ? info.label
                        : info.source === "Special Class" || info.source === "Working Override"
                        ? `Special Class · ${info.label}`
                        : dateStr === TODAY
                        ? "Today · Academic + OJT"
                        : "Working Day"}
                    </small>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {holidays.length > 0 && (
        <div className="card-box">
          <h3 style={{ marginBottom: 10 }}>Published Sudden Leaves &amp; Holidays</h3>
          <div className="compact-list">
            {holidays.map((h) => (
              <div key={h._id} className="compact-item">
                <div>
                  <strong>{h.date} · {h.type}</strong>
                  <span>{h.reason} (Published by {h.publishedBy})</span>
                </div>
                {isSupervisor && (
                  <button type="button" className="icon-btn del" onClick={() => handleDeleteLeave(h._id)}>
                    <i className="fa-solid fa-trash" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={leaveForm.type === "Special Class" ? "Convert Leave to Working Day (Special Class)" : "Publish Sudden Leave / Special Class"}
        onClose={() => setModalOpen(false)}
      >
        <form className="modal-form" onSubmit={handlePublishLeave}>
          <div className="modal-form-row">
            <div>
              <label>Date</label>
              <input type="date" value={leaveForm.date} onChange={(e) => setLeaveForm((p) => ({ ...p, date: e.target.value }))} required />
            </div>
            <div>
              <label>Type</label>
              <select value={leaveForm.type} onChange={(e) => setLeaveForm((p) => ({ ...p, type: e.target.value }))}>
                <option value="Sudden Leave">Sudden Leave</option>
                <option value="Holiday">Holiday</option>
                <option value="Special Class">Special Class (Working Day)</option>
              </select>
            </div>
          </div>
          <div>
            <label>Reason (sent to all panels)</label>
            <textarea
              rows={3}
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm((p) => ({ ...p, reason: e.target.value }))}
              placeholder={leaveForm.type === "Special Class" ? "e.g. Special Class / Exam Revision / Makeup Lab..." : "e.g. Heavy rain alert / Local holiday declared..."}
              required
            />
          </div>
          <button type="submit" className="btn-primary btn-full">
            {leaveForm.type === "Special Class" ? "Make Working Day (Special Class) & Notify All" : "Publish & Notify All"}
          </button>
        </form>
      </Modal>

      <Modal
        open={Boolean(selectedDay)}
        title={`Hourly Attendance Status — ${selectedDay?.dateStr || ""}`}
        wide
        onClose={() => setSelectedDay(null)}
      >
        {selectedDay && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {selectedDay.info.isLeave ? (
              <div style={{ padding: "10px 14px", borderRadius: 10, background: "#fef2f2", border: "1px solid rgba(220,38,38,0.3)", color: "#991b1b", fontWeight: 600, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <span>{selectedDay.info.source}: {selectedDay.info.label}</span>
                {isSupervisor && (
                  <div className="action-btns">
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        setLeaveForm({ date: selectedDay.dateStr, type: "Special Class", reason: "Special Class / Working Day" });
                        setSelectedDay(null);
                        setModalOpen(true);
                      }}
                    >
                      Make Working Day (Special Class)
                    </button>
                    {selectedDay.info.custom ? (
                      <button type="button" className="btn-soft" onClick={() => handleDeleteLeave(selectedDay.info.custom._id)}>
                        Remove Leave / Holiday
                      </button>
                    ) : (
                      <button type="button" className="btn-soft" onClick={() => handleRemoveCalendarHoliday(selectedDay.dateStr)}>
                        Quick Working Day
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              isSupervisor && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span className="badge badge-sage">{selectedDay.info.label}</span>
                  <div className="action-btns">
                    {(selectedDay.info.custom?.type === "Working Override" || selectedDay.info.custom?.type === "Special Class") && (
                      <button type="button" className="btn-soft" onClick={() => handleDeleteLeave(selectedDay.info.custom._id)}>
                        Restore Original Holiday
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={sendingAlertKey === `ALL-${selectedDay.dateStr}`}
                      onClick={() => handleAlertAllUnmarked(selectedDay.dateStr)}
                    >
                      <i className="fa-solid fa-bell" /> {sendingAlertKey === `ALL-${selectedDay.dateStr}` ? "Sending..." : "Alert Unmarked Teachers"}
                    </button>
                    <button
                      type="button"
                      className="btn-soft"
                      onClick={() => {
                        setLeaveForm({ date: selectedDay.dateStr, reason: "", type: "Sudden Leave" });
                        setSelectedDay(null);
                        setModalOpen(true);
                      }}
                    >
                      + Declare Leave on {selectedDay.dateStr}
                    </button>
                  </div>
                </div>
              )
            )}
            {ALL_YEARS.map((yr) => {
              const isSpecialWorkingDay =
                !selectedDay.info.isLeave &&
                (selectedDay.info.source === "Special Class" || selectedDay.info.source === "Working Override");
              const { day, slots } = getSlotsForDate(selectedDay.dateStr, yr, isSpecialWorkingDay);
              return (
                <div key={yr} style={{ padding: 12, borderRadius: 12, border: "1px solid var(--border)", background: "var(--cream)" }}>
                  <h4 style={{ marginBottom: 8 }}>{yr} — {day}</h4>
                  {slots.length ? (
                    <div className="compact-list">
                      {slots.map((sl) => {
                        const slotRecs = attRecords.filter(
                          (r) => r.date === selectedDay.dateStr && r.year === yr && r.slotId === sl.id
                        );
                        const marked = slotRecs.length > 0;
                        return (
                          <div key={sl.id} className="compact-item" style={{ background: "#fff" }}>
                            <div>
                              <strong>{sl.time} · {sl.subject}</strong>
                              <span>{sl.faculty}</span>
                            </div>
                            {selectedDay.info.isLeave ? (
                              <span className="badge badge-danger">Leave Day</span>
                            ) : marked ? (
                              <span className="badge badge-success">Marked ({slotRecs.length})</span>
                            ) : (
                              <div className="action-btns" style={{ alignItems: "center" }}>
                                <span className="badge badge-warn">Not Marked</span>
                                {isSupervisor && (
                                  <button
                                    type="button"
                                    className="btn-soft"
                                    style={{ padding: "4px 10px", fontSize: 12 }}
                                    disabled={sendingAlertKey === `${selectedDay.dateStr}-${yr}-${sl.id}`}
                                    onClick={() => handleAlertSlot(selectedDay.dateStr, yr, sl)}
                                  >
                                    <i className="fa-solid fa-bell" />{" "}
                                    {sendingAlertKey === `${selectedDay.dateStr}-${yr}-${sl.id}` ? "..." : "Alert Teacher"}
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p style={{ fontSize: 13 }}>Weekly Off (Sunday)</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Modal>
    </div>
  );
}
