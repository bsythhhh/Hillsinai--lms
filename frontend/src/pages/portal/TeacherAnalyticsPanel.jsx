import { useEffect, useMemo, useState } from "react";
import { AlertCircle, BarChart3, ClipboardCheck, Download, FilePenLine, Search, Sparkles, TrendingUp, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { getTeacherSubjects, getTeacherYears } from "../../utils/teacherScope";
import KpiCard from "../../components/KpiCard";
import EmptyState from "../../components/EmptyState";
import Modal from "../../components/Modal";
import { downloadClassPerformancePdf, downloadStudentPerformancePdf } from "../../utils/analyticsPdf";

const DIST_COLORS = ["#344535", "#91AA86", "#d97706", "#9ca3af"];

export default function TeacherAnalyticsPanel({ showToast }) {
  const { user } = useAuth();
  const teacherYears = getTeacherYears(user);
  const teacherSubjects = getTeacherSubjects(user);

  const [year, setYear] = useState("all");
  const [subject, setSubject] = useState("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("marks-desc");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [aiSummary, setAiSummary] = useState("");
  const [loadingAi, setLoadingAi] = useState(false);

  const [selectedStudent, setSelectedStudent] = useState(null);
  const [loadingStudent, setLoadingStudent] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getTeacherAnalytics({ year, subject });
      setData(res.data);
    } catch (err) {
      showToast(err.message || "Failed to load class analytics", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [year, subject]);

  const handleLoadAiSummary = async () => {
    if (loadingAi) return;
    setLoadingAi(true);
    try {
      const res = await api.getTeacherAiInsights({ year, subject });
      setAiSummary(res.summaryText || "");
    } catch (err) {
      showToast(err.message || "Could not generate class AI summary", "error");
    } finally {
      setLoadingAi(false);
    }
  };

  const handleOpenStudent = async (studentId) => {
    setLoadingStudent(true);
    try {
      const res = await api.getTeacherStudentAnalytics(studentId);
      setSelectedStudent(res.data);
    } catch (err) {
      showToast(err.message || "Could not load student report", "error");
    } finally {
      setLoadingStudent(false);
    }
  };

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (data?.students || []).filter(
      (s) => !q || s.studentName.toLowerCase().includes(q) || s.studentId.toLowerCase().includes(q)
    );
    return [...list].sort((a, b) => {
      if (sortBy === "marks-desc") return (b.averageMarks ?? -1) - (a.averageMarks ?? -1);
      if (sortBy === "marks-asc") return (a.averageMarks ?? 999) - (b.averageMarks ?? 999);
      return a.studentName.localeCompare(b.studentName);
    });
  }, [data?.students, search, sortBy]);

  if (loading && !data) return <div className="card-box"><p>Loading performance analytics...</p></div>;

  const ov = data?.overview || {};
  const charts = data?.charts || {};

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box-head" style={{ marginBottom: 0 }}>
        <div>
          <h2 style={{ fontSize: 20, color: "#1b261d" }}>Class Performance Analytics</h2>
          <p style={{ fontSize: 13, color: "#5b705d" }}>Authorized classes &amp; subjects only · Real quiz, exam &amp; assignment records</p>
        </div>
        <div className="search-filters">
          <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Filter class year">
            <option value="all">All My Years</option>
            {teacherYears.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Filter subject">
            <option value="all">All My Subjects</option>
            {teacherSubjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button type="button" className="btn-soft" onClick={handleLoadAiSummary} disabled={loadingAi} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Sparkles size={15} /> {loadingAi ? "Analyzing..." : "AI Class Summary"}
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => downloadClassPerformancePdf({ overview: ov, students: filteredStudents, year, subject })}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <Download size={15} /> Class PDF Report
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <KpiCard label="Authorized Students" value={ov.totalStudents ?? 0} subtext={`${ov.improvingStudents ?? 0} improving`} iconComponent={Users} />
        <KpiCard label="Class Average" value={ov.classAverage !== null && ov.classAverage !== undefined ? `${ov.classAverage}%` : "Insufficient data"} subtext={`${ov.completedAssessments ?? 0} completed assessments`} iconComponent={TrendingUp} />
        <KpiCard label="Pending Assignments" value={ov.pendingAssignments ?? 0} subtext="Across selected scope" iconComponent={FilePenLine} />
        <KpiCard label="Needs Academic Support" value={ov.supportNeeded ?? 0} subtext="Students averaging < 60%" iconComponent={AlertCircle} />
      </div>

      {aiSummary && (
        <div className="card-box" style={{ background: "#f6f8f4", borderLeft: "4px solid #344535" }}>
          <h3 style={{ marginBottom: 6, fontSize: 15 }}>AI Class Summary (Advisory)</h3>
          <p style={{ whiteSpace: "pre-wrap", fontSize: 13.5, lineHeight: 1.55 }}>{aiSummary}</p>
        </div>
      )}

      <div className="overview-grid">
        <div className="card-box">
          <div className="card-box-head">
            <div><h3>Subject-Wise Class Averages</h3><p>Mean percentage across evaluated assessments</p></div>
          </div>
          {(charts.subjectAverages || []).length ? (
            <div style={{ width: "100%", height: 250 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.subjectAverages} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(52,69,53,0.12)" />
                  <XAxis dataKey="subject" tick={{ fontSize: 11, fill: "#344535" }} tickFormatter={(v) => (v.length > 14 ? `${v.slice(0, 12)}…` : v)} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#344535" }} />
                  <Tooltip />
                  <Bar dataKey="average" name="Class Avg %" fill="#344535" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={BarChart3} title="Insufficient data" description="Evaluated student assessments will populate subject averages." />
          )}
        </div>

        <div className="card-box">
          <div className="card-box-head">
            <div><h3>Student Performance Distribution</h3><p>Students grouped by average score band</p></div>
          </div>
          {(charts.distribution || []).length ? (
            <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
              <div style={{ width: 200, height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={charts.distribution} dataKey="value" nameKey="name" innerRadius={46} outerRadius={78} paddingAngle={3}>
                      {charts.distribution.map((_, idx) => <Cell key={idx} fill={DIST_COLORS[idx % DIST_COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="att-mini-stats">
                {charts.distribution.map((d, idx) => (
                  <span key={d.name} className="att-mini-pill" style={{ borderLeft: `4px solid ${DIST_COLORS[idx % DIST_COLORS.length]}` }}>
                    {d.name}: {d.value}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState icon={ClipboardCheck} title="Insufficient data" description="No students matched the selected filters." />
          )}
        </div>
      </div>

      {(charts.classTimeline || []).length > 0 && (
        <div className="card-box">
          <div className="card-box-head">
            <div><h3>Class Performance Over Time</h3><p>Average assessment percentage by date</p></div>
          </div>
          <div style={{ width: "100%", height: 230 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.classTimeline} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(52,69,53,0.12)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#344535" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#344535" }} />
                <Tooltip />
                <Line type="monotone" dataKey="average" name="Class Avg %" stroke="#344535" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="card-box">
        <div className="card-box-head">
          <div><h3>Student Performance Table</h3><p>Click any student to open their detailed academic report</p></div>
          <div className="search-filters">
            <div className="search-box">
              <Search size={15} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search student or ID..." />
            </div>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort students">
              <option value="marks-desc">Highest Marks</option>
              <option value="marks-asc">Lowest Marks</option>
              <option value="name">Name (A–Z)</option>
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>ID</th>
                <th>Class</th>
                <th>Subject</th>
                <th>Avg Marks</th>
                <th>Trend</th>
                <th>Assignments</th>
                <th>Status</th>
                <th>Report</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.length ? filteredStudents.map((st) => (
                <tr key={st.studentId}>
                  <td><strong>{st.studentName}</strong></td>
                  <td>{st.studentId}</td>
                  <td>{st.year}</td>
                  <td>{st.primarySubject}</td>
                  <td>{st.averageMarks !== null ? <strong>{st.averageMarks}%</strong> : "Insufficient data"}</td>
                  <td>{st.trend !== null ? `${st.trend > 0 ? "+" : ""}${st.trend}%` : "—"}</td>
                  <td>{st.submittedAssignments}/{st.totalAssignments} ({st.assignmentCompletion}%)</td>
                  <td>
                    <span className={`badge ${st.status === "Excelling" ? "badge-success" : st.status === "On Track" ? "badge-info" : st.status === "Needs Support" ? "badge-danger" : "badge-warn"}`}>
                      {st.status}
                    </span>
                  </td>
                  <td>
                    <button type="button" className="btn-soft" onClick={() => handleOpenStudent(st.studentId)} disabled={loadingStudent}>
                      View Report
                    </button>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={9}>No authorized students match your search/filter.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(selectedStudent)}
        title={`Student Report — ${selectedStudent?.student?.name || ""}`}
        onClose={() => setSelectedStudent(null)}
      >
        {selectedStudent && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="att-mini-stats">
              <span className="att-mini-pill">ID: {selectedStudent.student.studentId}</span>
              <span className="att-mini-pill">Year: {selectedStudent.student.year}</span>
              <span className="att-mini-pill">
                Avg: {selectedStudent.overview.overallAverage !== null ? `${selectedStudent.overview.overallAverage}%` : "Insufficient data"}
              </span>
              <span className="att-mini-pill">
                Assignments: {selectedStudent.assignmentStats.submitted}/{selectedStudent.assignmentStats.total}
              </span>
            </div>
            <div className="att-mini-stats">
              <span className="badge badge-success">Strengths: {selectedStudent.insights.strengths.join(", ") || "None yet"}</span>
              {selectedStudent.insights.needsImprovement.length > 0 && (
                <span className="badge badge-warn">Needs Improvement: {selectedStudent.insights.needsImprovement.join(", ")}</span>
              )}
            </div>
            {(selectedStudent.subjectStats || []).length > 0 && (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Subject</th><th>Avg</th><th>High</th><th>Low</th></tr></thead>
                  <tbody>
                    {selectedStudent.subjectStats.map((s) => (
                      <tr key={s.subject}><td>{s.subject}</td><td>{s.average}%</td><td>{s.highest}%</td><td>{s.lowest}%</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <button type="button" className="btn-primary btn-full" onClick={() => downloadStudentPerformancePdf(selectedStudent)}>
              <Download size={15} /> Download Student PDF Report
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
