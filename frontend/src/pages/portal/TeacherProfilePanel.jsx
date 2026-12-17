import { useEffect, useState } from "react";
import { api } from "../../services/api";
import KpiCard from "../../components/KpiCard";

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
  const overallPerf = Math.min(100, Math.round(pct * 0.4 + Math.min(100, (performance.classesMarked + performance.logsCount) * 12) * 0.3 + performance.avgExamScore * 0.3));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box" style={{ display: "flex", alignItems: "center", gap: 24, flexWrap: "wrap" }}>
        <svg width="124" height="124" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="52" stroke="#DFE9DB" strokeWidth="10" fill="none" />
          <circle cx="60" cy="60" r="52" stroke="#344535" strokeWidth="10" fill="none" strokeDasharray="326.7" strokeDashoffset={offset} strokeLinecap="round" transform="rotate(-90 60 60)" />
          <text x="60" y="65" textAnchor="middle" fontSize="22" fontWeight="800" fill="#1b261d">{pct}%</text>
        </svg>
        <div>
          <span className="portal-pill">Teacher Profile · {teacher.campusId}</span>
          <h2 style={{ marginTop: 8 }}>{teacher.name}</h2>
          <p>{teacher.designation} · {teacher.email} · {teacher.phone}</p>
          <div className="att-mini-stats" style={{ marginTop: 10 }}>
            <span className="att-mini-pill">Subjects: {(teacher.subjects || []).join(", ")}</span>
            <span className="att-mini-pill">Years: {(teacher.years || []).join(", ")}</span>
            <span className="att-mini-pill">Present: {attendance.present}/{attendance.total} Days</span>
          </div>
        </div>
      </div>

      <div className="kpi-grid">
        <KpiCard label="Overall Performance" value={`${overallPerf}%`} subtext={overallPerf >= 85 ? "Excellent" : "Good"} icon="fa-chart-line" />
        <KpiCard label="Classes Marked" value={performance.classesMarked} subtext="Timetable Hours" icon="fa-clock" />
        <KpiCard label="Assignments / Results" value={`${performance.assignmentsCount} / ${performance.examsCount}`} subtext={`${performance.submissionsCount} Submissions`} icon="fa-file-pen" />
        <KpiCard label="Teaching Logs" value={performance.logsCount} subtext={`${performance.reviewedLogs} Reviewed`} icon="fa-book-open" />
      </div>

      <div className="card-box">
        <h3 style={{ marginBottom: 12 }}>Coordinator-Marked Attendance History</h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Date</th><th>Marked By</th><th>Status</th></tr></thead>
            <tbody>
              {(attendance.history || []).length ? attendance.history.map((r) => (
                <tr key={r._id}>
                  <td><strong>{r.date}</strong></td>
                  <td>Academic Coordinator</td>
                  <td><span className={`badge ${r.status === "Present" ? "badge-success" : r.status === "Absent" ? "badge-danger" : "badge-warn"}`}>{r.status}</span></td>
                </tr>
              )) : <tr><td colSpan={3}>No teacher attendance records yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
