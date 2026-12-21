import { useEffect, useState } from "react";
import { ClipboardCheck, FilePenLine, GraduationCap, Megaphone, Users } from "lucide-react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import KpiCard from "../../components/KpiCard";
import EmptyState from "../../components/EmptyState";

export default function OverviewPanel({ onNavigateTab, showToast }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getOverview();
      setData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleReviewLog = async (id) => {
    try {
      await api.reviewTeachingLog(id);
      showToast("Teaching log marked as Reviewed");
      load();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  if (loading) return <div className="card-box"><p>Loading dashboard overview...</p></div>;
  if (error) return <div className="card-box"><p style={{ color: "#991b1b" }}>Error: {error}</p></div>;

  const k = data?.kpis || {};
  const isStudent = user?.role === "student";
  const studentYear = k.studentYear || user?.years?.[0] || "1st Year";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="kpi-grid">
        {!isStudent && (
          <>
            <KpiCard label="Total Students" value={k.totalStudents ?? 0} subtext="Work Integrated BCA" iconComponent={GraduationCap} />
            <KpiCard label="Faculty / Teachers" value={k.totalTeachers ?? 0} subtext={`${k.presentTeachers ?? 0} Present Today`} iconComponent={Users} />
            <KpiCard label="Today's Attendance" value={`${k.attendancePct ?? 0}%`} subtext="Hourly Timetable" iconComponent={ClipboardCheck} />
          </>
        )}
        <KpiCard
          label={isStudent ? `Active Assignments (${studentYear})` : "Active Assignments"}
          value={k.activeAssignments ?? 0}
          subtext={isStudent ? `${user?.name || "Student"} · ${studentYear}` : `${k.pendingFeesCount ?? 0} Pending Fees`}
          iconComponent={FilePenLine}
        />
      </div>

      <div className="overview-grid">
        <div className="card-box">
          <div className="card-box-head">
            <div><h3>Upcoming Events &amp; Circulars</h3><p>Latest campus announcements</p></div>
            <button type="button" className="btn-soft" onClick={() => onNavigateTab("events")}>View All</button>
          </div>
          <div className="compact-list">
            {(data?.recentEvents || []).length ? (
              (data?.recentEvents || []).map((ev) => (
                <div key={ev._id} className="compact-item">
                  <div><strong>{ev.title}</strong><span>{ev.type} · {ev.date} · {ev.venue}</span></div>
                  <span className="badge badge-sage">{ev.type}</span>
                </div>
              ))
            ) : (
              <EmptyState icon={Megaphone} title="No recent events or circulars" description="Campus announcements will appear here once published." />
            )}
          </div>
        </div>

        <div className="card-box">
          <div className="card-box-head">
            <div>
              <h3>{isStudent ? `My Assignments (${studentYear})` : "Recent Assignments"}</h3>
              <p>{isStudent ? `Coursework assigned to ${studentYear}` : "Latest coursework tasks"}</p>
            </div>
            <button type="button" className="btn-soft" onClick={() => onNavigateTab("assignments")}>Open</button>
          </div>
          <div className="compact-list">
            {(data?.recentAssignments || []).length ? (
              (data?.recentAssignments || []).map((a) => (
                <div key={a._id} className="compact-item">
                  <div><strong>{a.title}</strong><span>{a.subject} · Due {a.dueDate}</span></div>
                  <span className="badge badge-warn">{a.year}</span>
                </div>
              ))
            ) : (
              <EmptyState icon={FilePenLine} title={`No assignments for ${studentYear} yet`} description="New coursework tasks from your faculty will show up here." />
            )}
          </div>
        </div>
      </div>

      {user?.role === "admin" && (
        <div className="card-box">
          <div className="card-box-head">
            <div><h3>Recent Daily Teaching Logs</h3><p>Submitted by faculty to Admin</p></div>
            <button type="button" className="btn-soft" onClick={() => onNavigateTab("teaching-log")}>View All Logs</button>
          </div>
          <div className="compact-list">
            {(data?.teachingLogs || []).map((log) => (
              <div key={log._id} className="compact-item">
                <div>
                  <strong>{log.teacherName} — {log.topic}</strong>
                  <span>{log.subject} · {log.date} · {log.slot}</span>
                </div>
                {log.status === "Reviewed by Admin" ? (
                  <span className="badge badge-success">Reviewed ✓</span>
                ) : (
                  <button type="button" className="btn-soft" onClick={() => handleReviewLog(log._id)}>Mark Reviewed</button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
