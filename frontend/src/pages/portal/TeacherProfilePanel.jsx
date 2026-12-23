import { useEffect, useState } from "react";
import { BookOpen, CalendarCheck2, Clock, FilePenLine, Mail, Phone, TrendingUp } from "lucide-react";
import { api } from "../../services/api";
import KpiCard from "../../components/KpiCard";
import AttendanceGraph from "../../components/AttendanceGraph";
import EmptyState from "../../components/EmptyState";

export default function TeacherProfilePanel({ showToast }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getMyTeacherProfile()
      .then((res) => setData(res.data))
      .catch((err) => showToast(err.message, "error"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="card-box"><p>Loading teacher profile...</p></div>;
  if (!data?.teacher) return <div className="card-box"><p>Teacher profile unavailable.</p></div>;

  const { teacher, attendance, performance } = data;
  const pct = attendance?.pct ?? 100;
  const offset = 326.7 - (pct / 100) * 326.7;
  const overallPerf = Math.min(
    100,
    Math.round(pct * 0.4 + Math.min(100, (performance.classesMarked + performance.logsCount) * 12) * 0.3 + performance.avgExamScore * 0.3)
  );
  const logReviewPct = performance.logsCount ? Math.round((performance.reviewedLogs / performance.logsCount) * 100) : 0;
  const activityPct = Math.min(100, (performance.classesMarked + performance.logsCount) * 12);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box profile-hero-card">
        <div className="profile-ring-wrap">
          <svg width="118" height="118" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="52" stroke="#DFE9DB" strokeWidth="10" fill="none" />
            <circle
              cx="60"
              cy="60"
              r="52"
              stroke="#344535"
              strokeWidth="10"
              fill="none"
              strokeDasharray="326.7"
              strokeDashoffset={offset}
              strokeLinecap="round"
              transform="rotate(-90 60 60)"
            />
            <text x="60" y="62" textAnchor="middle" fontSize="22" fontWeight="800" fill="#1b261d">{pct}%</text>
            <text x="60" y="79" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#5b7850">ATTENDANCE</text>
          </svg>
        </div>
        <div className="profile-hero-body">
          <div className="profile-hero-badges">
            <span className="portal-pill">Teacher Profile · {teacher.campusId}</span>
            <span className="badge badge-success">Present: {attendance.present}/{attendance.total} Days</span>
          </div>
          <h2>{teacher.name}</h2>
          <p className="profile-hero-sub">{teacher.designation}</p>
          <div className="profile-contact-row">
            {teacher.email && <span><Mail size={14} /> {teacher.email}</span>}
            {teacher.phone && <span><Phone size={14} /> {teacher.phone}</span>}
          </div>
          <div className="att-mini-stats">
            <span className="att-mini-pill">Subjects: {(teacher.subjects || []).join(", ") || "—"}</span>
            <span className="att-mini-pill">Years: {(teacher.years || []).join(", ") || "—"}</span>
          </div>
        </div>
      </div>

      <div className="kpi-grid">
        <KpiCard label="Overall Performance" value={`${overallPerf}%`} subtext={overallPerf >= 85 ? "Excellent" : "Good"} iconComponent={TrendingUp} />
        <KpiCard label="Classes Marked" value={performance.classesMarked} subtext="Timetable Hours" iconComponent={Clock} />
        <KpiCard label="Assignments / Results" value={`${performance.assignmentsCount} / ${performance.examsCount}`} subtext={`${performance.submissionsCount} Submissions`} iconComponent={FilePenLine} />
        <KpiCard label="Teaching Logs" value={performance.logsCount} subtext={`${performance.reviewedLogs} Reviewed`} iconComponent={BookOpen} />
      </div>

      <div className="overview-grid">
        <AttendanceGraph
          records={attendance.history || []}
          title="Attendance Trend Graph"
          subtitle="Coordinator-marked faculty attendance"
        />

        <div className="card-box">
          <div className="card-box-head">
            <div>
              <h3>Faculty Performance Breakdown</h3>
              <p>Attendance, activity, and academic metrics</p>
            </div>
            <span className="badge badge-sage">{overallPerf}% Score</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <div className="bar-row-head"><span>Attendance Rate</span><span>{pct}% ({attendance.present}/{attendance.total} days)</span></div>
              <div className="bar-track"><div className="bar-fill" style={{ width: `${pct}%` }} /></div>
            </div>
            <div>
              <div className="bar-row-head"><span>Classroom &amp; Log Activity</span><span>{activityPct}%</span></div>
              <div className="bar-track"><div className="bar-fill" style={{ width: `${activityPct}%` }} /></div>
            </div>
            <div>
              <div className="bar-row-head"><span>Teaching Logs Reviewed</span><span>{logReviewPct}% ({performance.reviewedLogs}/{performance.logsCount})</span></div>
              <div className="bar-track"><div className="bar-fill" style={{ width: `${logReviewPct}%` }} /></div>
            </div>
            <div>
              <div className="bar-row-head"><span>Student Exam Average</span><span>{performance.avgExamScore || 0}%</span></div>
              <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.min(100, performance.avgExamScore || 0)}%` }} /></div>
            </div>
          </div>
        </div>
      </div>

      <div className="card-box">
        <div className="card-box-head">
          <div>
            <h3>Coordinator-Marked Attendance History</h3>
            <p>Complete daily log of your campus presence</p>
          </div>
        </div>
        {(attendance.history || []).length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Date</th><th>Forenoon</th><th>Afternoon</th><th>Status</th></tr></thead>
              <tbody>
                {attendance.history.map((r) => (
                  <tr key={r._id}>
                    <td><strong>{r.date}</strong></td>
                    <td>{r.forenoon || (r.status === "Present" ? "Present" : r.status === "Half Day" ? "Present" : r.status)}</td>
                    <td>{r.afternoon || (r.status === "Present" ? "Present" : r.status === "Half Day" ? "On Leave" : r.status)}</td>
                    <td>
                      <span className={`badge ${r.status === "Present" ? "badge-success" : r.status === "Half Day" ? "badge-info" : r.status === "Absent" ? "badge-danger" : "badge-warn"}`}>
                        {r.status === "Half Day" ? "Half Day (0.5)" : r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={CalendarCheck2} title="No teacher attendance records yet" description="Daily faculty attendance marked by the Coordinator will appear here." />
        )}
      </div>
    </div>
  );
}
