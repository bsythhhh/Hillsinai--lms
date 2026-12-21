import { useEffect, useMemo, useState } from "react";
import { Download, Eye, FileText } from "lucide-react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";

const STATUS_BADGE = {
  Submitted: "badge-success",
  "Not Submitted": "badge-danger",
  "Late Submitted": "badge-warn",
  Reviewed: "badge-info",
  "Marks Published": "badge-info"
};

export default function ModuleTestMonitorPanel({ showToast }) {
  const { user } = useAuth();
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [yearFilter, setYearFilter] = useState("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [teacherFilter, setTeacherFilter] = useState("all");

  // Detail table modal
  const [detail, setDetail] = useState(null); // { test, stats, rows }
  const [statusFilter, setStatusFilter] = useState("all");
  const [pdfViewer, setPdfViewer] = useState({ open: false, title: "", url: "" });

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await api.getModuleTestMonitoring({
        year: yearFilter,
        subject: subjectFilter,
        teacher: teacherFilter
      });
      setTests(res.data || []);
    } catch (err) {
      showToast(err.message || "Failed to load module test monitoring", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, [yearFilter, subjectFilter, teacherFilter]);

  const subjects = useMemo(() => Array.from(new Set(tests.map((t) => t.subject).filter(Boolean))), [tests]);
  const teachers = useMemo(() => Array.from(new Set(tests.map((t) => t.teacherName).filter(Boolean))), [tests]);

  const openTestDetails = async (t) => {
    try {
      const res = await api.getModuleTestMonitoringDetails(t._id);
      setStatusFilter("all");
      setDetail(res.data);
    } catch (err) {
      showToast(err.message || "Failed to load submission table", "error");
    }
  };

  const handleViewPdf = async (testId, row, download = false) => {
    try {
      const blob = await api.getModuleTestSubmissionBlob(testId, row.studentId, download);
      const url = URL.createObjectURL(blob);
      if (download) {
        const a = document.createElement("a");
        a.href = url;
        a.download = row.answerPdfName || `${row.studentId}-answer.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      } else {
        setPdfViewer({ open: true, title: `${row.studentName} (${row.studentId}) — Answer PDF`, url });
      }
    } catch (err) {
      showToast(err.message || "Could not open answer PDF", "error");
    }
  };

  const filteredRows = useMemo(() => {
    if (!detail?.rows) return [];
    if (statusFilter === "all") return detail.rows;
    return detail.rows.filter((r) => r.status === statusFilter);
  }, [detail, statusFilter]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box-head" style={{ marginBottom: 0 }}>
        <div>
          <h2 style={{ fontSize: 20, color: "#1b261d" }}>Module Test Monitoring</h2>
          <p style={{ fontSize: 13, color: "#5b705d" }}>
            {user?.role === "coordinator" ? "Authorized department & class submissions" : "Institution-wide module test submission tracking"}
          </p>
        </div>
        <div className="search-filters">
          <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} aria-label="Filter year">
            <option value="all">All Classes</option>
            <option value="1st Year">1st Year</option>
            <option value="2nd Year">2nd Year</option>
            <option value="3rd Year">3rd Year</option>
          </select>
          <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} aria-label="Filter subject">
            <option value="all">All Subjects</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={teacherFilter} onChange={(e) => setTeacherFilter(e.target.value)} aria-label="Filter teacher">
            <option value="all">All Teachers</option>
            {teachers.map((tr) => <option key={tr} value={tr}>{tr}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="card-box"><p>Loading published module tests...</p></div>
      ) : tests.length ? (
        <div className="cards-grid">
          {tests.map((t) => (
            <article key={t._id} className="item-card">
              <div className="item-card-top">
                <span className="badge badge-sage">{t.subject}</span>
                <span className="badge badge-info">{t.year}</span>
              </div>
              <h3>{t.title}</h3>
              <p>Faculty: {t.teacherName} · Test: {t.testDate} · Deadline: {t.deadline}</p>
              <div className="att-mini-stats" style={{ margin: "8px 0" }}>
                <span className="att-mini-pill">Assigned: {t.stats.totalAssigned}</span>
                <span className="badge badge-success">Submitted: {t.stats.submittedCount} ({t.stats.submissionPct}%)</span>
                <span className="badge badge-danger">Not Submitted: {t.stats.notSubmittedCount}</span>
                {t.stats.lateCount > 0 && <span className="badge badge-warn">Late: {t.stats.lateCount}</span>}
              </div>
              <div className="bar-track" style={{ marginBottom: 10 }}>
                <div className="bar-fill" style={{ width: `${t.stats.submissionPct}%` }} />
              </div>
              <div className="event-actions">
                <button type="button" className="btn-primary" onClick={() => openTestDetails(t)}>
                  <Eye size={14} /> View Student Submissions
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="card-box">
          <EmptyState icon={FileText} title="No published module tests found" description="Published module tests and live submission counts will appear here." />
        </div>
      )}

      {/* Student-wise Monitoring Table Modal */}
      <Modal
        open={Boolean(detail)}
        title={`Subject: ${detail?.test?.subject || ""} · ${detail?.test?.title || ""}`}
        onClose={() => setDetail(null)}
      >
        {detail && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
              <div className="att-mini-stats">
                <span className="att-mini-pill">Assigned: {detail.stats.totalAssigned}</span>
                <span className="badge badge-success">Submitted: {detail.stats.submittedCount} ({detail.stats.submissionPct}%)</span>
                <span className="badge badge-danger">Not Submitted: {detail.stats.notSubmittedCount}</span>
              </div>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter submission status">
                <option value="all">All Statuses</option>
                <option value="Submitted">Submitted</option>
                <option value="Not Submitted">Not Submitted</option>
                <option value="Late Submitted">Late Submitted</option>
                <option value="Reviewed">Reviewed</option>
                <option value="Marks Published">Marks Published</option>
              </select>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Student Name</th><th>Register Number</th><th>Status</th><th>Answer PDF</th></tr>
                </thead>
                <tbody>
                  {filteredRows.map((r) => (
                    <tr key={r.studentId}>
                      <td><strong>{r.studentName}</strong></td>
                      <td>{r.studentId}</td>
                      <td><span className={`badge ${STATUS_BADGE[r.status] || "badge-warn"}`}>{r.status}</span></td>
                      <td>
                        {r.hasPdf ? (
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button type="button" className="btn-soft" onClick={() => handleViewPdf(detail.test._id, r, false)}>
                              <Eye size={13} /> View PDF
                            </button>
                            <button type="button" className="btn-soft" onClick={() => handleViewPdf(detail.test._id, r, true)}>
                              <Download size={13} /> Download
                            </button>
                          </div>
                        ) : (
                          <span style={{ color: "#991b1b", fontSize: 12 }}>Not Available</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>

      {/* Protected PDF Viewer Modal */}
      <Modal
        open={pdfViewer.open}
        title={pdfViewer.title}
        onClose={() => {
          if (pdfViewer.url) URL.revokeObjectURL(pdfViewer.url);
          setPdfViewer({ open: false, title: "", url: "" });
        }}
      >
        {pdfViewer.url && (
          <iframe
            src={pdfViewer.url}
            title={pdfViewer.title}
            style={{ width: "100%", height: "70vh", border: "1px solid rgba(52,69,53,0.16)", borderRadius: 12 }}
          />
        )}
      </Modal>
    </div>
  );
}
