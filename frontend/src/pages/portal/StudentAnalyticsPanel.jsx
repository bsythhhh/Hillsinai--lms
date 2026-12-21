import { useEffect, useState } from "react";
import { Award, BarChart3, CheckCircle2, ClipboardCheck, Download, FilePenLine, Sparkles, TrendingUp } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../../services/api";
import KpiCard from "../../components/KpiCard";
import EmptyState from "../../components/EmptyState";
import { downloadStudentPerformancePdf } from "../../utils/analyticsPdf";

const PIE_COLORS = ["#344535", "#91AA86", "#d97706"];

export default function StudentAnalyticsPanel({ showToast }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [aiInsightsText, setAiInsightsText] = useState("");
  const [loadingAi, setLoadingAi] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .getStudentAnalytics()
      .then((res) => setData(res.data))
      .catch((err) => showToast(err.message || "Could not load performance analytics", "error"))
      .finally(() => setLoading(false));
  }, []);

  const handleLoadAiSuggestions = async () => {
    if (loadingAi) return;
    setLoadingAi(true);
    try {
      const res = await api.getStudentAiInsights();
      setAiInsightsText(res.insightsText || (res.insights || []).map((x) => `• ${x}`).join("\n"));
    } catch (err) {
      showToast(err.message || "Could not generate AI insights", "error");
    } finally {
      setLoadingAi(false);
    }
  };

  if (loading) return <div className="card-box"><p>Loading your performance analytics...</p></div>;
  if (!data) return <div className="card-box"><EmptyState icon={BarChart3} title="Analytics unavailable" description="Please refresh to try again." /></div>;

  const { overview, subjectStats, timeline, assignmentStats, insights } = data;
  const assignmentPieData = [
    { name: "Evaluated", value: assignmentStats.evaluated },
    { name: "Submitted (Pending Grade)", value: Math.max(0, assignmentStats.submitted - assignmentStats.evaluated) },
    { name: "Pending", value: assignmentStats.pending }
  ].filter((x) => x.value > 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box-head" style={{ marginBottom: 0 }}>
        <div>
          <h2 style={{ fontSize: 20, color: "#1b261d" }}>My Academic Performance</h2>
          <p style={{ fontSize: 13, color: "#5b705d" }}>
            {data.student?.name} ({data.student?.studentId}) · {data.student?.year} · Real-time database analytics
          </p>
        </div>
        <div className="btn-group">
          <button type="button" className="btn-soft" onClick={handleLoadAiSuggestions} disabled={loadingAi} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Sparkles size={15} /> {loadingAi ? "Analyzing..." : "AI Study Suggestions"}
          </button>
          <button type="button" className="btn-primary" onClick={() => downloadStudentPerformancePdf(data, aiInsightsText)} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Download size={15} /> Download PDF Report
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <KpiCard
          label="Overall Academic Average"
          value={overview.overallAverage !== null ? `${overview.overallAverage}%` : "Insufficient data"}
          subtext={`${overview.evaluatedAssessments} evaluated assessment(s)`}
          iconComponent={Award}
        />
        <KpiCard
          label="Completed Quizzes"
          value={overview.completedQuizzes}
          subtext={`${overview.completedExams} examination(s)`}
          iconComponent={ClipboardCheck}
        />
        <KpiCard
          label="Assignments Submitted"
          value={`${assignmentStats.submitted} / ${assignmentStats.total}`}
          subtext={`${assignmentStats.pending} pending · ${assignmentStats.evaluated} evaluated`}
          iconComponent={FilePenLine}
        />
        <KpiCard
          label="Performance Trend"
          value={overview.improvementPct !== null ? `${overview.improvementPct > 0 ? "+" : ""}${overview.improvementPct}%` : "Insufficient data"}
          subtext={overview.improvementPct !== null ? "Recent vs earlier scores" : "Need 2+ scored assessments"}
          iconComponent={TrendingUp}
        />
      </div>

      <div className="overview-grid">
        <div className="card-box">
          <div className="card-box-head">
            <div><h3>Subject-Wise Performance</h3><p>Average, highest, and lowest marks (%)</p></div>
          </div>
          {subjectStats.length ? (
            <div style={{ width: "100%", height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectStats} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(52,69,53,0.12)" />
                  <XAxis dataKey="subject" tick={{ fontSize: 11, fill: "#344535" }} interval={0} tickFormatter={(v) => (v.length > 14 ? `${v.slice(0, 12)}…` : v)} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#344535" }} />
                  <Tooltip />
                  <Bar dataKey="average" name="Average %" fill="#344535" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="highest" name="Highest %" fill="#91AA86" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={BarChart3} title="Insufficient data" description="Complete evaluated quizzes, exams, or graded assignments to view subject charts." />
          )}
        </div>

        <div className="card-box">
          <div className="card-box-head">
            <div><h3>Performance Over Time</h3><p>Chronological quiz, exam &amp; assignment scores (%)</p></div>
          </div>
          {timeline.length ? (
            <div style={{ width: "100%", height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={timeline} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(52,69,53,0.12)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#344535" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#344535" }} />
                  <Tooltip formatter={(val) => [`${val}%`, "Score"]} labelFormatter={(label, payload) => payload?.[0]?.payload?.title || label} />
                  <Line type="monotone" dataKey="percentage" name="Score %" stroke="#344535" strokeWidth={3} dot={{ r: 4, fill: "#344535" }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={TrendingUp} title="Insufficient data" description="Your progress line chart will appear as soon as assessments are evaluated." />
          )}
        </div>
      </div>

      <div className="overview-grid">
        <div className="card-box">
          <div className="card-box-head">
            <div><h3>Assignment Analytics</h3><p>{assignmentStats.completionPct}% submission progress</p></div>
            <span className="badge badge-sage">{assignmentStats.submitted}/{assignmentStats.total} Submitted</span>
          </div>
          {assignmentPieData.length ? (
            <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
              <div style={{ width: 180, height: 170 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={assignmentPieData} dataKey="value" nameKey="name" innerRadius={42} outerRadius={68} paddingAngle={3}>
                      {assignmentPieData.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ flex: 1, minWidth: 180, display: "flex", flexDirection: "column", gap: 8 }}>
                <div className="att-mini-stats">
                  <span className="att-mini-pill">Total: {assignmentStats.total}</span>
                  <span className="att-mini-pill">Submitted: {assignmentStats.submitted}</span>
                  <span className="att-mini-pill">Pending: {assignmentStats.pending}</span>
                  <span className="att-mini-pill">Evaluated: {assignmentStats.evaluated}</span>
                </div>
                <div className="bar-track"><div className="bar-fill" style={{ width: `${assignmentStats.completionPct}%` }} /></div>
              </div>
            </div>
          ) : (
            <EmptyState icon={FilePenLine} title="No assignments yet" description="Coursework assignments for your year will appear here." />
          )}
        </div>

        <div className="card-box">
          <div className="card-box-head">
            <div><h3>Strengths &amp; Improvement Areas</h3><p>Automated analysis + optional AI study suggestions (advisory only)</p></div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="att-mini-stats">
              <span className="badge badge-success">Strengths: {insights.strengths.length ? insights.strengths.join(", ") : "Need more data"}</span>
              {insights.improvingSubjects.length > 0 && (
                <span className="badge badge-info">Improving: {insights.improvingSubjects.join(", ")}</span>
              )}
              {insights.needsImprovement.length > 0 && (
                <span className="badge badge-warn">Focus Areas: {insights.needsImprovement.join(", ")}</span>
              )}
            </div>
            <div style={{ padding: 12, borderRadius: 12, background: "#f6f8f4", border: "1px solid rgba(52,69,53,0.14)", fontSize: 13, lineHeight: 1.55, whiteSpace: "pre-wrap" }}>
              {aiInsightsText || insights.recommendations.map((r) => `• ${r}`).join("\n")}
            </div>
          </div>
        </div>
      </div>

      {subjectStats.length > 0 && (
        <div className="card-box">
          <h3 style={{ marginBottom: 12 }}>Subject Breakdown Table</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Subject</th><th>Average</th><th>Highest</th><th>Lowest</th><th>Completed Assessments</th></tr></thead>
              <tbody>
                {subjectStats.map((s) => (
                  <tr key={s.subject}>
                    <td><strong>{s.subject}</strong></td>
                    <td><span className={`badge ${s.average >= 75 ? "badge-success" : s.average >= 60 ? "badge-info" : "badge-warn"}`}>{s.average}%</span></td>
                    <td>{s.highest}%</td>
                    <td>{s.lowest}%</td>
                    <td>{s.assessmentsCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
