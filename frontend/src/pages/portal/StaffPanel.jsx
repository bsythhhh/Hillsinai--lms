import { useEffect, useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import DataTable from "../../components/DataTable";
import Modal from "../../components/Modal";
import { exportTableToPdf } from "../../utils/exportPdf";
import { formatIndianPhoneInput, getIndianPhoneError } from "../../utils/phone";
import { TIMETABLE_BY_YEAR, getSlotsForDate } from "../../utils/timetable";
import { canTeacherAccessSubject } from "../../utils/teacherScope";
import { getCalendarDayInfo } from "../../utils/academicCalendar";

function getLocalToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

const BCA_SUBJECTS = [
  "Discrete Mathematics",
  "Programming & Software Eng. Foundations",
  "Communication Skills",
  "Technology, Society & Digital Ethics",
  "OJT — Workplace Learning",
  "Professional / Employability Skill Dev.",
  "OJT Weekly Assessment"
];
const BCA_YEARS = ["1st Year", "2nd Year", "3rd Year"];
const TODAY = getLocalToday();

export default function StaffPanel({ showToast }) {
  const { user } = useAuth();
  const canEdit = ["coordinator"].includes(user?.role);

  const [staff, setStaff] = useState([]);
  const [substitutions, setSubstitutions] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [search, setSearch] = useState("");
  const [date, setDate] = useState(TODAY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [subModal, setSubModal] = useState(null);
  const [form, setForm] = useState({
    campusId: "",
    name: "",
    email: "",
    password: "teacher2026",
    designation: "Subject Faculty",
    phone: "",
    subjects: ["Discrete Mathematics"],
    years: ["1st Year"]
  });

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [res, subRes, holRes] = await Promise.all([
        api.getStaff({ search: search || undefined, date }),
        api.getSubstitutions({ date }),
        api.getHolidays()
      ]);
      setStaff(res.data || []);
      setSubstitutions(subRes.data || []);
      setHolidays(holRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search, date]);

  const setSessionAttendance = async (staffRecord, session, value) => {
    try {
      const forenoon = session === "forenoon" ? value : (staffRecord.forenoon || "Present");
      const afternoon = session === "afternoon" ? value : (staffRecord.afternoon || "Present");
      await api.markStaffAttendance(date, [{ staffId: staffRecord.campusId, forenoon, afternoon }]);
      const isHalf = (forenoon === "Present") !== (afternoon === "Present");
      showToast(
        isHalf
          ? `Marked ${staffRecord.name}: Half Day Leave (0.5 Attendance)`
          : `Updated ${staffRecord.name} (${session === "forenoon" ? "Forenoon" : "Afternoon"}: ${value})`
      );
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const markAllPresent = async () => {
    try {
      await api.markStaffAttendance(
        date,
        staff.map((s) => ({ staffId: s.campusId, forenoon: "Present", afternoon: "Present", status: "Present" }))
      );
      showToast(`Marked all teachers Present (Forenoon & Afternoon) for ${date}`);
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.subjects.length || !form.years.length) {
      showToast("Select at least one subject and year", "error");
      return;
    }
    const phoneErr = getIndianPhoneError(form.phone, true);
    if (phoneErr) {
      showToast(phoneErr, "error");
      return;
    }
    try {
      if (editing) {
        const payload = { ...form };
        if (!payload.password?.trim()) delete payload.password;
        await api.updateStaff(editing._id, payload);
        showToast(`Updated ${form.name}`);
      } else {
        await api.createStaff(form);
        showToast(`Registered ${form.name}`);
      }
      setModalOpen(false);
      setEditing(null);
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const openAdd = () => {
    setEditing(null);
    setForm({
      campusId: `STF-${101 + staff.length}`,
      name: "",
      email: "",
      password: "hill.teach",
      designation: "Subject Faculty",
      phone: "+91 ",
      subjects: ["Discrete Mathematics"],
      years: ["1st Year"]
    });
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditing(s);
    setForm({
      campusId: s.campusId || "",
      name: s.name || "",
      email: s.email || "",
      password: "",
      designation: s.designation || "Subject Faculty",
      phone: formatIndianPhoneInput(s.phone || ""),
      subjects: Array.isArray(s.subjects) ? s.subjects : [],
      years: Array.isArray(s.years) && s.years.length ? s.years : ["1st Year"]
    });
    setModalOpen(true);
  };

  const handleDelete = async (st) => {
    try {
      await api.deleteStaff(st._id);
      showToast("Staff removed");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const toggleItem = (key, val) => {
    setForm((p) => {
      const exists = p[key].includes(val);
      return { ...p, [key]: exists ? p[key].filter((x) => x !== val) : [...p[key], val] };
    });
  };

  const isTeacherBusyAtHour = (teacher, targetDate, slotId) => {
    const [yy, mm, dd] = targetDate.split("-").map(Number);
    const weekday = new Date(yy, mm - 1, dd).toLocaleDateString("en-US", { weekday: "long" });
    return BCA_YEARS.some((yr) => {
      if (!(teacher.years || []).includes(yr)) return false;
      const daySlots = TIMETABLE_BY_YEAR[yr]?.[weekday] || [];
      const slot = daySlots.find((sl) => sl.id === slotId);
      return slot && canTeacherAccessSubject(teacher, slot.subject);
    });
  };

  const getFreeTeachers = (absentTeacher, targetDate, slotId) =>
    staff.filter(
      (t) =>
        t.campusId !== absentTeacher.campusId &&
        t.dateStatus === "Present" &&
        !isTeacherBusyAtHour(t, targetDate, slotId)
    );

  const openSubModal = (absentTeacher) => {
    const yr = absentTeacher.years?.[0] || "1st Year";
    const { slots } = getSlotsForDate(date, yr);
    const matching = slots.filter((sl) => canTeacherAccessSubject(absentTeacher, sl.subject));
    const slotList = matching.length ? matching : slots;
    const firstSlot = slotList[0] || { id: "slot1", time: "09:00–11:00", subject: absentTeacher.subjects?.[0] || "" };
    const freeList = getFreeTeachers(absentTeacher, date, firstSlot.id);
    setSubModal({
      absentTeacher,
      year: yr,
      slotId: firstSlot.id,
      substituteTeacherId: freeList[0]?.campusId || ""
    });
  };

  const openEditSubModal = (sb) => {
    const absentTeacher = staff.find((t) => t.campusId === sb.absentTeacherId) || {
      campusId: sb.absentTeacherId,
      name: sb.absentTeacherName,
      years: [sb.year],
      subjects: [sb.subject]
    };
    setSubModal({
      absentTeacher,
      year: sb.year,
      slotId: sb.slotId,
      substituteTeacherId: sb.substituteTeacherId
    });
  };

  const handleAssignSub = async (e) => {
    e.preventDefault();
    if (!subModal) return;
    const { slots } = getSlotsForDate(date, subModal.year);
    const slot = slots.find((sl) => sl.id === subModal.slotId) || slots[0];
    const subTeacher = staff.find((t) => t.campusId === subModal.substituteTeacherId);
    if (!slot || !subTeacher) {
      showToast("Please select a free substitute teacher and class slot", "error");
      return;
    }
    try {
      await api.assignSubstitution({
        date,
        year: subModal.year,
        slotId: slot.id,
        time: slot.time,
        subject: slot.subject,
        absentTeacherId: subModal.absentTeacher.campusId,
        absentTeacherName: subModal.absentTeacher.name,
        substituteTeacherId: subTeacher.campusId,
        substituteTeacherName: subTeacher.name
      });
      showToast(`Assigned ${subTeacher.name} as substitute for ${subModal.year} (${slot.subject})`);
      setSubModal(null);
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDeleteSub = async (id) => {
    try {
      await api.deleteSubstitution(id);
      showToast("Substitution removed");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const dayInfo = getCalendarDayInfo(date, holidays);

  const columns = [
    { key: "campusId", label: "Staff ID", render: (s) => <strong style={{ whiteSpace: "nowrap" }}>{s.campusId}</strong> },
    { key: "name", label: "Name" },
    {
      key: "subjects",
      label: "Subjects & Years",
      render: (s) => (
        <div>
          <span className="badge badge-sage">{(s.subjects || []).join(", ") || s.designation}</span>
          <br />
          <small>Years: {(s.years || []).join(", ")}</small>
        </div>
      )
    },
    { key: "email", label: "Login Email" },
    {
      key: "attendance",
      label: `Attendance (${date})`,
      render: (s) => {
        const fn = s.forenoon || "Present";
        const an = s.afternoon || "Present";
        const badgeCls =
          s.dateStatus === "Present"
            ? "badge-success"
            : s.dateStatus === "Half Day"
            ? "badge-warn"
            : s.dateStatus === "Absent"
            ? "badge-danger"
            : "badge-warn";
        const summaryLabel =
          s.dateStatus === "Half Day"
            ? "Half Day (0.5)"
            : s.dateStatus === "Present"
            ? "Present (1.0)"
            : s.dateStatus;

        if (dayInfo.isLeave) {
          return <span className="badge badge-warn">On Leave (College Leave)</span>;
        }
        if (!canEdit) {
          return (
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span className={`badge ${badgeCls}`}>{summaryLabel}</span>
              <small style={{ color: "#5b705d" }}>FN: {fn} · AN: {an}</small>
            </div>
          );
        }
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 5, minWidth: 185 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "nowrap" }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#4a5d4c", width: 24, flexShrink: 0 }}>FN</span>
              {["Present", "Absent"].map((st) => (
                <button
                  key={`fn-${st}`}
                  type="button"
                  className={`badge ${fn === st ? (st === "Present" ? "badge-success" : "badge-danger") : "badge-sage"}`}
                  style={{ border: "none", cursor: "pointer", whiteSpace: "nowrap", padding: "4px 10px" }}
                  onClick={() => setSessionAttendance(s, "forenoon", st)}
                >
                  {st}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "nowrap" }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#4a5d4c", width: 24, flexShrink: 0 }}>AN</span>
              {["Present", "Absent"].map((st) => (
                <button
                  key={`an-${st}`}
                  type="button"
                  className={`badge ${an === st ? (st === "Present" ? "badge-success" : "badge-danger") : "badge-sage"}`}
                  style={{ border: "none", cursor: "pointer", whiteSpace: "nowrap", padding: "4px 10px" }}
                  onClick={() => setSessionAttendance(s, "afternoon", st)}
                >
                  {st}
                </button>
              ))}
            </div>
            <div style={{ paddingLeft: 30 }}>
              <span className={`badge ${badgeCls}`} style={{ whiteSpace: "nowrap" }}>{summaryLabel}</span>
            </div>
          </div>
        );
      }
    },
    { key: "phone", label: "Phone", render: (s) => <span style={{ whiteSpace: "nowrap" }}>{s.phone}</span> },
    {
      key: "actions",
      label: "Actions",
      render: (s) =>
        canEdit ? (
          <div className="action-btns">
            {!dayInfo.isLeave && (s.dateStatus === "Absent" || s.dateStatus === "On Leave" || s.dateStatus === "Half Day") && (
              <button type="button" className="btn-soft" title="Assign Substitute" onClick={() => openSubModal(s)}>
                Substitute
              </button>
            )}
            <button type="button" className="icon-btn" title="Edit" onClick={() => openEdit(s)}><i className="fa-solid fa-pen" /></button>
            <button type="button" className="icon-btn del" title="Remove" onClick={() => handleDelete(s)}><i className="fa-solid fa-trash" /></button>
          </div>
        ) : (
          <span>—</span>
        )
    }
  ];

  return (
    <div className="card-box">
      <div className="card-box-head">
        <div><h3>Staff &amp; Teachers</h3><p>BCA Faculty, Subject Assignments &amp; Daily Attendance</p></div>
        <div className="search-filters">
          <div className="search-box">
            <i className="fa-solid fa-magnifying-glass" />
            <input type="text" placeholder="Search teachers..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <input type="date" className="date-input" value={date} onChange={(e) => setDate(e.target.value)} />
          <div className="btn-group">
            <button
              type="button"
              className="btn-soft"
              onClick={() =>
                exportTableToPdf(
                  "Teachers & Staff",
                  ["ID", "Name", "Subjects", "Email", "Status", "Phone"],
                  staff.map((s) => [s.campusId, s.name, (s.subjects || []).join(", "), s.email, s.dateStatus, s.phone]),
                  "Hillsinai-Staff.pdf"
                )
              }
            >
              <i className="fa-solid fa-file-pdf" /> PDF
            </button>
            {canEdit && (
              <>
                {!dayInfo.isLeave && (
                  <button type="button" className="btn-soft" onClick={markAllPresent}>Mark All Present</button>
                )}
                <button
                  type="button"
                  className="btn-primary"
                  onClick={openAdd}
                >
                  + Add Teacher
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {dayInfo.isLeave && (
        <div style={{ marginBottom: 14, padding: "12px 14px", borderRadius: 12, background: "#fef2f2", border: "1px solid rgba(220,38,38,0.35)", color: "#991b1b", fontWeight: 700 }}>
          <i className="fa-solid fa-calendar-xmark" /> {dayInfo.source}: {dayInfo.label} ({date}) — All teachers are automatically marked On Leave.
        </div>
      )}

      {loading ? <p>Loading staff...</p> : error ? <p style={{ color: "#991b1b" }}>{error}</p> : <DataTable columns={columns} rows={staff} />}

      {substitutions.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <h4 style={{ marginBottom: 8 }}>Assigned Substitutes ({date})</h4>
          <div className="compact-list">
            {substitutions.map((sb) => (
              <div key={sb._id} className="compact-item">
                <div>
                  <strong>{sb.substituteTeacherName} ({sb.substituteTeacherId}) → {sb.year} · {sb.subject}</strong>
                  <span>{sb.time} · Covering for {sb.absentTeacherName}</span>
                </div>
                {canEdit && (
                  <div className="action-btns">
                    <button type="button" className="icon-btn" title="Change Substitute Teacher" onClick={() => openEditSubModal(sb)}>
                      <i className="fa-solid fa-pen" />
                    </button>
                    <button type="button" className="icon-btn del" title="Delete Substitution" onClick={() => handleDeleteSub(sb._id)}>
                      <i className="fa-solid fa-trash" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal open={Boolean(subModal)} title={`Assign Substitute — ${subModal?.absentTeacher?.name || ""}`} onClose={() => setSubModal(null)}>
        {subModal && (() => {
          const { slots } = getSlotsForDate(date, subModal.year);
          const matching = slots.filter((sl) => canTeacherAccessSubject(subModal.absentTeacher, sl.subject));
          const slotOptions = matching.length ? matching : slots;
          const freeTeachers = getFreeTeachers(subModal.absentTeacher, date, subModal.slotId);
          return (
            <form className="modal-form" onSubmit={handleAssignSub}>
              <div className="modal-form-row">
                <div>
                  <label>Year</label>
                  <select
                    value={subModal.year}
                    onChange={(e) => {
                      const yr = e.target.value;
                      const { slots: yrSlots } = getSlotsForDate(date, yr);
                      const yrMatch = yrSlots.filter((sl) => canTeacherAccessSubject(subModal.absentTeacher, sl.subject));
                      const list = yrMatch.length ? yrMatch : yrSlots;
                      const nextSlot = list[0]?.id || "slot1";
                      const free = getFreeTeachers(subModal.absentTeacher, date, nextSlot);
                      setSubModal((p) => ({ ...p, year: yr, slotId: nextSlot, substituteTeacherId: free[0]?.campusId || "" }));
                    }}
                  >
                    {(subModal.absentTeacher.years?.length ? subModal.absentTeacher.years : BCA_YEARS).map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label>Hour / Class ({date})</label>
                  <select
                    value={subModal.slotId}
                    onChange={(e) => {
                      const sId = e.target.value;
                      const free = getFreeTeachers(subModal.absentTeacher, date, sId);
                      setSubModal((p) => ({ ...p, slotId: sId, substituteTeacherId: free[0]?.campusId || "" }));
                    }}
                  >
                    {slotOptions.map((sl) => (
                      <option key={sl.id} value={sl.id}>
                        {sl.time} · {sl.subject}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label>Free Substitute Teacher (No Class on This Hour)</label>
                {freeTeachers.length ? (
                  <select
                    value={subModal.substituteTeacherId}
                    onChange={(e) => setSubModal((p) => ({ ...p, substituteTeacherId: e.target.value }))}
                    required
                  >
                    {freeTeachers.map((t) => (
                      <option key={t.campusId} value={t.campusId}>
                        {t.name} ({t.campusId} · {(t.subjects || []).join(", ")})
                      </option>
                    ))}
                  </select>
                ) : (
                  <p style={{ color: "#991b1b", fontSize: 13 }}>No free teachers available at this hour on {date}.</p>
                )}
              </div>
              <button type="submit" className="btn-primary btn-full" disabled={!freeTeachers.length}>
                Confirm Substitute Teacher
              </button>
            </form>
          );
        })()}
      </Modal>

      <Modal open={modalOpen} title={editing ? `Edit Teacher — ${editing.name}` : "Register New Teacher"} onClose={() => { setModalOpen(false); setEditing(null); }}>
        <form className="modal-form" onSubmit={handleSave}>
          <div className="modal-form-row">
            <div><label>Staff ID</label><input value={form.campusId} onChange={(e) => setForm((p) => ({ ...p, campusId: e.target.value }))} required /></div>
            <div><label>Full Name</label><input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} onBlur={(e) => setForm((p) => ({ ...p, name: e.target.value.trim().split(/\s+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ") }))} required /></div>
          </div>
          <div>
            <label>BCA Subjects</label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, padding: 8, background: "var(--cream)", borderRadius: 10 }}>
              {BCA_SUBJECTS.map((sub) => (
                <label key={sub} style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12 }}>
                  <input type="checkbox" checked={form.subjects.includes(sub)} onChange={() => toggleItem("subjects", sub)} style={{ width: "auto" }} />
                  {sub}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label>Assigned Years</label>
            <div style={{ display: "flex", gap: 14, padding: 8, background: "var(--cream)", borderRadius: 10 }}>
              {BCA_YEARS.map((yr) => (
                <label key={yr} style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12.5 }}>
                  <input type="checkbox" checked={form.years.includes(yr)} onChange={() => toggleItem("years", yr)} style={{ width: "auto" }} />
                  {yr}
                </label>
              ))}
            </div>
          </div>
          <div className="modal-form-row">
            <div><label>Email</label><input type="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} required /></div>
            <div><label>Password {editing ? "(leave blank to keep)" : ""}</label><input value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} required={!editing} /></div>
          </div>
          <div className="modal-form-row">
            <div><label>Designation</label><input value={form.designation} onChange={(e) => setForm((p) => ({ ...p, designation: e.target.value }))} required /></div>
            <div>
              <label>Phone (+91 &amp; 10 digits)</label>
              <input
                type="tel"
                maxLength={14}
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: formatIndianPhoneInput(e.target.value) }))}
                placeholder="+91 9876543210"
                required
              />
            </div>
          </div>
          <button type="submit" className="btn-primary btn-full">{editing ? "Save Changes" : "Register Teacher"}</button>
        </form>
      </Modal>
    </div>
  );
}
