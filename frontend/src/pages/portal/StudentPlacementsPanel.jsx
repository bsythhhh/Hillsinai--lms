import React, { useEffect, useState } from "react";
import { Briefcase, Building2, CalendarClock, CheckCircle2, Clock, Download, Eye, FileText, MapPin, Send, Upload } from "lucide-react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";

const STATUS_BADGE = {
  Applied: "badge-sage",
  "Under Review": "badge-warn",
  Shortlisted: "badge-success",
  "Interview Scheduled": "badge-warn",
  Rejected: "badge-danger",
  Selected: "badge-success"
};

export default function StudentPlacementsPanel({ showToast }) {
  const { user } = useAuth();
  const [subTab, setSubTab] = useState("opportunities"); // "opportunities" | "applications"
  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);

  // Apply modal
  const [applyOpp, setApplyOpp] = useState(null);
  const [cvFile, setCvFile] = useState(null);
  const [cvPreviewUrl, setCvPreviewUrl] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Existing CV Viewer
  const [viewCv, setViewCv] = useState({ open: false, title: "", url: "" });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [oppRes, appRes] = await Promise.all([
        api.studentListPlacements(),
        api.studentListPlacementApplications()
      ]);
      setOpportunities(oppRes.data || []);
      setApplications(appRes.data || []);
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Failed to load placement news", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    return () => {
      if (cvPreviewUrl) URL.revokeObjectURL(cvPreviewUrl);
    };
  }, [cvPreviewUrl]);

  const handleFilePick = (file) => {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      showToast("Only PDF files are accepted for CV upload", "error");
      return;
    }
    if (cvPreviewUrl) URL.revokeObjectURL(cvPreviewUrl);
    setCvFile(file);
    setCvPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmitApplication = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!cvFile) return showToast("Please upload your CV in PDF format", "error");
    if (!consent) return showToast("Please confirm consent to share your CV with the company", "error");

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("cvPdf", cvFile);
      fd.append("consentToShare", "true");
      await api.studentApplyPlacement(applyOpp._id, fd);
      showToast(`Application submitted for ${applyOpp.companyName}!`);
      setApplyOpp(null);
      setCvFile(null);
      setConsent(false);
      loadAll();
    } catch (err) {
      showToast(err?.response?.data?.message || err.message || "Submission failed", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const openSubmittedCv = async (app, download = false) => {
    try {
      const raw = await api.getPlacementCvBlob(app._id, download);
      const blob = raw.type === "application/pdf" ? raw : new Blob([raw], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      if (download) {
        const a = document.createElement("a");
        a.href = url;
        a.download = app.cvFileName || "My-CV.pdf";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      } else {
        setViewCv({ open: true, title: `${app.opportunityId?.companyName || "CV"} — ${app.cvFileName}`, url });
      }
    } catch {
      showToast("Failed to load your CV PDF", "error");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box">
        <div className="card-box-head" style={{ marginBottom: 0 }}>
          <div>
            <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Briefcase size={20} color="#344535" />
              Internship &amp; Placement
            </h3>
            <p>Explore eligible campus drives, submit your CV PDF, and track your application status.</p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className={subTab === "opportunities" ? "btn-primary" : "btn-soft"} onClick={() => setSubTab("opportunities")}>
              <Building2 size={14} /> <span>Opportunities ({opportunities.length})</span>
            </button>
            <button type="button" className={subTab === "applications" ? "btn-primary" : "btn-soft"} onClick={() => setSubTab("applications")}>
              <FileText size={14} /> <span>My Applications ({applications.length})</span>
            </button>
            <button type="button" className={subTab === "interviews" ? "btn-primary" : "btn-soft"} onClick={() => setSubTab("interviews")}>
              <CalendarClock size={14} /> <span>Interviews ({applications.filter((a) => a.interview?.scheduled || a.status === "Interview Scheduled").length})</span>
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card-box"><p>Loading internship &amp; placement updates...</p></div>
      ) : subTab === "opportunities" ? (
        opportunities.length === 0 ? (
          <div className="card-box">
            <EmptyState iconComponent={Briefcase} title="No Opportunities Available Yet" description="Published internships and placement drives for your department and year will appear here." />
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", gap: 16 }}>
            {opportunities.map((opp) => {
              const myApp = opp.myApplication;
              const canApply = !myApp || myApp.resubmissionAllowed;
              return (
                <div key={opp._id} className="card-box" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 12 }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        {opp.companyLogoUrl && (
                          <img src={opp.companyLogoUrl} alt={opp.companyName} style={{ width: 32, height: 32, borderRadius: 8, objectFit: "cover" }} />
                        )}
                        <span className="badge badge-sage">{opp.opportunityType}</span>
                      </div>
                      <span style={{ fontSize: 12, color: "#5b705d" }}>AY {opp.academicYear}</span>
                    </div>

                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: "#5b7056" }}>{opp.companyName}</div>
                      <strong style={{ fontSize: 16.5, color: "#141e14" }}>{opp.title}</strong>
                      <div style={{ fontSize: 13, color: "#344535", marginTop: 2 }}>Role: {opp.jobRole}</div>
                    </div>

                    <p style={{ fontSize: 13, color: "#4a5d4c", margin: 0 }}>{opp.jobDescription}</p>

                    {(opp.requiredSkills || []).length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {opp.requiredSkills.map((sk) => (
                          <span key={sk} className="att-mini-pill">{sk}</span>
                        ))}
                      </div>
                    )}

                    <div style={{ fontSize: 12.5, color: "#344535", display: "flex", flexDirection: "column", gap: 3 }}>
                      {opp.eligibilityCriteria && <div><strong>Eligibility:</strong> {opp.eligibilityCriteria}</div>}
                      {opp.salaryOrStipend && <div><strong>Stipend / Salary:</strong> {opp.salaryOrStipend}</div>}
                      {opp.location && <div style={{ display: "flex", alignItems: "center", gap: 4 }}><MapPin size={13} /> {opp.location}</div>}
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}><Clock size={13} /> Deadline: <strong>{opp.applicationDeadline}</strong></div>
                      {(opp.interviewDate || opp.interviewTime || opp.interviewVenue) && (
                        <div>
                          <strong>Interview:</strong> {opp.interviewDate || "TBA"} {opp.interviewTime ? `· ${opp.interviewTime}` : ""} {opp.interviewVenue ? `· ${opp.interviewVenue}` : ""}
                        </div>
                      )}
                      {opp.additionalInstructions && <div style={{ color: "#5b705d" }}><strong>Note:</strong> {opp.additionalInstructions}</div>}
                    </div>
                  </div>

                  <div style={{ paddingTop: 10, borderTop: "1px solid #eef2ec", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    {myApp && (
                      <span className={`badge ${STATUS_BADGE[myApp.status] || "badge-sage"}`}>
                        Status: {myApp.status}
                      </span>
                    )}
                    {canApply ? (
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ marginLeft: "auto" }}
                        onClick={() => {
                          setApplyOpp(opp);
                          setCvFile(null);
                          setCvPreviewUrl("");
                          setConsent(false);
                        }}
                      >
                        <Upload size={14} /> <span>{myApp ? "Resubmit CV" : "Apply Now"}</span>
                      </button>
                    ) : (
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: "#065f46", display: "inline-flex", alignItems: "center", gap: 4 }}>
                        <CheckCircle2 size={14} /> Applied
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : subTab === "interviews" ? (
        applications.filter((a) => a.interview?.scheduled || a.status === "Interview Scheduled").length === 0 ? (
          <div className="card-box">
            <EmptyState iconComponent={CalendarClock} title="No Interviews Scheduled Yet" description="When the Coordinator selects you for an interview, your interview date, timing, and message will appear here." />
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {applications
              .filter((a) => a.interview?.scheduled || a.status === "Interview Scheduled")
              .map((app) => (
                <div key={app._id} className="card-box" style={{ display: "flex", flexDirection: "column", gap: 8, borderLeft: "4px solid #344535" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <strong style={{ fontSize: 16, color: "#141e14" }}>{app.opportunityId?.companyName} — {app.opportunityId?.title}</strong>
                    <span className={`badge ${STATUS_BADGE[app.status] || "badge-warn"}`}>{app.status}</span>
                  </div>
                  <div style={{ fontSize: 13.5, color: "#1b261d" }}>
                    <strong>Interview Date:</strong> {app.interview?.date || "—"} &nbsp;|&nbsp; <strong>Timing:</strong> {app.interview?.time || "—"} &nbsp;|&nbsp; <strong>Mode:</strong> {app.interview?.mode || "Online"}
                  </div>
                  {app.interview?.venueOrLink && (
                    <div style={{ fontSize: 13, color: "#344535" }}><strong>Venue / Link:</strong> {app.interview.venueOrLink}</div>
                  )}
                  {app.interview?.message && (
                    <div style={{ padding: "10px 12px", borderRadius: 10, background: "#f5f7f3", fontSize: 13, color: "#141e14" }}>
                      <strong>Coordinator Message:</strong> {app.interview.message}
                    </div>
                  )}
                </div>
              ))}
          </div>
        )
      ) : applications.length === 0 ? (
        <div className="card-box">
          <EmptyState iconComponent={FileText} title="No Applications Submitted Yet" description="Browse available opportunities and click Apply Now to submit your CV." />
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {applications.map((app) => (
            <div key={app._id} className="card-box" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <span className={`badge ${STATUS_BADGE[app.status] || "badge-sage"}`}>{app.status}</span>
                  <span style={{ fontSize: 12, color: "#5b705d" }}>Submitted {new Date(app.submittedAt).toLocaleDateString()}</span>
                </div>
                <strong style={{ fontSize: 15.5, color: "#141e14" }}>{app.opportunityId?.companyName} — {app.opportunityId?.title}</strong>
                <div style={{ fontSize: 12.5, color: "#4a5d4c" }}>CV: {app.cvFileName}</div>
                {app.interview?.scheduled && (
                  <div style={{ fontSize: 12.5, color: "#065f46", fontWeight: 600 }}>
                    Interview: {app.interview.date} at {app.interview.time} ({app.interview.mode}) {app.interview.venueOrLink ? `· ${app.interview.venueOrLink}` : ""}
                  </div>
                )}
                {app.coordinatorRemarks && <div style={{ fontSize: 12.5, color: "#344535" }}><strong>Coordinator Remarks:</strong> {app.coordinatorRemarks}</div>}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn-soft" onClick={() => openSubmittedCv(app, false)}><Eye size={14} /> Preview CV</button>
                <button type="button" className="btn-soft" onClick={() => openSubmittedCv(app, true)}><Download size={14} /> Download</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={Boolean(applyOpp)} title={applyOpp ? `Apply — ${applyOpp.companyName}` : "Submit CV"} wide onClose={() => setApplyOpp(null)}>
        {applyOpp && (
          <form className="modal-form" onSubmit={handleSubmitApplication}>
            <div className="att-mini-stats">
              <span className="att-mini-pill">Student: {user?.name}</span>
              <span className="att-mini-pill">Register No: {user?.studentId || user?.campusId}</span>
              <span className="att-mini-pill">{applyOpp.jobRole}</span>
            </div>

            <div>
              <label>Upload CV (PDF only) *</label>
              <input type="file" accept="application/pdf,.pdf" onChange={(e) => handleFilePick(e.target.files?.[0])} />
              {cvFile && (
                <div style={{ marginTop: 6, fontSize: 12.5, color: "#344535" }}>
                  Selected: <strong>{cvFile.name}</strong> (choose another file above to replace)
                </div>
              )}
            </div>

            {cvPreviewUrl && (
              <iframe src={cvPreviewUrl} title="CV Preview" style={{ width: "100%", height: "340px", border: "1px solid #dfe6dc", borderRadius: 10 }} />
            )}

            <label style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13, color: "#344535" }}>
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ width: "auto", marginTop: 3 }} required />
              <span>I consent to Hillsinai sharing my submitted CV PDF with <strong>{applyOpp.companyName}</strong> for this internship/placement opportunity.</span>
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="btn-soft" onClick={() => setApplyOpp(null)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={submitting}>
                <Send size={14} /> <span>{submitting ? "Submitting..." : "Submit Application"}</span>
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={viewCv.open} title={viewCv.title} wide onClose={() => { if (viewCv.url) URL.revokeObjectURL(viewCv.url); setViewCv({ open: false, title: "", url: "" }); }}>
        {viewCv.url && <iframe src={viewCv.url} title={viewCv.title} style={{ width: "100%", height: "72vh", border: "none", borderRadius: 10 }} />}
      </Modal>
    </div>
  );
}
