import { useEffect, useMemo, useState } from "react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import Modal from "../../components/Modal";
import SubjectCardGrid from "../../components/SubjectCardGrid";
import { matchesCatalogSubject } from "../../utils/subjectsCatalog";
import { ALL_YEARS, getTeacherSubjects, getTeacherYears } from "../../utils/teacherScope";

const RATINGS = ["Excellent", "Good", "Average", "Bad"];

function ratingBadgeClass(rating) {
  if (rating === "Excellent" || rating === "Good") return "badge-success";
  if (rating === "Average") return "badge-warn";
  return "badge-danger";
}

export default function PerformancePanel({ showToast }) {
  const { user } = useAuth();
  const isTeacher = user?.role === "teacher";
  const isCoordinator = user?.role === "coordinator";
  const isAdmin = user?.role === "admin";
  const isSupervisor = isCoordinator || isAdmin;
  const teacherSubjects = getTeacherSubjects(user);
  const teacherYears = getTeacherYears(user);

  const [reviews, setReviews] = useState([]);
  const [students, setStudents] = useState([]);
  const [staff, setStaff] = useState([]);
  const [ratingFilter, setRatingFilter] = useState("all");
  const [typeTab, setTypeTab] = useState(isCoordinator ? "student" : isAdmin ? "teacher" : "student");
  const [yearFilter, setYearFilter] = useState("1st Year");
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [selectedYear, setSelectedYear] = useState(teacherYears[0] || "1st Year");
  const [sendingAlertId, setSendingAlertId] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    targetId: "",
    subject: teacherSubjects[0] || "",
    rating: "Good",
    reason: ""
  });

  const load = async () => {
    setLoading(true);
    try {
      const [revRes, stuRes, stfRes] = await Promise.all([
        api.getPerformanceReviews(),
        isTeacher ? api.getStudents() : Promise.resolve({ data: [] }),
        isSupervisor ? api.getStaff() : Promise.resolve({ data: [] })
      ]);
      setReviews(revRes.data || []);

      if (isTeacher) {
        const scopedStudents = (stuRes.data || []).filter((s) => teacherYears.includes(s.year));
        setStudents(scopedStudents);
        const yearStudents = scopedStudents.filter((s) => s.year === selectedYear);
        if (yearStudents.length && !yearStudents.some((s) => s.studentId === form.targetId)) {
          setForm((p) => ({ ...p, targetId: yearStudents[0].studentId }));
        }
      }
      if (isSupervisor) {
        const teachers = stfRes.data || [];
        setStaff(teachers);
        if (teachers.length && !form.targetId) {
          setForm((p) => ({
            ...p,
            targetId: teachers[0].campusId,
            subject: teachers[0].subjects?.[0] || ""
          }));
        }
      }
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (isTeacher) {
        const st = students.find((s) => s.studentId === form.targetId);
        if (!st) return showToast("Select a student", "error");
        await api.createPerformanceReview({
          reviewType: "student",
          targetId: st.studentId,
          targetName: st.name,
          year: st.year,
          subject: form.subject,
          rating: form.rating,
          reason: form.reason
        });
        showToast("Student performance sent to Coordinator & Admin");
      } else if (isCoordinator) {
        const tr = staff.find((s) => s.campusId === form.targetId);
        if (!tr) return showToast("Select a teacher", "error");
        await api.createPerformanceReview({
          reviewType: "teacher",
          targetId: tr.campusId,
          targetName: tr.name,
          subject: form.subject || tr.subjects?.[0] || "",
          rating: form.rating,
          reason: form.reason
        });
        showToast("Teacher performance sent to Admin");
      }
      setModalOpen(false);
      setForm((p) => ({ ...p, rating: "Good", reason: "" }));
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deletePerformanceReview(id);
      showToast("Review removed");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const teacherReviewMatchesSubject = (review, subjectName) => {
    if (review.subject) return matchesCatalogSubject(review.subject, subjectName);
    const tr = staff.find((s) => s.campusId === review.targetId);
    if (!tr || !Array.isArray(tr.subjects)) return false;
    return tr.subjects.some((s) => matchesCatalogSubject(s, subjectName));
  };

  const missingStudentPerfTeachers = useMemo(() => {
    if (!isSupervisor || typeTab !== "student") return [];
    return staff.filter((t) => {
      const tSubjects = Array.isArray(t.subjects) ? t.subjects : [];
      const tYears = Array.isArray(t.years) && t.years.length ? t.years : ALL_YEARS;
      if (yearFilter !== "all" && !tYears.includes(yearFilter)) return false;
      if (selectedSubject && !tSubjects.some((s) => matchesCatalogSubject(s, selectedSubject.name))) return false;

      const hasSubmitted = reviews.some((r) => {
        if (r.reviewType !== "student") return false;
        if (r.reviewerId !== t.campusId) return false;
        if (yearFilter !== "all" && r.year !== yearFilter) return false;
        if (selectedSubject && !matchesCatalogSubject(r.subject, selectedSubject.name)) return false;
        return true;
      });
      return !hasSubmitted;
    });
  }, [isSupervisor, typeTab, staff, reviews, yearFilter, selectedSubject]);

  const sendAlertToTeacher = async (teacher) => {
    setSendingAlertId(teacher.campusId);
    try {
      await api.sendTeacherAlert({
        teacherId: teacher.campusId,
        teacherName: teacher.name,
        subject: selectedSubject?.name || teacher.subjects?.[0] || "",
        year: yearFilter !== "all" ? yearFilter : "all",
        alertType: "performance"
      });
      showToast(`Performance alert sent to ${teacher.name}`);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSendingAlertId("");
    }
  };

  const sendAlertToAllMissing = async () => {
    if (!missingStudentPerfTeachers.length) return;
    setSendingAlertId("ALL");
    try {
      await api.sendTeacherAlert({
        alerts: missingStudentPerfTeachers.map((t) => ({
          teacherId: t.campusId,
          teacherName: t.name,
          subject: selectedSubject?.name || t.subjects?.[0] || "",
          year: yearFilter !== "all" ? yearFilter : "all",
          alertType: "performance"
        }))
      });
      showToast(`Performance alert sent to ${missingStudentPerfTeachers.length} teacher(s)`);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSendingAlertId("");
    }
  };

  const visibleReviews = reviews.filter((r) => {
    if (isSupervisor && r.reviewType !== typeTab) return false;
    if (isSupervisor && typeTab === "student" && yearFilter !== "all" && r.year !== yearFilter) return false;
    if (isSupervisor && selectedSubject) {
      if (typeTab === "student" && !matchesCatalogSubject(r.subject, selectedSubject.name)) return false;
      if (typeTab === "teacher" && !teacherReviewMatchesSubject(r, selectedSubject.name)) return false;
    }
    if (ratingFilter !== "all" && r.rating !== ratingFilter) return false;
    return true;
  });

  const selectedModalTeacher = staff.find((t) => t.campusId === form.targetId);

  return (
    <div className="card-box">
      <div className="card-box-head">
        <div>
          <h3>
            {selectedSubject
              ? `${typeTab === "student" ? "Student" : "Teacher"} Performance — ${selectedSubject.name}`
              : isTeacher
              ? "Student Performance Reports (To Coordinator & Admin)"
              : isCoordinator
              ? "Teacher & Student Performance (Select Subject)"
              : "Performance Reports (Select Subject)"}
          </h3>
          <p>
            {isTeacher
              ? "Rate each student (Excellent, Good, Average, Bad) with reason"
              : isCoordinator
              ? "Select a subject to review student performance by year, alert teachers, or send teacher performance to Admin"
              : "Select a subject to view Teacher Performance (from Coordinator) & Student Performance (from Teachers)"}
          </p>
        </div>
        <div className="search-filters">
          {selectedSubject && (
            <button type="button" className="btn-soft" onClick={() => setSelectedSubject(null)}>
              <i className="fa-solid fa-arrow-left" /> All Subjects
            </button>
          )}
          {isSupervisor && (
            <select
              value={typeTab}
              onChange={(e) => {
                setTypeTab(e.target.value);
                setSelectedSubject(null);
              }}
            >
              <option value="student">Student Performance (from Teachers)</option>
              <option value="teacher">Teacher Performance (to Admin)</option>
            </select>
          )}
          {isSupervisor && typeTab === "student" && (
            <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
              <option value="all">All Years</option>
              {ALL_YEARS.map((yr) => (
                <option key={yr} value={yr}>{yr}</option>
              ))}
            </select>
          )}
          <select value={ratingFilter} onChange={(e) => setRatingFilter(e.target.value)}>
            <option value="all">All Ratings</option>
            {RATINGS.map((rt) => (
              <option key={rt} value={rt}>{rt}</option>
            ))}
          </select>
          {isTeacher && (
            <button type="button" className="btn-primary" onClick={() => setModalOpen(true)}>
              + Rate Student
            </button>
          )}
          {isCoordinator && (
            <button type="button" className="btn-primary" onClick={() => setModalOpen(true)}>
              + Rate Teacher
            </button>
          )}
        </div>
      </div>

      {isSupervisor && typeTab === "student" && !loading && (
        <div
          style={{
            marginBottom: 16,
            padding: "12px 14px",
            borderRadius: 10,
            border: missingStudentPerfTeachers.length ? "1px solid #fecaca" : "1px solid #bbf7d0",
            background: missingStudentPerfTeachers.length ? "#fef2f2" : "#f0fdf4"
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: missingStudentPerfTeachers.length ? "#991b1b" : "#166534" }}>
              {missingStudentPerfTeachers.length
                ? `${missingStudentPerfTeachers.length} teacher(s) have not sent ${yearFilter === "all" ? "" : `${yearFilter} `}Student Performance${selectedSubject ? ` (${selectedSubject.name})` : ""}`
                : `All assigned teachers have sent ${yearFilter === "all" ? "" : `${yearFilter} `}Student Performance${selectedSubject ? ` (${selectedSubject.name})` : ""}`}
            </div>
            {missingStudentPerfTeachers.length > 0 && (
              <button
                type="button"
                className="btn-primary"
                disabled={sendingAlertId === "ALL"}
                onClick={sendAlertToAllMissing}
              >
                <i className="fa-solid fa-bell" /> {sendingAlertId === "ALL" ? "Sending..." : "Alert All Pending"}
              </button>
            )}
          </div>
          {missingStudentPerfTeachers.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
              {missingStudentPerfTeachers.map((t) => (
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
        <p>Loading performance reports...</p>
      ) : isSupervisor && !selectedSubject ? (
        <SubjectCardGrid
          onSelect={(sub) => setSelectedSubject(sub)}
          subtitleSuffix={
            typeTab === "teacher"
              ? "Teacher Review - BCA"
              : yearFilter === "all"
              ? "All Years - BCA"
              : `${yearFilter} - BCA`
          }
          getBadgeText={(sub) => {
            const count = reviews.filter((r) => {
              if (r.reviewType !== typeTab) return false;
              if (typeTab === "student" && yearFilter !== "all" && r.year !== yearFilter) return false;
              return typeTab === "student"
                ? matchesCatalogSubject(r.subject, sub.name)
                : teacherReviewMatchesSubject(r, sub.name);
            }).length;
            return `${count} report${count === 1 ? "" : "s"}`;
          }}
          getBadgeTone={(sub) => {
            const count = reviews.filter((r) => {
              if (r.reviewType !== typeTab) return false;
              if (typeTab === "student" && yearFilter !== "all" && r.year !== yearFilter) return false;
              return typeTab === "student"
                ? matchesCatalogSubject(r.subject, sub.name)
                : teacherReviewMatchesSubject(r, sub.name);
            }).length;
            return count ? "success" : "warn";
          }}
        />
      ) : (
        <div className="cards-grid">
          {visibleReviews.length ? (
            visibleReviews.map((r) => (
              <article key={r._id} className="item-card">
                <div className="item-card-top">
                  <span className="badge badge-sage">
                    {r.reviewType === "student"
                      ? `${r.year} · ${r.subject}`
                      : `Teacher Review${r.subject ? ` · ${r.subject}` : ""}`}
                  </span>
                  <span className={`badge ${ratingBadgeClass(r.rating)}`}>{r.rating}</span>
                </div>
                <h3>{r.targetName} ({r.targetId})</h3>
                <p><strong>Reason:</strong> {r.reason}</p>
                <div className="item-card-meta">
                  <span>By {r.reviewerName} ({r.reviewerRole})</span>
                  <span>{r.createdAt ? r.createdAt.slice(0, 10) : ""}</span>
                </div>
                {(isTeacher || (isCoordinator && r.reviewType === "teacher")) && (
                  <div className="event-actions">
                    <button type="button" className="icon-btn del" onClick={() => handleDelete(r._id)}>
                      <i className="fa-solid fa-trash" />
                    </button>
                  </div>
                )}
              </article>
            ))
          ) : (
            <p>No performance reports found.</p>
          )}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={isTeacher ? "Rate Student Performance" : "Rate Teacher Performance (for Admin)"}
        onClose={() => setModalOpen(false)}
      >
        <form className="modal-form" onSubmit={handleSubmit}>
          {isTeacher ? (
            <>
              <div>
                <label>Year</label>
                <select
                  value={selectedYear}
                  onChange={(e) => {
                    const yr = e.target.value;
                    setSelectedYear(yr);
                    const yrStudents = students.filter((s) => s.year === yr);
                    setForm((p) => ({ ...p, targetId: yrStudents[0]?.studentId || "" }));
                  }}
                >
                  {teacherYears.map((yr) => (
                    <option key={yr} value={yr}>{yr}</option>
                  ))}
                </select>
              </div>
              <div>
                <label>Student ({selectedYear})</label>
                <select value={form.targetId} onChange={(e) => setForm((p) => ({ ...p, targetId: e.target.value }))} required>
                  {students
                    .filter((s) => s.year === selectedYear)
                    .map((s) => (
                      <option key={s.studentId} value={s.studentId}>
                        {s.name} ({s.studentId})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label>Subject</label>
                <select value={form.subject} onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}>
                  {teacherSubjects.map((sub) => (
                    <option key={sub}>{sub}</option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <>
              <div>
                <label>Teacher</label>
                <select
                  value={form.targetId}
                  onChange={(e) => {
                    const tr = staff.find((t) => t.campusId === e.target.value);
                    setForm((p) => ({
                      ...p,
                      targetId: e.target.value,
                      subject: tr?.subjects?.[0] || ""
                    }));
                  }}
                  required
                >
                  {staff.map((t) => (
                    <option key={t.campusId} value={t.campusId}>
                      {t.name} ({t.campusId})
                    </option>
                  ))}
                </select>
              </div>
              {selectedModalTeacher?.subjects?.length > 0 && (
                <div>
                  <label>Subject</label>
                  <select value={form.subject} onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}>
                    {selectedModalTeacher.subjects.map((sub) => (
                      <option key={sub} value={sub}>{sub}</option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}

          <div>
            <label>Performance Rating</label>
            <select value={form.rating} onChange={(e) => setForm((p) => ({ ...p, rating: e.target.value }))}>
              {RATINGS.map((rt) => (
                <option key={rt} value={rt}>{rt}</option>
              ))}
            </select>
          </div>
          <div>
            <label>Reason / Remarks</label>
            <textarea
              rows={3}
              value={form.reason}
              onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
              placeholder="Explain why you gave this rating..."
              required
            />
          </div>
          <button type="submit" className="btn-primary btn-full">
            {isTeacher ? "Send to Coordinator & Admin" : "Send to Admin"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
