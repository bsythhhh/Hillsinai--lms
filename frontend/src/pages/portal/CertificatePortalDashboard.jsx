import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import QRCode from "qrcode";
import {
  Award,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PlusCircle,
  Search,
  Send,
  X,
  XCircle
} from "lucide-react";
import { api } from "../../services/api";
import KpiCard from "../../components/KpiCard";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";
import ToastContainer from "../../components/Toast";
import "../../styles/dashboard.css";

const STATUS_BADGE = {
  Draft: "badge-sage",
  PENDING_APPROVAL: "badge-warn",
  "Pending Approval": "badge-warn",
  "Changes Requested": "badge-warn",
  Approved: "badge-info",
  Rejected: "badge-danger",
  Published: "badge-success",
  Revoked: "badge-danger"
};

export default function CertificatePortalDashboard() {
  const navigate = useNavigate();
  const [issuer, setIssuer] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("hillsinai_issuer_user") || "null");
    } catch {
      return null;
    }
  });
  const [tab, setTab] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  // First-login mandatory password change
  const [pwdForm, setPwdForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [changingPwd, setChangingPwd] = useState(false);

  // Certificates & Stats
  const [certs, setCerts] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, published: 0 });
  const [loading, setLoading] = useState(true);

  // Student search & Issue form
  const [studentQuery, setStudentQuery] = useState("");
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "Certificate of Excellence",
    certificateType: "Course Completion",
    courseName: "Work Integrated BCA",
    description: "Has successfully demonstrated outstanding academic dedication and completed all programme milestones.",
    issueDate: new Date().toISOString().slice(0, 10),
    validUntil: "",
    templateId: "classic-green"
  });
  const [previewQr, setPreviewQr] = useState("");
  const [pdfViewer, setPdfViewer] = useState({ open: false, title: "", url: "", fileName: "" });

  const showToast = (message, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts((p) => [...p, { id, message, type }]);
    setTimeout(() => setToasts((p) => p.filter((t) => t.id !== id)), 3200);
  };

  useEffect(() => {
    const token = localStorage.getItem("hillsinai_jwt_token");
    if (!token || !issuer || issuer.role !== "issuer") {
      navigate("/certificate-portal/login", { replace: true });
    }
  }, [issuer, navigate]);

  const loadData = async () => {
    if (!issuer || issuer.mustChangePassword) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [cRes, sRes] = await Promise.all([
        api.issuerListCertificates("all"),
        api.issuerSearchStudents("")
      ]);
      setCerts(cRes.data || []);
      setStats(cRes.stats || { total: 0, pending: 0, approved: 0, rejected: 0, published: 0 });
      setStudents(sRes.data || []);
    } catch (err) {
      if (err?.response?.data?.code === "PASSWORD_CHANGE_REQUIRED") {
        setIssuer((p) => ({ ...p, mustChangePassword: true }));
      } else {
        showToast(err.message || "Failed to load certificates", "error");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [issuer?.mustChangePassword]);

  useEffect(() => {
    QRCode.toDataURL("https://hillsinai-lms.vercel.app/verify-certificate/PREVIEW", { width: 120, margin: 1 })
      .then(setPreviewQr)
      .catch(() => {});
  }, []);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      return showToast("Passwords do not match", "error");
    }
    setChangingPwd(true);
    try {
      const res = await api.issuerChangePassword({
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword
      });
      localStorage.setItem("hillsinai_issuer_user", JSON.stringify(res.user));
      setIssuer(res.user);
      showToast("Initial password updated! Welcome to the Certificate Issuing Portal.");
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Password update failed", "error");
    } finally {
      setChangingPwd(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("hillsinai_jwt_token");
    localStorage.removeItem("hillsinai_issuer_user");
    localStorage.removeItem("hillsinai_user");
    navigate("/certificate-portal/login", { replace: true });
  };

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q) ||
        (s.dept || "").toLowerCase().includes(q)
    );
  }, [students, studentQuery]);

  const handleSaveCertificate = async (submitForApproval) => {
    if (saving) return;
    if (!selectedStudent) return showToast("Please search and select a student first", "error");
    setSaving(true);
    try {
      if (editingId) {
        await api.issuerUpdateCertificate(editingId, form);
        if (submitForApproval) {
          await api.issuerSubmitCertificate(editingId);
          showToast("Certificate updated & submitted for Coordinator approval!");
        } else {
          showToast("Certificate draft updated");
        }
      } else {
        await api.issuerCreateCertificate({
          studentId: selectedStudent.studentId,
          ...form,
          submitForApproval
        });
        showToast(submitForApproval ? "Certificate submitted for Coordinator approval!" : "Certificate saved as draft");
      }
      setEditingId(null);
      setSelectedStudent(null);
      setTab(submitForApproval ? "pending" : "history");
      loadData();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Failed to save certificate", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleEditCert = (cert) => {
    setEditingId(cert._id);
    setSelectedStudent({
      studentId: cert.studentId,
      name: cert.studentName,
      dept: cert.dept,
      year: cert.year
    });
    setForm({
      title: cert.title,
      certificateType: cert.certificateType,
      courseName: cert.courseName,
      description: cert.description,
      issueDate: cert.issueDate,
      validUntil: cert.validUntil || "",
      templateId: cert.templateId || "classic-green"
    });
    setTab("issue");
  };

  const handleOpenPdf = async (cert, download = false) => {
    try {
      const rawBlob = await api.getCertificatePdfBlob(cert._id, download);
      const pdfBlob = rawBlob.type === "application/pdf" ? rawBlob : new Blob([rawBlob], { type: "application/pdf" });
      const url = URL.createObjectURL(pdfBlob);
      if (download) {
        const a = document.createElement("a");
        a.href = url;
        a.download = `${cert.certificateId}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      } else {
        setPdfViewer({ open: true, title: `${cert.certificateId} — ${cert.studentName}`, url, fileName: `${cert.certificateId}.pdf` });
      }
    } catch (err) {
      showToast(err.message || "Could not open certificate PDF", "error");
    }
  };

  const handlePublish = async (cert) => {
    try {
      await api.issuerPublishCertificate(cert._id);
      showToast(`Certificate ${cert.certificateId} published to ${cert.studentName}'s Student Portal!`);
      loadData();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Publish failed", "error");
    }
  };

  const handleResubmit = async (cert) => {
    try {
      await api.issuerSubmitCertificate(cert._id);
      showToast("Resubmitted for Coordinator approval!");
      loadData();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Resubmit failed", "error");
    }
  };

  const visibleCerts = useMemo(() => {
    if (tab === "pending") return certs.filter((c) => ["PENDING_APPROVAL", "Pending Approval", "Changes Requested"].includes(c.status));
    if (tab === "approved") return certs.filter((c) => ["Approved", "Published"].includes(c.status));
    if (tab === "rejected") return certs.filter((c) => c.status === "Rejected");
    return certs;
  }, [certs, tab]);

  if (!issuer) return null;

  return (
    <div className="dash-app">
      <div className={`sidebar-backdrop ${sidebarOpen ? "is-open" : ""}`} onClick={() => setSidebarOpen(false)} />

      <aside className={`sidebar ${sidebarOpen ? "is-open" : ""}`}>
        <div className="sidebar-brand">
          <img src="/images/logo.png" alt="Hillsinai logo" />
          <div className="sidebar-brand-text">
            <h2>HILLSINAI</h2>
            <span>Certificate Portal</span>
          </div>
          <button type="button" className="icon-btn mobile-only" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>

        <div className="sidebar-user">
          <div className="user-avatar">CI</div>
          <div className="user-meta">
            <strong>{issuer.name}</strong>
            <span className="role-badge">ISSUER</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {[
            { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
            { id: "issue", label: "Issue New Certificate", icon: PlusCircle },
            { id: "history", label: "Certificate History", icon: History },
            { id: "pending", label: "Pending Approval", icon: Clock },
            { id: "approved", label: "Approved Certificates", icon: FileCheck2 },
            { id: "rejected", label: "Rejected Certificates", icon: XCircle }
          ].map((item) => {
            const IconComp = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${tab === item.id ? "is-active" : ""}`}
                onClick={() => {
                  if (item.id === "issue" && tab !== "issue") {
                    setEditingId(null);
                  }
                  setTab(item.id);
                  setSidebarOpen(false);
                }}
              >
                <IconComp size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="sidebar-action danger" onClick={handleLogout}>
            <LogOut size={17} /> <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="dash-main">
        <header className="dash-topbar">
          <div className="topbar-left">
            <button type="button" className="icon-btn mobile-only topbar-menu-btn" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
              <Menu size={20} />
            </button>
            <div className="topbar-title-wrap">
              <h1>Hillsinai Certificate Issuing Portal</h1>
              <p>{issuer.campusId} · Coordinator-Verified Credentialing</p>
            </div>
          </div>
        </header>

        <main className="dash-content">
          {issuer.mustChangePassword ? (
            <div className="card-box" style={{ maxWidth: 480, margin: "24px auto" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <Lock size={20} color="#344535" />
                <h3>Change Initial Password Required</h3>
              </div>
              <p style={{ fontSize: 13, color: "#5b705d", marginBottom: 14 }}>
                For institutional security, you must change the initial password before issuing or submitting certificates.
              </p>
              <form className="modal-form" onSubmit={handlePasswordChange}>
                <div>
                  <label>Current Initial Password</label>
                  <input type="password" value={pwdForm.currentPassword} onChange={(e) => setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))} required />
                </div>
                <div>
                  <label>New Password (min 8 characters)</label>
                  <input type="password" minLength={8} value={pwdForm.newPassword} onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))} required />
                </div>
                <div>
                  <label>Confirm New Password</label>
                  <input type="password" minLength={8} value={pwdForm.confirmPassword} onChange={(e) => setPwdForm((p) => ({ ...p, confirmPassword: e.target.value }))} required />
                </div>
                <button type="submit" className="btn-primary btn-full" disabled={changingPwd}>
                  {changingPwd ? "Updating..." : "Update Password & Unlock Portal"}
                </button>
              </form>
            </div>
          ) : tab === "dashboard" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div className="kpi-grid">
                <KpiCard label="Total Certificates" value={stats.total} subtext="All created records" iconComponent={Award} />
                <KpiCard label="Pending Approvals" value={stats.pending} subtext="Awaiting Coordinator" iconComponent={Clock} />
                <KpiCard label="Approved" value={stats.approved} subtext="Ready to publish" iconComponent={CheckCircle2} />
                <KpiCard label="Published" value={stats.published} subtext="Live in Student Portal" iconComponent={FileCheck2} />
              </div>
              <div className="card-box">
                <div className="card-box-head">
                  <div><h3>Quick Actions</h3><p>Prepare individual student certificates and route for Coordinator approval</p></div>
                  <button type="button" className="btn-primary" onClick={() => setTab("issue")}>+ Issue New Certificate</button>
                </div>
                <p style={{ fontSize: 13.5, color: "#4a5d4c" }}>
                  Rejected certificates: <strong>{stats.rejected}</strong> · Changes requested: <strong>{stats.changesRequested || 0}</strong>
                </p>
              </div>
            </div>
          ) : tab === "issue" ? (
            <div className="overview-grid">
              <div className="card-box">
                <h3 style={{ marginBottom: 12 }}>{editingId ? "Edit Certificate" : "Issue New Certificate"}</h3>
                {!editingId && (
                  <div style={{ marginBottom: 14 }}>
                    <label style={{ fontSize: 12.5, fontWeight: 600 }}>1. Search &amp; Select Student (Live LMS Database)</label>
                    <div className="search-box" style={{ marginTop: 6 }}>
                      <Search size={15} />
                      <input value={studentQuery} onChange={(e) => setStudentQuery(e.target.value)} placeholder="Search by name, register no, or dept..." />
                    </div>
                    <div style={{ maxHeight: 150, overflowY: "auto", marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
                      {filteredStudents.map((st) => (
                        <button
                          key={st.studentId}
                          type="button"
                          onClick={() => setSelectedStudent(st)}
                          className={selectedStudent?.studentId === st.studentId ? "btn-primary" : "btn-soft"}
                          style={{ justifyContent: "space-between", display: "flex", textAlign: "left" }}
                        >
                          <span><strong>{st.name}</strong> ({st.studentId})</span>
                          <span>{st.year} · {st.dept}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {selectedStudent && (
                  <div className="att-mini-stats" style={{ marginBottom: 12 }}>
                    <span className="att-mini-pill">Student: {selectedStudent.name}</span>
                    <span className="att-mini-pill">Reg No: {selectedStudent.studentId}</span>
                    <span className="att-mini-pill">{selectedStudent.year} · {selectedStudent.dept}</span>
                  </div>
                )}

                <div className="modal-form">
                  <div className="modal-form-row">
                    <div>
                      <label>Certificate Title</label>
                      <input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} required />
                    </div>
                    <div>
                      <label>Certificate Type</label>
                      <select value={form.certificateType} onChange={(e) => setForm((p) => ({ ...p, certificateType: e.target.value }))}>
                        <option value="Course Completion">Course Completion</option>
                        <option value="Academic Excellence">Academic Excellence</option>
                        <option value="OJT Completion">OJT Completion</option>
                        <option value="Workshop & Seminar">Workshop &amp; Seminar</option>
                        <option value="Merit Award">Merit Award</option>
                      </select>
                    </div>
                  </div>
                  <div className="modal-form-row">
                    <div>
                      <label>Course / Programme Name</label>
                      <input value={form.courseName} onChange={(e) => setForm((p) => ({ ...p, courseName: e.target.value }))} required />
                    </div>
                    <div>
                      <label>Template Design</label>
                      <select value={form.templateId} onChange={(e) => setForm((p) => ({ ...p, templateId: e.target.value }))}>
                        <option value="classic-green">Classic Hillsinai Green</option>
                        <option value="royal-gold">Royal Gold</option>
                        <option value="modern-minimal">Modern Minimal</option>
                      </select>
                    </div>
                  </div>
                  <div className="modal-form-row">
                    <div>
                      <label>Issue Date</label>
                      <input type="date" value={form.issueDate} onChange={(e) => setForm((p) => ({ ...p, issueDate: e.target.value }))} required />
                    </div>
                    <div>
                      <label>Valid Until (Optional)</label>
                      <input type="date" value={form.validUntil} onChange={(e) => setForm((p) => ({ ...p, validUntil: e.target.value }))} />
                    </div>
                  </div>
                  <div>
                    <label>Achievement / Completion Description</label>
                    <textarea rows={3} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} required />
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button type="button" className="btn-soft" style={{ flex: 1 }} disabled={saving} onClick={() => handleSaveCertificate(false)}>
                      Save as Draft
                    </button>
                    <button type="button" className="btn-primary" style={{ flex: 1 }} disabled={saving} onClick={() => handleSaveCertificate(true)}>
                      <Send size={14} /> {saving ? "Submitting..." : "Submit for Coordinator Approval"}
                    </button>
                  </div>
                </div>
              </div>

              {/* Live Certificate Design Preview */}
              <div className="card-box">
                <h3 style={{ marginBottom: 12 }}>Live Certificate Preview</h3>
                <div
                  style={{
                    border: `4px double ${form.templateId === "royal-gold" ? "#ca8a04" : "#344535"}`,
                    borderRadius: 14,
                    padding: 22,
                    background: form.templateId === "royal-gold" ? "#fffdf5" : "#f9fbf7",
                    textAlign: "center",
                    display: "flex",
                    flexDirection: "column",
                    gap: 10
                  }}
                >
                  <img src="/images/logo.png" alt="Hillsinai" style={{ width: 46, height: 46, margin: "0 auto" }} />
                  <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.4, color: "#344535" }}>HILLSINAI FINISHING SCHOOL &amp; SMART CAMPUS</span>
                  <h2 style={{ fontSize: 22, color: "#1b261d" }}>{form.title || "Certificate Title"}</h2>
                  <span className="badge badge-sage" style={{ alignSelf: "center" }}>{form.certificateType}</span>
                  <p style={{ fontSize: 12, color: "#5b705d" }}>THIS IS PROUDLY PRESENTED TO</p>
                  <h3 style={{ fontSize: 22, color: "#1b261d" }}>{selectedStudent ? selectedStudent.name : "Select a Student"}</h3>
                  {selectedStudent && (
                    <p style={{ fontSize: 12, color: "#4a5d4c" }}>
                      Reg No: {selectedStudent.studentId} · {selectedStudent.dept} · {selectedStudent.year}
                    </p>
                  )}
                  <strong style={{ fontSize: 14, color: "#344535" }}>{form.courseName}</strong>
                  <p style={{ fontSize: 12.5, color: "#4a5d4c" }}>{form.description}</p>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, paddingTop: 10, borderTop: "1px solid rgba(52,69,53,0.14)", fontSize: 11 }}>
                    <span>Issue Date: {form.issueDate}</span>
                    {previewQr && <img src={previewQr} alt="QR" style={{ width: 54, height: 54 }} />}
                    <span>Pending Coordinator Approval</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="card-box">
              <div className="card-box-head">
                <div><h3>Certificate Records ({visibleCerts.length})</h3><p>Track submissions, Coordinator feedback, PDFs, and publication status</p></div>
              </div>
              {loading ? <p>Loading certificates...</p> : visibleCerts.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Cert ID</th><th>Student</th><th>Title &amp; Type</th><th>Issue Date</th><th>Status</th><th>Remarks</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                      {visibleCerts.map((c) => (
                        <tr key={c._id}>
                          <td><strong>{c.certificateId}</strong></td>
                          <td><strong>{c.studentName}</strong><div>{c.studentId} · {c.year}</div></td>
                          <td>{c.title}<div><small>{c.certificateType}</small></div></td>
                          <td>{c.issueDate}</td>
                          <td><span className={`badge ${STATUS_BADGE[c.status] || "badge-sage"}`}>{c.status}</span></td>
                          <td>{c.rejectionRemarks || c.changeRequestRemarks || "—"}</td>
                          <td>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <button type="button" className="btn-soft" onClick={() => handleOpenPdf(c, false)}><Eye size={13} /> PDF</button>
                              <button type="button" className="btn-soft" onClick={() => handleOpenPdf(c, true)}><Download size={13} /></button>
                              {["Draft", "Rejected", "Changes Requested"].includes(c.status) && (
                                <>
                                  <button type="button" className="btn-soft" onClick={() => handleEditCert(c)}><Edit3 size={13} /> Edit</button>
                                  <button type="button" className="btn-primary" onClick={() => handleResubmit(c)}>Submit</button>
                                </>
                              )}
                              {c.status === "Approved" && (
                                <button type="button" className="btn-primary" onClick={() => handlePublish(c)}>Publish</button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState icon={Award} title="No certificates in this category" description="Use Issue New Certificate to create and submit student certificates." />
              )}
            </div>
          )}
        </main>
      </div>

      <Modal open={pdfViewer.open} title={pdfViewer.title} onClose={() => { if (pdfViewer.url) URL.revokeObjectURL(pdfViewer.url); setPdfViewer({ open: false, title: "", url: "", fileName: "" }); }}>
        {pdfViewer.url && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <a href={pdfViewer.url} target="_blank" rel="noreferrer" className="btn-soft">Open in New Tab</a>
              <a href={pdfViewer.url} download={pdfViewer.fileName} className="btn-primary">Download PDF</a>
            </div>
            <iframe src={pdfViewer.url} title={pdfViewer.title} style={{ width: "100%", height: "66vh", border: "1px solid rgba(52,69,53,0.16)", borderRadius: 12 }} />
          </div>
        )}
      </Modal>

      <ToastContainer toasts={toasts} />
    </div>
  );
}
