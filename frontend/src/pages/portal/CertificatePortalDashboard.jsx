import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import QRCode from "qrcode";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  FolderPlus,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PlusCircle,
  Search,
  Send,
  Trash2,
  X,
  XCircle
} from "lucide-react";
import { api } from "../../services/api";
import KpiCard from "../../components/KpiCard";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";
import ToastContainer from "../../components/Toast";
import CertificateTemplatePreview from "../../components/CertificateTemplatePreview";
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

const YEAR_OPTIONS = ["All", "1st Year", "2nd Year", "3rd Year"];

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

  // Certificates, Programs & Stats
  const [certs, setCerts] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, published: 0 });
  const [loading, setLoading] = useState(true);

  // Program Creation & Selection
  const [showAddProgram, setShowAddProgram] = useState(false);
  const [creatingProgram, setCreatingProgram] = useState(false);
  const [selectedProgram, setSelectedProgram] = useState(null);
  const [programViewMode, setProgramViewMode] = useState("list"); // "list" | "add"
  const [previewCertModal, setPreviewCertModal] = useState(null);
  const [programForm, setProgramForm] = useState({
    name: "",
    certificateType: "Course Completion",
    defaultTitle: "Certificate of Excellence",
    templateId: "classic-green",
    description: "Has successfully demonstrated outstanding academic dedication and completed all programme milestones."
  });

  // Recipient search (Students by Year OR Teachers) & Issue form
  const [recipientType, setRecipientType] = useState("student"); // "student" | "teacher"
  const [selectedYear, setSelectedYear] = useState("All");
  const [studentQuery, setStudentQuery] = useState("");
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "Certificate of Excellence",
    certificateType: "Course Completion",
    courseName: "",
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
      navigate("/portal/login", { replace: true });
    }
  }, [issuer, navigate]);

  const loadData = async () => {
    if (!issuer) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [cRes, sRes, tRes, pRes] = await Promise.all([
        api.issuerListCertificates("all"),
        api.issuerSearchStudents("", "", "student"),
        api.issuerSearchStudents("", "", "teacher"),
        api.issuerListPrograms()
      ]);
      setCerts(cRes.data || []);
      setStats(cRes.stats || { total: 0, pending: 0, approved: 0, rejected: 0, published: 0 });
      setStudents(sRes.data || []);
      setTeachers(tRes.data || []);
      setPrograms(pRes.data || []);
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Failed to load portal data", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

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
    navigate("/portal/login", { replace: true });
  };

  const handleCreateProgram = async (e) => {
    e.preventDefault();
    if (!programForm.name.trim()) {
      return showToast("Please enter a program name", "error");
    }
    setCreatingProgram(true);
    try {
      const res = await api.issuerCreateProgram(programForm);
      const created = res.data;
      setPrograms((prev) => [created, ...prev]);
      setProgramForm({
        name: "",
        certificateType: "Course Completion",
        defaultTitle: "Certificate of Excellence",
        templateId: "classic-green",
        description: "Has successfully demonstrated outstanding academic dedication and completed all programme milestones."
      });
      setShowAddProgram(false);
      showToast(`Program "${created.name}" added! Click "Add Certificate" to issue certificates under it.`);
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Failed to add program", "error");
    } finally {
      setCreatingProgram(false);
    }
  };

  const handleDeleteProgram = async (prog) => {
    try {
      await api.issuerDeleteProgram(prog._id);
      setPrograms((prev) => prev.filter((p) => p._id !== prog._id));
      if (selectedProgram?._id === prog._id) setSelectedProgram(null);
      showToast(`Program "${prog.name}" removed.`);
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Failed to delete program", "error");
    }
  };

  const openProgramSection = (prog) => {
    setSelectedProgram(prog);
    setProgramViewMode("list");
    setEditingId(null);
    setSelectedStudent(null);
    setTab("issue");
  };

  const openAddCertificateForProgram = (prog) => {
    setSelectedProgram(prog);
    setProgramViewMode("add");
    setEditingId(null);
    setSelectedStudent(null);
    setForm({
      title: prog.defaultTitle || "Certificate of Excellence",
      certificateType: prog.certificateType || "Course Completion",
      courseName: prog.name,
      description: prog.description || "Has successfully demonstrated outstanding academic dedication and completed all programme milestones.",
      issueDate: new Date().toISOString().slice(0, 10),
      validUntil: "",
      templateId: prog.templateId || "classic-green"
    });
    setTab("issue");
  };

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    const list = recipientType === "teacher" ? teachers : students;
    return list.filter((s) => {
      const matchesYear = recipientType === "teacher" || selectedYear === "All" || s.year === selectedYear;
      const matchesQuery =
        !q ||
        (s.name || "").toLowerCase().includes(q) ||
        (s.studentId || "").toLowerCase().includes(q) ||
        (s.dept || "").toLowerCase().includes(q);
      return matchesYear && matchesQuery;
    });
  }, [recipientType, teachers, students, selectedYear, studentQuery]);

  const handleSaveCertificate = async (submitForApproval) => {
    if (saving) return;
    if (!selectedStudent) return showToast("Please choose a registered student from the LMS list", "error");
    if (!form.courseName.trim()) return showToast("Program / Course name is required", "error");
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
          recipientRole: selectedStudent.recipientRole || recipientType,
          programId: selectedProgram?._id || null,
          programName: selectedProgram?.name || form.courseName,
          ...form,
          submitForApproval
        });
        showToast(submitForApproval ? "Certificate submitted to Coordinator with Program details!" : "Certificate saved as draft");
      }
      setEditingId(null);
      setSelectedStudent(null);
      if (selectedProgram) {
        setProgramViewMode("list");
      } else {
        setTab(submitForApproval ? "pending" : "history");
      }
      loadData();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Failed to save certificate", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleEditCert = (cert) => {
    setEditingId(cert._id);
    setSelectedProgram({ _id: cert.programId || null, name: cert.programName || cert.courseName });
    setProgramViewMode("add");
    setSelectedStudent({
      studentId: cert.studentId,
      name: cert.studentName,
      dept: cert.dept,
      year: cert.year
    });
    setForm({
      title: cert.title,
      certificateType: cert.certificateType,
      courseName: cert.programName || cert.courseName,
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

  const handleDeleteCertificate = async (cert) => {
    if (!window.confirm(`Delete certificate ${cert.certificateId} for ${cert.studentName}?`)) return;
    try {
      await api.issuerDeleteCertificate(cert._id);
      showToast(`Certificate ${cert.certificateId} deleted.`);
      loadData();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Delete failed", "error");
    }
  };

  const programCerts = useMemo(() => {
    if (!selectedProgram) return [];
    return certs.filter(
      (c) =>
        (selectedProgram._id && c.programId === selectedProgram._id) ||
        (c.programName || c.courseName || "").toLowerCase() === (selectedProgram.name || "").toLowerCase()
    );
  }, [certs, selectedProgram]);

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
            { id: "issue", label: "Programs & Certificates", icon: PlusCircle },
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
              <p>{issuer.campusId} · Program-Wise Credentialing &amp; Coordinator Verification</p>
            </div>
          </div>
        </header>

        <main className="dash-content">
          {tab === "dashboard" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div className="kpi-grid">
                <KpiCard label="Total Certificates" value={stats.total} subtext="All created records" iconComponent={Award} />
                <KpiCard label="Pending Approvals" value={stats.pending} subtext="Awaiting Coordinator" iconComponent={Clock} />
                <KpiCard label="Approved" value={stats.approved} subtext="Ready to publish" iconComponent={CheckCircle2} />
                <KpiCard label="Published" value={stats.published} subtext="Live in Student Portal" iconComponent={FileCheck2} />
              </div>
              <div className="card-box">
                <div className="card-box-head">
                  <div>
                    <h3>Programs &amp; Certificate Issuance</h3>
                    <p>First add a Program, then click Add Certificate inside that Program to issue and send to Coordinator</p>
                  </div>
                  <button type="button" className="btn-primary" onClick={() => { setSelectedProgram(null); setTab("issue"); }}>
                    + Manage Programs &amp; Issue
                  </button>
                </div>
                <p style={{ fontSize: 13.5, color: "#4a5d4c" }}>
                  Active Programs: <strong>{programs.length}</strong> · Registered LMS Students: <strong>{students.length}</strong> · Rejected: <strong>{stats.rejected}</strong>
                </p>
              </div>
            </div>
          ) : tab === "issue" && !selectedProgram && !editingId ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div className="card-box">
                <div className="card-box-head" style={{ marginBottom: showAddProgram ? 16 : 0 }}>
                  <div>
                    <h3>Step 1: Certificate Programs</h3>
                    <p>Create a program first, then click <strong>Add Certificate</strong> inside the program to select a student and submit to Coordinator.</p>
                  </div>
                  <button type="button" className="btn-primary" onClick={() => setShowAddProgram((s) => !s)}>
                    <FolderPlus size={15} /> <span>{showAddProgram ? "Close Form" : "+ Add Program"}</span>
                  </button>
                </div>

                {showAddProgram && (
                  <form className="modal-form" onSubmit={handleCreateProgram} style={{ paddingTop: 14, borderTop: "1px solid #e6ece2" }}>
                    <div className="modal-form-row">
                      <div>
                        <label>Program Name *</label>
                        <input
                          value={programForm.name}
                          onChange={(e) => setProgramForm((p) => ({ ...p, name: e.target.value }))}
                          placeholder="e.g. Work Integrated BCA / Full Stack Bootcamp"
                          required
                        />
                      </div>
                      <div>
                        <label>Certificate Type</label>
                        <select
                          value={programForm.certificateType}
                          onChange={(e) => setProgramForm((p) => ({ ...p, certificateType: e.target.value }))}
                        >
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
                        <label>Default Certificate Title</label>
                        <input
                          value={programForm.defaultTitle}
                          onChange={(e) => setProgramForm((p) => ({ ...p, defaultTitle: e.target.value }))}
                          placeholder="Certificate of Excellence"
                        />
                      </div>
                      <div>
                        <label>Default Template</label>
                        <select
                          value={programForm.templateId}
                          onChange={(e) => setProgramForm((p) => ({ ...p, templateId: e.target.value }))}
                        >
                          <option value="classic-green">Classic Hillsinai Green</option>
                          <option value="royal-gold">Royal Gold</option>
                          <option value="modern-minimal">Modern Minimal</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label>Default Achievement Description</label>
                      <textarea
                        rows={2}
                        value={programForm.description}
                        onChange={(e) => setProgramForm((p) => ({ ...p, description: e.target.value }))}
                      />
                    </div>
                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                      <button type="button" className="btn-soft" onClick={() => setShowAddProgram(false)}>Cancel</button>
                      <button type="submit" className="btn-primary" disabled={creatingProgram}>
                        {creatingProgram ? "Saving Program..." : "Save Program"}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {programs.length === 0 ? (
                <div className="card-box">
                  <EmptyState
                    iconComponent={FolderPlus}
                    title="No Programs Created Yet"
                    description="Click '+ Add Program' above to create your first program, then add certificates under it."
                  />
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
                  {programs.map((prog) => {
                    const progCount = certs.filter((c) => c.programId === prog._id || c.programName === prog.name).length;
                    return (
                      <div
                        key={prog._id}
                        className="card-box"
                        style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 12, cursor: "pointer" }}
                        onClick={() => openProgramSection(prog)}
                      >
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                            <span className="badge badge-sage">{prog.certificateType}</span>
                            <span style={{ fontSize: 12, color: "#5b705d" }}>{progCount} certificates</span>
                          </div>
                          <strong style={{ fontSize: 16, color: "#141e14" }}>{prog.name}</strong>
                          <div style={{ fontSize: 12.5, color: "#4a5d4c" }}>Title: {prog.defaultTitle}</div>
                        </div>
                        <div style={{ display: "flex", gap: 8, paddingTop: 10, borderTop: "1px solid #eef2ec" }} onClick={(e) => e.stopPropagation()}>
                          <button type="button" className="btn-soft" onClick={() => openProgramSection(prog)}>
                            <Eye size={14} /> <span>View Certificates</span>
                          </button>
                          <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={() => openAddCertificateForProgram(prog)}>
                            <PlusCircle size={14} /> <span>Add Certificate</span>
                          </button>
                          <button type="button" className="btn-soft" onClick={() => handleDeleteProgram(prog)} aria-label="Delete program">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : tab === "issue" && programViewMode === "list" && !editingId ? (
            <div className="card-box">
              <div className="card-box-head">
                <div>
                  <h3>{selectedProgram?.name} — Certificates ({programCerts.length})</h3>
                  <p>{selectedProgram?.certificateType} · Listed certificates under this program</p>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" className="btn-soft" onClick={() => setSelectedProgram(null)}>
                    <ArrowLeft size={14} /> <span>Back to Programs</span>
                  </button>
                  <button type="button" className="btn-primary" onClick={() => openAddCertificateForProgram(selectedProgram)}>
                    <PlusCircle size={14} /> <span>Add Certificate</span>
                  </button>
                </div>
              </div>

              {programCerts.length === 0 ? (
                <EmptyState
                  iconComponent={Award}
                  title={`No certificates issued for ${selectedProgram?.name} yet`}
                  description="Click '+ Add Certificate' above to select a student by year and submit a certificate for Coordinator approval."
                />
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Cert ID</th><th>Student</th><th>Title &amp; Type</th><th>Issue Date</th><th>Status</th><th>Remarks</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                      {programCerts.map((c) => (
                        <tr key={c._id}>
                          <td><strong>{c.certificateId}</strong></td>
                          <td><strong>{c.studentName}</strong><div>{c.studentId} · {c.year}</div></td>
                          <td>{c.title}<div><small>{c.certificateType}</small></div></td>
                          <td>{c.issueDate}</td>
                          <td><span className={`badge ${STATUS_BADGE[c.status] || "badge-sage"}`}>{c.status === "PENDING_APPROVAL" ? "Pending Approval" : c.status}</span></td>
                          <td>{c.rejectionRemarks || c.changeRequestRemarks || "—"}</td>
                          <td>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <button type="button" className="btn-soft" onClick={() => setPreviewCertModal(c)}><Eye size={13} /> Preview</button>
                              <button type="button" className="btn-soft" onClick={() => handleOpenPdf(c, true)}><Download size={13} /> PDF</button>
                              {["Draft", "Rejected", "Changes Requested"].includes(c.status) && (
                                <>
                                  <button type="button" className="btn-soft" onClick={() => handleEditCert(c)}><Edit3 size={13} /> Edit</button>
                                  <button type="button" className="btn-primary" onClick={() => handleResubmit(c)}>Submit</button>
                                </>
                              )}
                              {c.status === "Approved" && (
                                <button type="button" className="btn-primary" onClick={() => handlePublish(c)}>Publish</button>
                              )}
                              <button type="button" className="btn-danger" onClick={() => handleDeleteCertificate(c)} aria-label="Delete certificate">
                                <Trash2 size={13} /> Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : tab === "issue" ? (
            <div className="overview-grid">
              <div className="card-box">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
                  <div>
                    <h3 style={{ margin: 0 }}>{editingId ? "Edit Certificate" : `Add Certificate — ${selectedProgram?.name}`}</h3>
                    <p style={{ fontSize: 12.5, color: "#5b705d", margin: "4px 0 0" }}>
                      Choose a year, pick a registered LMS student, and submit to Coordinator with this program.
                    </p>
                  </div>
                  {!editingId && (
                    <button type="button" className="btn-soft" onClick={() => setSelectedProgram(null)}>
                      <ArrowLeft size={14} /> <span>Back to Programs</span>
                    </button>
                  )}
                </div>

                {!editingId && (
                  <div style={{ marginBottom: 16, padding: 12, borderRadius: 12, background: "#f7f9f5", border: "1px solid #dfe6dc" }}>
                    <label style={{ fontSize: 12.5, fontWeight: 700, color: "#1b261d", display: "block", marginBottom: 8 }}>
                      1. Select Recipient Type, Year &amp; Registered {recipientType === "teacher" ? "Teacher" : "Student"} ({filteredStudents.length} shown)
                    </label>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                      <button
                        type="button"
                        onClick={() => { setRecipientType("student"); setSelectedStudent(null); }}
                        className={recipientType === "student" ? "btn-primary" : "btn-soft"}
                        style={{ padding: "6px 12px", fontSize: 12 }}
                      >
                        Students ({students.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => { setRecipientType("teacher"); setSelectedStudent(null); }}
                        className={recipientType === "teacher" ? "btn-primary" : "btn-soft"}
                        style={{ padding: "6px 12px", fontSize: 12 }}
                      >
                        Teachers ({teachers.length})
                      </button>
                    </div>

                    {recipientType === "student" && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                        {YEAR_OPTIONS.map((yr) => (
                          <button
                            key={yr}
                            type="button"
                            onClick={() => setSelectedYear(yr)}
                            className={selectedYear === yr ? "btn-primary" : "btn-soft"}
                            style={{ padding: "6px 12px", fontSize: 12 }}
                          >
                            {yr === "All" ? "All Years" : yr}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="search-box" style={{ width: "100%", maxWidth: "100%", marginBottom: 10 }}>
                      <Search size={15} />
                      <input
                        style={{ width: "100%" }}
                        value={studentQuery}
                        onChange={(e) => setStudentQuery(e.target.value)}
                        placeholder="Search registered student by name, register no, or dept..."
                      />
                    </div>

                    <div style={{ maxHeight: 190, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
                      {filteredStudents.length === 0 ? (
                        <div style={{ padding: 14, textAlign: "center", fontSize: 12.5, color: "#5b705d" }}>
                          No registered students found for {selectedYear === "All" ? "this search" : selectedYear}.
                        </div>
                      ) : (
                        filteredStudents.map((st) => (
                          <button
                            key={st.studentId}
                            type="button"
                            onClick={() => setSelectedStudent(st)}
                            className={selectedStudent?.studentId === st.studentId ? "btn-primary" : "btn-soft"}
                            style={{ justifyContent: "space-between", display: "flex", textAlign: "left", width: "100%" }}
                          >
                            <span><strong>{st.name}</strong> ({st.studentId})</span>
                            <span>{st.year} · {st.dept}</span>
                          </button>
                        ))
                      )}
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
                      <label>Program Name</label>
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
                <CertificateTemplatePreview
                  title={form.title}
                  certificateType={form.certificateType}
                  programName={selectedProgram?.name || form.courseName}
                  studentName={selectedStudent ? selectedStudent.name : "Select a Student"}
                  studentId={selectedStudent?.studentId || ""}
                  dept={selectedStudent?.dept || ""}
                  year={selectedStudent?.year || ""}
                  description={form.description}
                  issueDate={form.issueDate}
                  signatory={issuer.name || "Authorized Signatory"}
                  templateId={form.templateId}
                  qrDataUrl={previewQr}
                />
              </div>
            </div>
          ) : (
            <div className="card-box">
              <div className="card-box-head">
                <div><h3>Certificate Records ({visibleCerts.length})</h3><p>Track programs, submissions, Coordinator feedback, PDFs, and publication status</p></div>
              </div>
              {loading ? <p>Loading certificates...</p> : visibleCerts.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Cert ID</th><th>Student</th><th>Program &amp; Title</th><th>Issue Date</th><th>Status</th><th>Remarks</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                      {visibleCerts.map((c) => (
                        <tr key={c._id}>
                          <td><strong>{c.certificateId}</strong></td>
                          <td><strong>{c.studentName}</strong><div>{c.studentId} · {c.year}</div></td>
                          <td><strong>{c.programName || c.courseName}</strong><div>{c.title} · <small>{c.certificateType}</small></div></td>
                          <td>{c.issueDate}</td>
                          <td><span className={`badge ${STATUS_BADGE[c.status] || "badge-sage"}`}>{c.status === "PENDING_APPROVAL" ? "Pending Approval" : c.status}</span></td>
                          <td>{c.rejectionRemarks || c.changeRequestRemarks || "—"}</td>
                          <td>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <button type="button" className="btn-soft" onClick={() => setPreviewCertModal(c)}><Eye size={13} /> Preview</button>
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
                              <button type="button" className="btn-danger" onClick={() => handleDeleteCertificate(c)} aria-label="Delete certificate">
                                <Trash2 size={13} /> Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState iconComponent={Award} title="No certificates in this category" description="Use Programs & Certificates to create and submit student certificates." />
              )}
            </div>
          )}
        </main>
      </div>

      <Modal open={Boolean(previewCertModal)} title={previewCertModal ? `${previewCertModal.certificateId} — ${previewCertModal.studentName}` : "Certificate Preview"} wide onClose={() => setPreviewCertModal(null)}>
        {previewCertModal && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <CertificateTemplatePreview
              title={previewCertModal.title}
              certificateType={previewCertModal.certificateType}
              programName={previewCertModal.programName || previewCertModal.courseName}
              studentName={previewCertModal.studentName}
              studentId={previewCertModal.studentId}
              dept={previewCertModal.dept}
              year={previewCertModal.year}
              description={previewCertModal.description}
              issueDate={previewCertModal.issueDate}
              certificateId={previewCertModal.certificateId}
              signatory={previewCertModal.coordinatorName || previewCertModal.issuerName}
              templateId={previewCertModal.templateId}
              qrDataUrl={previewCertModal.qrDataUrl}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="btn-soft" onClick={() => handleOpenPdf(previewCertModal, false)}>Open Raw PDF</button>
              <button type="button" className="btn-primary" onClick={() => handleOpenPdf(previewCertModal, true)}><Download size={14} /> Download PDF</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={pdfViewer.open} title={pdfViewer.title} wide onClose={() => { if (pdfViewer.url) URL.revokeObjectURL(pdfViewer.url); setPdfViewer({ open: false, title: "", url: "", fileName: "" }); }}>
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
