import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Award, CheckCircle2, XCircle, AlertCircle, Eye, Download, RefreshCw, Search, Clock, FileCheck2, FolderOpen, Trash2 } from "lucide-react";
import { api } from "../../services/api";
import KpiCard from "../../components/KpiCard";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";
import CertificateTemplatePreview from "../../components/CertificateTemplatePreview";

const STATUS_TABS = ["Pending Approval", "Approved", "Published", "Changes Requested", "Rejected", "All"];
const isPendingStatus = (status) => status === "PENDING_APPROVAL" || status === "Pending Approval";

const STATUS_BADGE = {
  PENDING_APPROVAL: "badge-warn",
  "Pending Approval": "badge-warn",
  "Changes Requested": "badge-warn",
  Approved: "badge-info",
  Published: "badge-success",
  Rejected: "badge-danger",
  Revoked: "badge-danger"
};

export default function CoordinatorCertificatesPanel() {
  const [certs, setCerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState("programs"); // "programs" | "all"
  const [selectedProgramName, setSelectedProgramName] = useState("");
  const [filterStatus, setFilterStatus] = useState("Pending Approval");
  const [search, setSearch] = useState("");
  const [previewCert, setPreviewCert] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewTab, setPreviewTab] = useState("visual"); // "visual" | "pdf"
  const [previewLoading, setPreviewLoading] = useState(false);
  const [actionCert, setActionCert] = useState(null);
  const [actionType, setActionType] = useState("");
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  const loadCertificates = async () => {
    setLoading(true);
    try {
      const res = await api.coordinatorListCertificates();
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      setCerts(list);
    } catch (err) {
      setMessage({ type: "error", text: err?.response?.data?.message || err.message || "Failed to load certificates." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCertificates();
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const openPreview = async (cert) => {
    setPreviewCert(cert);
    setPreviewTab("visual");
    setPreviewUrl("");
    setPreviewLoading(true);
    try {
      const rawBlob = await api.getCertificatePdfBlob(cert._id, false);
      const pdfBlob = rawBlob.type === "application/pdf" ? rawBlob : new Blob([rawBlob], { type: "application/pdf" });
      setPreviewUrl(URL.createObjectURL(pdfBlob));
    } catch {
      // Visual preview remains available even if PDF stream fails
    } finally {
      setPreviewLoading(false);
    }
  };

  const downloadPdf = async (cert) => {
    try {
      const rawBlob = await api.getCertificatePdfBlob(cert._id, true);
      const pdfBlob = rawBlob.type === "application/pdf" ? rawBlob : new Blob([rawBlob], { type: "application/pdf" });
      const url = URL.createObjectURL(pdfBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${cert.certificateId || "certificate"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      setMessage({ type: "error", text: "Failed to download PDF." });
    }
  };

  const handleApprove = async (cert, autoPublish = false) => {
    setSubmitting(true);
    setMessage({ type: "", text: "" });
    try {
      await api.coordinatorApproveCertificate(cert._id, autoPublish);
      setMessage({
        type: "success",
        text: autoPublish
          ? `Certificate ${cert.certificateId} approved and published to ${cert.studentName}.`
          : `Certificate ${cert.certificateId} approved. Issuer can now publish it to ${cert.studentName}.`
      });
      await loadCertificates();
    } catch (err) {
      setMessage({ type: "error", text: err?.response?.data?.message || err.message || "Failed to approve certificate." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemarksSubmit = async (e) => {
    e.preventDefault();
    if (!remarks.trim()) {
      setMessage({ type: "error", text: "Please enter remarks." });
      return;
    }
    setSubmitting(true);
    setMessage({ type: "", text: "" });
    try {
      if (actionType === "reject") {
        await api.coordinatorRejectCertificate(actionCert._id, remarks.trim());
        setMessage({ type: "success", text: `Certificate ${actionCert.certificateId} rejected.` });
      } else {
        await api.coordinatorRequestCertificateChanges(actionCert._id, remarks.trim());
        setMessage({ type: "success", text: `Changes requested for ${actionCert.certificateId}.` });
      }
      setActionCert(null);
      setRemarks("");
      await loadCertificates();
    } catch (err) {
      setMessage({ type: "error", text: err?.response?.data?.message || err.message || "Action failed." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (cert) => {
    if (!window.confirm(`Delete certificate ${cert.certificateId} for ${cert.studentName}?`)) return;
    setSubmitting(true);
    setMessage({ type: "", text: "" });
    try {
      await api.coordinatorDeleteCertificate(cert._id);
      setMessage({ type: "success", text: `Certificate ${cert.certificateId} deleted.` });
      await loadCertificates();
    } catch (err) {
      setMessage({ type: "error", text: err?.response?.data?.message || err.message || "Delete failed." });
    } finally {
      setSubmitting(false);
    }
  };

  const counts = useMemo(() => ({
    pending: certs.filter((c) => isPendingStatus(c.status)).length,
    approved: certs.filter((c) => c.status === "Approved" || c.status === "Published").length,
    rejected: certs.filter((c) => c.status === "Rejected" || c.status === "Changes Requested").length
  }), [certs]);

  const programGroups = useMemo(() => {
    const map = new Map();
    for (const c of certs) {
      const pName = c.programName || c.courseName || "General Program";
      if (!map.has(pName)) {
        map.set(pName, { name: pName, total: 0, pending: 0, approved: 0, rejected: 0, type: c.certificateType });
      }
      const g = map.get(pName);
      g.total += 1;
      if (isPendingStatus(c.status)) g.pending += 1;
      else if (c.status === "Approved" || c.status === "Published") g.approved += 1;
      else if (c.status === "Rejected" || c.status === "Changes Requested") g.rejected += 1;
    }
    return Array.from(map.values());
  }, [certs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return certs.filter((c) => {
      const pName = c.programName || c.courseName || "General Program";
      if (viewMode === "programs" && selectedProgramName && pName !== selectedProgramName) {
        return false;
      }
      const matchesStatus =
        filterStatus === "All" ||
        (filterStatus === "Pending Approval" ? isPendingStatus(c.status) : c.status === filterStatus);
      const matchesSearch =
        !q ||
        (c.studentName || "").toLowerCase().includes(q) ||
        (c.studentId || "").toLowerCase().includes(q) ||
        (c.certificateId || "").toLowerCase().includes(q) ||
        (c.title || "").toLowerCase().includes(q) ||
        pName.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [certs, viewMode, selectedProgramName, filterStatus, search]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box">
        <div className="card-box-head" style={{ marginBottom: 0 }}>
          <div>
            <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Award size={20} color="#344535" />
              Certificate Approval
            </h3>
            <p>Select a Program to view and approve its certificates, or switch to All Certificates.</p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className={viewMode === "programs" ? "btn-primary" : "btn-soft"}
              onClick={() => { setViewMode("programs"); setSelectedProgramName(""); }}
            >
              <FolderOpen size={15} /> <span>By Program ({programGroups.length})</span>
            </button>
            <button
              type="button"
              className={viewMode === "all" ? "btn-primary" : "btn-soft"}
              onClick={() => { setViewMode("all"); setSelectedProgramName(""); }}
            >
              <span>All Certificates ({certs.length})</span>
            </button>
            <button type="button" className="btn-soft" onClick={loadCertificates} disabled={loading}>
              <RefreshCw size={15} />
              <span>{loading ? "Loading..." : "Refresh"}</span>
            </button>
          </div>
        </div>
      </div>

      {message.text && (
        <div
          className="card-box"
          style={{
            padding: "12px 16px",
            background: message.type === "error" ? "#fef2f2" : "#ecfdf5",
            borderColor: message.type === "error" ? "#fecaca" : "#a7f3d0",
            color: message.type === "error" ? "#b91c1c" : "#065f46",
            fontSize: 13.5,
            fontWeight: 500
          }}
        >
          {message.text}
        </div>
      )}

      <div className="kpi-grid">
        <KpiCard label="Pending Approval" value={counts.pending} subtext="Awaiting your review" iconComponent={Clock} />
        <KpiCard label="Approved / Published" value={counts.approved} subtext="Verified certificates" iconComponent={FileCheck2} />
        <KpiCard label="Rejected / Changes" value={counts.rejected} subtext="Returned to issuer" iconComponent={XCircle} />
      </div>

      {viewMode === "programs" && !selectedProgramName ? (
        loading ? (
          <div className="card-box" style={{ padding: 36, textAlign: "center", color: "#5b705d" }}>Loading programs...</div>
        ) : programGroups.length === 0 ? (
          <div className="card-box">
            <EmptyState
              iconComponent={Award}
              title="No Programs Submitted Yet"
              description="Certificates submitted by the Certificate Issuing Portal will appear grouped by Program here."
            />
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
            {programGroups.map((pg) => (
              <div
                key={pg.name}
                className="card-box"
                style={{ cursor: "pointer", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 12 }}
                onClick={() => {
                  setSelectedProgramName(pg.name);
                  setFilterStatus(pg.pending > 0 ? "Pending Approval" : "All");
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <span className="badge badge-sage">{pg.type}</span>
                    {pg.pending > 0 && <span className="badge badge-warn">{pg.pending} Pending</span>}
                  </div>
                  <strong style={{ fontSize: 16.5, color: "#141e14" }}>{pg.name}</strong>
                  <div style={{ fontSize: 12.5, color: "#5b705d" }}>
                    Total: {pg.total} · Approved/Published: {pg.approved} · Rejected/Changes: {pg.rejected}
                  </div>
                </div>
                <button type="button" className="btn-primary" style={{ width: "100%" }}>
                  <Eye size={14} /> <span>Open Program Certificates</span>
                </button>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="card-box">
          {selectedProgramName && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14, paddingBottom: 12, borderBottom: "1px solid #e6ece2", flexWrap: "wrap" }}>
              <div>
                <h3 style={{ margin: 0 }}>{selectedProgramName}</h3>
                <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "#5b705d" }}>All certificates submitted under this program</p>
              </div>
              <button type="button" className="btn-soft" onClick={() => setSelectedProgramName("")}>
                <ArrowLeft size={14} /> <span>Back to Programs</span>
              </button>
            </div>
          )}

          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={filterStatus === tab ? "btn-primary" : "btn-soft"}
                  style={{ padding: "7px 14px", fontSize: 12.5 }}
                  onClick={() => setFilterStatus(tab)}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="search-box" style={{ minWidth: 240, flex: "0 1 300px" }}>
              <Search size={15} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student, register no, or ID..."
              />
            </div>
          </div>

          {loading ? (
            <div style={{ padding: "36px 0", textAlign: "center", color: "#5b705d", fontSize: 13.5 }}>
              Loading certificates...
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              iconComponent={Award}
              title={`No certificates under "${filterStatus}"`}
              description="Certificates submitted by the Certificate Issuing Portal will appear here for review."
            />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {filtered.map((cert) => (
                <div
                  key={cert._id}
                  style={{
                    padding: 16,
                    borderRadius: 14,
                    border: "1px solid #dfe6dc",
                    background: "#fafbf9",
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 14
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: 5, minWidth: 260, flex: "1 1 360px" }}>
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                      <span className="badge badge-sage" style={{ fontFamily: "monospace" }}>{cert.certificateId}</span>
                      <span className={`badge ${STATUS_BADGE[cert.status] || "badge-sage"}`}>
                        {isPendingStatus(cert.status) ? "Pending Approval" : cert.status}
                      </span>
                      <span style={{ fontSize: 12, color: "#5b705d" }}>{cert.certificateType}</span>
                    </div>
                    <strong style={{ fontSize: 15.5, color: "#141e14" }}>{cert.title}</strong>
                    <div style={{ fontSize: 13.5, color: "#344535" }}>
                      {cert.recipientRole === "teacher" ? "Teacher" : "Student"}: <strong>{cert.studentName}</strong> ({cert.studentId}) · {cert.dept || "N/A"} · {cert.year || "N/A"}
                    </div>
                    <div style={{ fontSize: 12.5, color: "#344535" }}>
                      Program: <strong>{cert.programName || cert.courseName || "—"}</strong> · Issue Date: {cert.issueDate ? new Date(cert.issueDate).toLocaleDateString() : "—"} · Issuer: {cert.issuerName || "Certificate Issuer"}
                    </div>
                    {(cert.rejectionRemarks || cert.changeRequestRemarks) && (
                      <div style={{ fontSize: 12, color: "#b91c1c" }}>
                        Remarks: {cert.rejectionRemarks || cert.changeRequestRemarks}
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    <button type="button" className="btn-soft" onClick={() => openPreview(cert)}>
                      <Eye size={14} /> <span>Preview Certificate</span>
                    </button>
                    <button type="button" className="btn-soft" onClick={() => downloadPdf(cert)}>
                      <Download size={14} /> <span>Download PDF</span>
                    </button>
                    <button type="button" className="btn-danger" disabled={submitting} onClick={() => handleDelete(cert)}>
                      <Trash2 size={14} /> <span>Delete</span>
                    </button>
                    {isPendingStatus(cert.status) && (
                      <>
                        <button
                          type="button"
                          className="btn-primary"
                          disabled={submitting}
                          onClick={() => handleApprove(cert, false)}
                        >
                          <CheckCircle2 size={14} /> <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          className="btn-soft"
                          disabled={submitting}
                          onClick={() => handleApprove(cert, true)}
                        >
                          <CheckCircle2 size={14} /> <span>Approve &amp; Publish</span>
                        </button>
                        <button
                          type="button"
                          className="btn-soft"
                          disabled={submitting}
                          onClick={() => {
                            setActionCert(cert);
                            setActionType("changes");
                            setRemarks("");
                          }}
                        >
                          <AlertCircle size={14} /> <span>Request Changes</span>
                        </button>
                        <button
                          type="button"
                          className="btn-danger"
                          disabled={submitting}
                          onClick={() => {
                            setActionCert(cert);
                            setActionType("reject");
                            setRemarks("");
                          }}
                        >
                          <XCircle size={14} /> <span>Reject</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal
        open={Boolean(previewCert)}
        onClose={() => setPreviewCert(null)}
        title={previewCert ? `${previewCert.certificateId} — ${previewCert.studentName}` : "Certificate Preview"}
        wide
      >
        {previewCert && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className={previewTab === "visual" ? "btn-primary" : "btn-soft"} onClick={() => setPreviewTab("visual")}>
                  Certificate Design
                </button>
                <button type="button" className={previewTab === "pdf" ? "btn-primary" : "btn-soft"} onClick={() => setPreviewTab("pdf")}>
                  PDF Document
                </button>
              </div>
              <button type="button" className="btn-primary" onClick={() => downloadPdf(previewCert)}>
                <Download size={14} /> Download PDF
              </button>
            </div>

            {previewTab === "visual" ? (
              <CertificateTemplatePreview
                title={previewCert.title}
                certificateType={previewCert.certificateType}
                programName={previewCert.programName || previewCert.courseName}
                studentName={previewCert.studentName}
                studentId={previewCert.studentId}
                dept={previewCert.dept}
                year={previewCert.year}
                description={previewCert.description}
                issueDate={previewCert.issueDate}
                certificateId={previewCert.certificateId}
                signatory={previewCert.coordinatorName || previewCert.issuerName}
                templateId={previewCert.templateId}
                qrDataUrl={previewCert.qrDataUrl}
              />
            ) : previewLoading ? (
              <div style={{ padding: 40, textAlign: "center", color: "#5b705d" }}>Loading PDF preview...</div>
            ) : previewUrl ? (
              <iframe title="Certificate PDF" src={previewUrl} style={{ width: "100%", height: "68vh", border: "none", borderRadius: 10 }} />
            ) : (
              <div style={{ padding: 24, color: "#b91c1c" }}>PDF preview unavailable in browser; use Download PDF above.</div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(actionCert)}
        onClose={() => setActionCert(null)}
        title={actionType === "reject" ? "Reject Certificate" : "Request Corrections"}
      >
        {actionCert && (
          <form className="modal-form" onSubmit={handleRemarksSubmit}>
            <p style={{ fontSize: 13, color: "#5b705d" }}>
              Certificate: <strong>{actionCert.certificateId}</strong> ({actionCert.studentName})
            </p>
            <div>
              <label>Remarks *</label>
              <textarea
                rows={4}
                required
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Explain why this certificate is rejected or what needs correction..."
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="btn-soft" onClick={() => setActionCert(null)}>Cancel</button>
              <button type="submit" className={actionType === "reject" ? "btn-danger" : "btn-primary"} disabled={submitting}>
                {submitting ? "Submitting..." : actionType === "reject" ? "Confirm Reject" : "Send Request"}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
