import React, { useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileText,
  History,
  PlusCircle,
  Search,
  Send,
  Share2,
  Trash2,
  Users
} from "lucide-react";
import { api } from "../../services/api";
import KpiCard from "../../components/KpiCard";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";

const STATUS_BADGE = {
  Draft: "badge-sage",
  Published: "badge-success",
  Closed: "badge-danger",
  Applied: "badge-sage",
  "Under Review": "badge-warn",
  Shortlisted: "badge-success",
  Rejected: "badge-danger",
  Selected: "badge-success"
};

const YEAR_OPTIONS = ["1st Year", "2nd Year", "3rd Year"];
const APP_STATUSES = ["Applied", "Under Review", "Shortlisted", "Rejected", "Selected"];

const INITIAL_FORM = {
  academicYear: "2026-2027",
  companyName: "",
  companyLogoUrl: "",
  opportunityType: "Internship",
  title: "",
  jobRole: "",
  companyDescription: "",
  jobDescription: "",
  eligibilityCriteria: "",
  requiredSkills: "",
  eligibleDepartment: "Work Integrated BCA",
  eligibleYears: ["1st Year", "2nd Year", "3rd Year"],
  salaryOrStipend: "",
  location: "",
  applicationDeadline: "",
  contactInfo: "",
  additionalInstructions: ""
};

export default function CoordinatorPlacementsPanel({ showToast }) {
  const [subTab, setSubTab] = useState("news"); // "news" | "publish" | "cvs" | "history"
  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  // Filters for Received CVs
  const [search, setSearch] = useState("");
  const [filterCompany, setFilterCompany] = useState("All");
  const [filterDept, setFilterDept] = useState("All");
  const [filterAcademicYear, setFilterAcademicYear] = useState("All");
  const [filterStatus, setFilterStatus] = useState("All");

  // Selection for multi-share
  const [selectedIds, setSelectedIds] = useState([]);
  const [shareModal, setShareModal] = useState(false);
  const [shareForm, setShareForm] = useState({
    companyName: "",
    recipientEmail: "",
    shareMethod: "Company Email",
    note: ""
  });
  const [sharing, setSharing] = useState(false);

  // CV PDF Viewer & Remarks Modal
  const [cvModal, setCvModal] = useState({ open: false, title: "", url: "", appId: "" });
  const [remarksApp, setRemarksApp] = useState(null);
  const [remarksText, setRemarksText] = useState("");
  const [remarksStatus, setRemarksStatus] = useState("Under Review");
  const [resubmitFlag, setResubmitFlag] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [oppRes, appRes] = await Promise.all([
        api.coordinatorListPlacements(),
        api.coordinatorListPlacementApplications()
      ]);
      setOpportunities(oppRes.data || []);
      setApplications(appRes.data || []);
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Failed to load placement data", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveOpportunity = async (publishStatus) => {
    if (saving) return;
    if (!form.companyName.trim() || !form.title.trim() || !form.jobRole.trim() || !form.jobDescription.trim() || !form.applicationDeadline) {
      return showToast("Company name, title, job role, description, and deadline are required", "error");
    }
    setSaving(true);
    try {
      if (editingId) {
        await api.coordinatorUpdatePlacement(editingId, form);
        if (publishStatus === "Published") {
          await api.coordinatorTogglePlacementPublish(editingId, "Published");
        }
        showToast("Announcement updated successfully");
      } else {
        await api.coordinatorCreatePlacement({ ...form, status: publishStatus });
        showToast(publishStatus === "Published" ? "Announcement published to eligible students!" : "Saved as draft");
      }
      setEditingId(null);
      setForm(INITIAL_FORM);
      setSubTab("news");
      loadAll();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Failed to save announcement", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleEditOpportunity = (opp) => {
    setEditingId(opp._id);
    setForm({
      academicYear: opp.academicYear || "2026-2027",
      companyName: opp.companyName || "",
      companyLogoUrl: opp.companyLogoUrl || "",
      opportunityType: opp.opportunityType || "Internship",
      title: opp.title || "",
      jobRole: opp.jobRole || "",
      companyDescription: opp.companyDescription || "",
      jobDescription: opp.jobDescription || "",
      eligibilityCriteria: opp.eligibilityCriteria || "",
      requiredSkills: (opp.requiredSkills || []).join(", "),
      eligibleDepartment: opp.eligibleDepartment || "All",
      eligibleYears: opp.eligibleYears || YEAR_OPTIONS,
      salaryOrStipend: opp.salaryOrStipend || "",
      location: opp.location || "",
      applicationDeadline: opp.applicationDeadline || "",
      contactInfo: opp.contactInfo || "",
      additionalInstructions: opp.additionalInstructions || ""
    });
    setSubTab("publish");
  };

  const handleTogglePublish = async (opp) => {
    const next = opp.status === "Published" ? "Draft" : "Published";
    try {
      await api.coordinatorTogglePlacementPublish(opp._id, next);
      showToast(next === "Published" ? `Published ${opp.companyName} announcement` : "Moved to Draft");
      loadAll();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Action failed", "error");
    }
  };

  const handleDeleteOpportunity = async (opp) => {
    if (!window.confirm(`Delete "${opp.title}" (${opp.companyName}) and all its received CVs?`)) return;
    try {
      await api.coordinatorDeletePlacement(opp._id);
      showToast("Announcement deleted");
      loadAll();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Delete failed", "error");
    }
  };

  const openCv = async (app, download = false) => {
    try {
      const raw = await api.getPlacementCvBlob(app._id, download);
      const blob = raw.type === "application/pdf" ? raw : new Blob([raw], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      if (download) {
        const a = document.createElement("a");
        a.href = url;
        a.download = app.cvFileName || `${app.studentId}-CV.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      } else {
        setCvModal({ open: true, title: `${app.studentName} (${app.studentId}) — ${app.cvFileName}`, url, appId: app._id });
      }
    } catch {
      showToast("Could not load CV PDF", "error");
    }
  };

  const quickStatusUpdate = async (app, status) => {
    try {
      await api.coordinatorUpdateApplicationStatus(app._id, { status });
      showToast(`${app.studentName} marked as ${status}`);
      loadAll();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Failed to update status", "error");
    }
  };

  const submitRemarksModal = async (e) => {
    e.preventDefault();
    try {
      await api.coordinatorUpdateApplicationStatus(remarksApp._id, {
        status: remarksStatus,
        coordinatorRemarks: remarksText,
        resubmissionAllowed: resubmitFlag
      });
      showToast(`Updated ${remarksApp.studentName} (${remarksStatus})`);
      setRemarksApp(null);
      loadAll();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Update failed", "error");
    }
  };

  const openShareDialog = (appsToShare) => {
    const ids = appsToShare.map((a) => a._id);
    setSelectedIds(ids);
    const defaultCompany = appsToShare[0]?.opportunityId?.companyName || "";
    setShareForm({
      companyName: defaultCompany,
      recipientEmail: "",
      shareMethod: "Company Email",
      note: ""
    });
    setShareModal(true);
  };

  const handleShareSubmit = async (e) => {
    e.preventDefault();
    if (!shareForm.companyName.trim()) return showToast("Company name is required", "error");
    setSharing(true);
    try {
      const res = await api.coordinatorSharePlacementCvs({
        applicationIds: selectedIds,
        ...shareForm
      });
      showToast(res.message || "CV(s) shared with company");
      setShareModal(false);
      setSelectedIds([]);
      loadAll();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Sharing failed", "error");
    } finally {
      setSharing(false);
    }
  };

  const companies = useMemo(() => {
    const set = new Set(applications.map((a) => a.opportunityId?.companyName).filter(Boolean));
    return ["All", ...Array.from(set)];
  }, [applications]);

  const academicYears = useMemo(() => {
    const set = new Set(applications.map((a) => a.opportunityId?.academicYear).filter(Boolean));
    return ["All", ...Array.from(set)];
  }, [applications]);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((a) => {
      if (filterCompany !== "All" && a.opportunityId?.companyName !== filterCompany) return false;
      if (filterDept !== "All" && a.dept !== filterDept) return false;
      if (filterAcademicYear !== "All" && a.opportunityId?.academicYear !== filterAcademicYear) return false;
      if (filterStatus !== "All" && a.status !== filterStatus) return false;
      if (q) {
        const hay = `${a.studentName} ${a.studentId} ${a.opportunityId?.companyName || ""} ${a.opportunityId?.title || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [applications, search, filterCompany, filterDept, filterAcademicYear, filterStatus]);

  const sharingLogs = useMemo(() => {
    const rows = [];
    for (const a of applications) {
      for (const h of a.sharingHistory || []) {
        rows.push({
          ...h,
          studentName: a.studentName,
          studentId: a.studentId,
          cvFileName: a.cvFileName,
          title: a.opportunityId?.title || ""
        });
      }
    }
    return rows.sort((a, b) => new Date(b.sharedAt) - new Date(a.sharedAt));
  }, [applications]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box">
        <div className="card-box-head" style={{ marginBottom: 0 }}>
          <div>
            <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Briefcase size={20} color="#344535" />
              Internship &amp; Placement Management
            </h3>
            <p>Publish campus internship/placement drives, review student CVs, and share consented CVs with recruiters.</p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className={subTab === "news" ? "btn-primary" : "btn-soft"} onClick={() => setSubTab("news")}>
              <Building2 size={14} /> <span>Opportunities ({opportunities.length})</span>
            </button>
            <button
              type="button"
              className={subTab === "publish" ? "btn-primary" : "btn-soft"}
              onClick={() => { setEditingId(null); setForm(INITIAL_FORM); setSubTab("publish"); }}
            >
              <PlusCircle size={14} /> <span>Publish News</span>
            </button>
            <button type="button" className={subTab === "cvs" ? "btn-primary" : "btn-soft"} onClick={() => setSubTab("cvs")}>
              <Users size={14} /> <span>Received CVs ({applications.length})</span>
            </button>
            <button type="button" className={subTab === "history" ? "btn-primary" : "btn-soft"} onClick={() => setSubTab("history")}>
              <History size={14} /> <span>Sharing History ({sharingLogs.length})</span>
            </button>
          </div>
        </div>
      </div>

      <div className="kpi-grid">
        <KpiCard label="Published Drives" value={opportunities.filter((o) => o.status === "Published").length} subtext="Visible to students" iconComponent={Briefcase} />
        <KpiCard label="Received CVs" value={applications.length} subtext="Total student submissions" iconComponent={FileText} />
        <KpiCard label="Shortlisted / Selected" value={applications.filter((a) => ["Shortlisted", "Selected"].includes(a.status)).length} subtext="Progressed candidates" iconComponent={CheckCircle2} />
        <KpiCard label="Shared with Companies" value={sharingLogs.length} subtext="Consented CV shares" iconComponent={Share2} />
      </div>

      {subTab === "publish" && (
        <div className="card-box">
          <h3 style={{ marginBottom: 14 }}>{editingId ? "Edit Internship / Placement Announcement" : "Publish Internship / Placement News"}</h3>
          <div className="modal-form">
            <div className="modal-form-row">
              <div>
                <label>Academic Year *</label>
                <input value={form.academicYear} onChange={(e) => setForm((p) => ({ ...p, academicYear: e.target.value }))} placeholder="2026-2027" required />
              </div>
              <div>
                <label>Opportunity Type *</label>
                <select value={form.opportunityType} onChange={(e) => setForm((p) => ({ ...p, opportunityType: e.target.value }))}>
                  <option value="Internship">Internship</option>
                  <option value="Placement">Placement</option>
                  <option value="Internship & Placement">Internship &amp; Placement</option>
                </select>
              </div>
            </div>

            <div className="modal-form-row">
              <div>
                <label>Company Name *</label>
                <input value={form.companyName} onChange={(e) => setForm((p) => ({ ...p, companyName: e.target.value }))} placeholder="e.g. Zoho / TCS" required />
              </div>
              <div>
                <label>Company Logo URL (Optional)</label>
                <input value={form.companyLogoUrl} onChange={(e) => setForm((p) => ({ ...p, companyLogoUrl: e.target.value }))} placeholder="https://..." />
              </div>
            </div>

            <div className="modal-form-row">
              <div>
                <label>Internship / Placement Title *</label>
                <input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} placeholder="e.g. Summer Software Engineering Internship" required />
              </div>
              <div>
                <label>Job Role *</label>
                <input value={form.jobRole} onChange={(e) => setForm((p) => ({ ...p, jobRole: e.target.value }))} placeholder="e.g. Full Stack Developer Intern" required />
              </div>
            </div>

            <div>
              <label>Company Description</label>
              <textarea rows={2} value={form.companyDescription} onChange={(e) => setForm((p) => ({ ...p, companyDescription: e.target.value }))} placeholder="Brief overview of the company..." />
            </div>

            <div>
              <label>Job Description *</label>
              <textarea rows={3} value={form.jobDescription} onChange={(e) => setForm((p) => ({ ...p, jobDescription: e.target.value }))} placeholder="Roles, responsibilities, and training details..." required />
            </div>

            <div className="modal-form-row">
              <div>
                <label>Eligibility Criteria</label>
                <input value={form.eligibilityCriteria} onChange={(e) => setForm((p) => ({ ...p, eligibilityCriteria: e.target.value }))} placeholder="e.g. Min 65% attendance, no active backlogs" />
              </div>
              <div>
                <label>Required Skills (comma-separated)</label>
                <input value={form.requiredSkills} onChange={(e) => setForm((p) => ({ ...p, requiredSkills: e.target.value }))} placeholder="React, Node.js, Python, SQL" />
              </div>
            </div>

            <div className="modal-form-row">
              <div>
                <label>Eligible Department</label>
                <select value={form.eligibleDepartment} onChange={(e) => setForm((p) => ({ ...p, eligibleDepartment: e.target.value }))}>
                  <option value="Work Integrated BCA">Work Integrated BCA</option>
                  <option value="All">All Departments</option>
                </select>
              </div>
              <div>
                <label>Eligible Class / Year</label>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 6 }}>
                  {YEAR_OPTIONS.map((yr) => {
                    const active = form.eligibleYears.includes(yr);
                    return (
                      <button
                        key={yr}
                        type="button"
                        className={active ? "btn-primary" : "btn-soft"}
                        style={{ padding: "5px 10px", fontSize: 12 }}
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            eligibleYears: active ? p.eligibleYears.filter((y) => y !== yr) : [...p.eligibleYears, yr]
                          }))
                        }
                      >
                        {yr}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="modal-form-row">
              <div>
                <label>Salary or Stipend (Optional)</label>
                <input value={form.salaryOrStipend} onChange={(e) => setForm((p) => ({ ...p, salaryOrStipend: e.target.value }))} placeholder="e.g. ₹15,000/month or ₹4.5 LPA" />
              </div>
              <div>
                <label>Location</label>
                <input value={form.location} onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))} placeholder="e.g. Kochi / Remote" />
              </div>
            </div>

            <div className="modal-form-row">
              <div>
                <label>Application Deadline *</label>
                <input type="date" value={form.applicationDeadline} onChange={(e) => setForm((p) => ({ ...p, applicationDeadline: e.target.value }))} required />
              </div>
              <div>
                <label>Contact Information</label>
                <input value={form.contactInfo} onChange={(e) => setForm((p) => ({ ...p, contactInfo: e.target.value }))} placeholder="Placement Cell email or phone" />
              </div>
            </div>

            <div>
              <label>Additional Instructions</label>
              <textarea rows={2} value={form.additionalInstructions} onChange={(e) => setForm((p) => ({ ...p, additionalInstructions: e.target.value }))} placeholder="CV formatting guidelines, interview schedule notes..." />
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button type="button" className="btn-soft" disabled={saving} onClick={() => handleSaveOpportunity("Draft")}>
                Save Draft
              </button>
              <button type="button" className="btn-primary" disabled={saving} onClick={() => handleSaveOpportunity("Published")}>
                <Send size={14} /> <span>{saving ? "Publishing..." : "Publish Announcement"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {subTab === "news" && (
        <div className="card-box">
          <div className="card-box-head">
            <div><h3>Internship &amp; Placement Announcements</h3><p>Manage published and draft campus placement news</p></div>
          </div>
          {loading ? (
            <p>Loading opportunities...</p>
          ) : opportunities.length === 0 ? (
            <EmptyState iconComponent={Briefcase} title="No Placement News Yet" description="Click 'Publish News' to post your first internship or placement announcement." />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {opportunities.map((o) => (
                <div key={o._id} style={{ padding: 16, borderRadius: 14, border: "1px solid #dfe6dc", background: "#fafbf9", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12 }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: "1 1 320px" }}>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      <span className={`badge ${STATUS_BADGE[o.status] || "badge-sage"}`}>{o.status}</span>
                      <span className="badge badge-sage">{o.opportunityType}</span>
                      <span style={{ fontSize: 12, color: "#5b705d" }}>AY {o.academicYear}</span>
                    </div>
                    <strong style={{ fontSize: 16, color: "#141e14" }}>{o.companyName} — {o.title}</strong>
                    <div style={{ fontSize: 13, color: "#344535" }}>
                      Role: {o.jobRole} {o.salaryOrStipend ? `· ${o.salaryOrStipend}` : ""} {o.location ? `· ${o.location}` : ""}
                    </div>
                    <div style={{ fontSize: 12, color: "#5b705d" }}>
                      Eligible: {o.eligibleDepartment} ({(o.eligibleYears || []).join(", ")}) · Deadline: {o.applicationDeadline} · Applications: <strong>{o.applicationCount || 0}</strong>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <button type="button" className="btn-soft" onClick={() => handleEditOpportunity(o)}><Edit3 size={14} /> Edit</button>
                    <button type="button" className={o.status === "Published" ? "btn-soft" : "btn-primary"} onClick={() => handleTogglePublish(o)}>
                      {o.status === "Published" ? "Unpublish" : "Publish"}
                    </button>
                    <button type="button" className="btn-danger" onClick={() => handleDeleteOpportunity(o)}><Trash2 size={14} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === "cvs" && (
        <div className="card-box">
          <div className="card-box-head" style={{ flexWrap: "wrap", gap: 10 }}>
            <div>
              <h3>Received Student CVs ({filteredApps.length})</h3>
              <p>Review, download, update status, or share consented CVs with companies</p>
            </div>
            {selectedIds.length > 0 && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => openShareDialog(applications.filter((a) => selectedIds.includes(a._id)))}
              >
                <Share2 size={14} /> <span>Share Selected ({selectedIds.length}) with Company</span>
              </button>
            )}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
            <div className="search-box" style={{ flex: "1 1 220px" }}>
              <Search size={14} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search student name, reg no, company..." />
            </div>
            <select value={filterCompany} onChange={(e) => setFilterCompany(e.target.value)}>
              {companies.map((c) => <option key={c} value={c}>{c === "All" ? "All Companies" : c}</option>)}
            </select>
            <select value={filterDept} onChange={(e) => setFilterDept(e.target.value)}>
              <option value="All">All Departments</option>
              <option value="Work Integrated BCA">Work Integrated BCA</option>
            </select>
            <select value={filterAcademicYear} onChange={(e) => setFilterAcademicYear(e.target.value)}>
              {academicYears.map((y) => <option key={y} value={y}>{y === "All" ? "All Academic Years" : y}</option>)}
            </select>
            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="All">All Statuses</option>
              {APP_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          </div>

          {filteredApps.length === 0 ? (
            <EmptyState iconComponent={FileText} title="No Received CVs Found" description="Student CV submissions for published opportunities will appear here." />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Select</th>
                    <th>Student</th>
                    <th>Company &amp; Role</th>
                    <th>CV File</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredApps.map((app) => {
                    const checked = selectedIds.includes(app._id);
                    return (
                      <tr key={app._id}>
                        <td>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedIds((prev) =>
                                e.target.checked ? [...prev, app._id] : prev.filter((id) => id !== app._id)
                              )
                            }
                          />
                        </td>
                        <td>
                          <strong>{app.studentName}</strong>
                          <div><small>{app.studentId} · {app.dept} · {app.year}</small></div>
                        </td>
                        <td>
                          <strong>{app.opportunityId?.companyName || "—"}</strong>
                          <div><small>{app.opportunityId?.title} ({app.opportunityId?.academicYear})</small></div>
                        </td>
                        <td>
                          <div>{app.cvFileName}</div>
                          <small>{new Date(app.submittedAt).toLocaleDateString()} · Consent: {app.consentToShare ? "Yes" : "No"}</small>
                        </td>
                        <td>
                          <span className={`badge ${STATUS_BADGE[app.status] || "badge-sage"}`}>{app.status}</span>
                          {app.coordinatorRemarks && <div><small>{app.coordinatorRemarks}</small></div>}
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button type="button" className="btn-soft" onClick={() => openCv(app, false)}><Eye size={13} /> View</button>
                            <button type="button" className="btn-soft" onClick={() => openCv(app, true)}><Download size={13} /></button>
                            <button type="button" className="btn-primary" onClick={() => openShareDialog([app])}><Share2 size={13} /> Share</button>
                            <button type="button" className="btn-soft" onClick={() => quickStatusUpdate(app, "Under Review")}>Review</button>
                            <button type="button" className="btn-soft" onClick={() => quickStatusUpdate(app, "Shortlisted")}>Shortlist</button>
                            <button type="button" className="btn-soft" onClick={() => quickStatusUpdate(app, "Selected")}>Select</button>
                            <button type="button" className="btn-danger" onClick={() => quickStatusUpdate(app, "Rejected")}>Reject</button>
                            <button
                              type="button"
                              className="btn-soft"
                              onClick={() => {
                                setRemarksApp(app);
                                setRemarksText(app.coordinatorRemarks || "");
                                setRemarksStatus(app.status || "Under Review");
                                setResubmitFlag(Boolean(app.resubmissionAllowed));
                              }}
                            >
                              Remarks
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === "history" && (
        <div className="card-box">
          <div className="card-box-head">
            <div><h3>Company CV Sharing History</h3><p>Audit log of consented CVs shared with recruiting companies</p></div>
          </div>
          {sharingLogs.length === 0 ? (
            <EmptyState iconComponent={History} title="No Sharing History Yet" description="When you share a student CV with a company, the date and details are logged here." />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Date</th><th>Student</th><th>Company</th><th>Method / Recipient</th><th>Shared By</th><th>Note</th></tr>
                </thead>
                <tbody>
                  {sharingLogs.map((h, i) => (
                    <tr key={i}>
                      <td>{new Date(h.sharedAt).toLocaleString()}</td>
                      <td><strong>{h.studentName}</strong><div><small>{h.studentId} · {h.cvFileName}</small></div></td>
                      <td><strong>{h.companyName}</strong><div><small>{h.title}</small></div></td>
                      <td>{h.shareMethod}{h.recipientEmail ? ` (${h.recipientEmail})` : ""}</td>
                      <td>{h.sharedByName}</td>
                      <td>{h.note || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <Modal open={cvModal.open} title={cvModal.title} wide onClose={() => { if (cvModal.url) URL.revokeObjectURL(cvModal.url); setCvModal({ open: false, title: "", url: "", appId: "" }); }}>
        {cvModal.url && <iframe src={cvModal.url} title={cvModal.title} style={{ width: "100%", height: "72vh", border: "none", borderRadius: 10 }} />}
      </Modal>

      <Modal open={Boolean(remarksApp)} title="Update Status & Coordinator Remarks" onClose={() => setRemarksApp(null)}>
        {remarksApp && (
          <form className="modal-form" onSubmit={submitRemarksModal}>
            <p style={{ fontSize: 13, color: "#5b705d" }}>Student: <strong>{remarksApp.studentName}</strong> ({remarksApp.studentId})</p>
            <div>
              <label>Application Status</label>
              <select value={remarksStatus} onChange={(e) => setRemarksStatus(e.target.value)}>
                {APP_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </div>
            <div>
              <label>Coordinator Remarks</label>
              <textarea rows={3} value={remarksText} onChange={(e) => setRemarksText(e.target.value)} placeholder="Feedback or interview update for student..." />
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
              <input type="checkbox" checked={resubmitFlag} onChange={(e) => setResubmitFlag(e.target.checked)} style={{ width: "auto" }} />
              Allow student to upload a revised CV
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="btn-soft" onClick={() => setRemarksApp(null)}>Cancel</button>
              <button type="submit" className="btn-primary">Save Update</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={shareModal} title={`Share ${selectedIds.length} CV(s) with Company`} onClose={() => setShareModal(false)}>
        <form className="modal-form" onSubmit={handleShareSubmit}>
          <div>
            <label>Company Name *</label>
            <input value={shareForm.companyName} onChange={(e) => setShareForm((p) => ({ ...p, companyName: e.target.value }))} required />
          </div>
          <div>
            <label>Sharing Method</label>
            <select value={shareForm.shareMethod} onChange={(e) => setShareForm((p) => ({ ...p, shareMethod: e.target.value }))}>
              <option value="Company Email">Company Email Workflow</option>
              <option value="PDF Download">External PDF Sharing</option>
            </select>
          </div>
          <div>
            <label>Company HR Email (Optional)</label>
            <input type="email" value={shareForm.recipientEmail} onChange={(e) => setShareForm((p) => ({ ...p, recipientEmail: e.target.value }))} placeholder="hr@company.com" />
          </div>
          <div>
            <label>Note (Optional)</label>
            <textarea rows={2} value={shareForm.note} onChange={(e) => setShareForm((p) => ({ ...p, note: e.target.value }))} placeholder="e.g. Shortlisted candidates for round 1" />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="btn-soft" onClick={() => setShareModal(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={sharing}>
              <Share2 size={14} /> <span>{sharing ? "Sharing..." : "Confirm & Record Share"}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
