import React, { useEffect, useState } from "react";
import { Award, CheckCircle2, XCircle, AlertCircle, Eye, Download, RefreshCw, FileText } from "lucide-react";
import { api } from "../../services/api";

const STATUS_TABS = ["Pending Approval", "Approved", "Published", "Changes Requested", "Rejected", "All"];
const isPendingStatus = (status) => status === "PENDING_APPROVAL" || status === "Pending Approval";

export default function CoordinatorCertificatesPanel() {
  const [certs, setCerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("Pending Approval");
  const [search, setSearch] = useState("");
  const [previewCert, setPreviewCert] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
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
      setMessage({ type: "error", text: err?.response?.data?.message || "Failed to load certificates." });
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
    setPreviewLoading(true);
    setPreviewUrl("");
    try {
      const blob = await api.getCertificatePdfBlob(cert._id, false);
      const url = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
      setPreviewUrl(url);
    } catch (err) {
      setMessage({ type: "error", text: "Could not load PDF preview." });
    } finally {
      setPreviewLoading(false);
    }
  };

  const downloadPdf = async (cert) => {
    try {
      const blob = await api.getCertificatePdfBlob(cert._id, true);
      const url = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${cert.certificateId || "certificate"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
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
      setMessage({ type: "error", text: err?.response?.data?.message || "Failed to approve certificate." });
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
      setMessage({ type: "error", text: err?.response?.data?.message || "Action failed." });
    } finally {
      setSubmitting(false);
    }
  };

  const counts = {
    pending: certs.filter((c) => isPendingStatus(c.status)).length,
    approved: certs.filter((c) => c.status === "Approved" || c.status === "Published").length,
    rejected: certs.filter((c) => c.status === "Rejected" || c.status === "Changes Requested").length,
  };

  const filtered = certs.filter((c) => {
    const matchesStatus =
      filterStatus === "All" ||
      (filterStatus === "Pending Approval" ? isPendingStatus(c.status) : c.status === filterStatus);
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (c.studentName || "").toLowerCase().includes(q) ||
      (c.studentId || "").toLowerCase().includes(q) ||
      (c.certificateId || "").toLowerCase().includes(q) ||
      (c.title || "").toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#141E14] flex items-center gap-2">
            <Award className="w-6 h-6 text-[#5B7056]" />
            Certificate Approval
          </h2>
          <p className="text-sm text-[#6B7666] mt-1">
            Review, verify, approve, or request corrections for certificates submitted by the Issuing Portal.
          </p>
        </div>
        <button
          onClick={loadCertificates}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#DCE3D7] bg-white text-sm font-semibold text-[#141E14] hover:bg-[#F5F7F3] transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {message.text && (
        <div
          className={`p-3.5 rounded-xl text-sm font-medium border ${
            message.type === "error"
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#DCE3D7] p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#6B7666]">Pending Approval</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{counts.pending}</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#DCE3D7] p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#6B7666]">Approved / Published</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">{counts.approved}</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#DCE3D7] p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#6B7666]">Rejected / Changes</div>
          <div className="text-2xl font-bold text-red-600 mt-1">{counts.rejected}</div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#DCE3D7] p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab}
                onClick={() => setFilterStatus(tab)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  filterStatus === tab
                    ? "bg-[#1C241B] text-white"
                    : "bg-[#F5F7F3] text-[#4E5A4A] hover:bg-[#E7ECE3]"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, register no, or certificate ID..."
            className="w-full lg:w-72 px-3.5 py-2 rounded-xl border border-[#DCE3D7] text-sm focus:outline-none focus:ring-2 focus:ring-[#5B7056]"
          />
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-[#6B7666]">Loading certificates...</div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#6B7666]">
            No certificates found under "{filterStatus}".
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((cert) => (
              <div
                key={cert._id}
                className="p-4 rounded-2xl border border-[#E6ECE2] bg-[#FAFBF9] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-[#E7ECE3] text-[#1C241B]">
                      {cert.certificateId}
                    </span>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                        cert.status === "Published" || cert.status === "Approved"
                          ? "bg-emerald-100 text-emerald-800"
                          : isPendingStatus(cert.status)
                          ? "bg-amber-100 text-amber-800"
                          : cert.status === "Rejected" || cert.status === "Revoked"
                          ? "bg-red-100 text-red-700"
                          : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {isPendingStatus(cert.status) ? "Pending Approval" : cert.status}
                    </span>
                    <span className="text-xs text-[#6B7666]">{cert.certificateType}</span>
                  </div>
                  <h3 className="font-bold text-[#141E14] text-base">{cert.title}</h3>
                  <p className="text-sm text-[#4E5A4A]">
                    Student: <strong>{cert.studentName}</strong> ({cert.studentId}) &middot; {cert.dept || "N/A"} &middot; {cert.year || "N/A"}
                  </p>
                  <p className="text-xs text-[#6B7666]">
                    Course: {cert.courseName || "—"} &middot; Issue Date:{" "}
                    {cert.issueDate ? new Date(cert.issueDate).toLocaleDateString() : "—"} &middot; Issuer:{" "}
                    {cert.issuerName || "Certificate Issuer"}
                  </p>
                  {cert.rejectionRemarks && (
                    <p className="text-xs text-red-600 mt-1">Remarks: {cert.rejectionRemarks}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => openPreview(cert)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE3D7] bg-white text-xs font-semibold text-[#141E14] hover:bg-[#F5F7F3]"
                  >
                    <Eye className="w-3.5 h-3.5" /> Preview PDF
                  </button>
                  <button
                    onClick={() => downloadPdf(cert)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE3D7] bg-white text-xs font-semibold text-[#141E14] hover:bg-[#F5F7F3]"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </button>
                  {isPendingStatus(cert.status) && (
                    <>
                      <button
                        disabled={submitting}
                        onClick={() => handleApprove(cert, false)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        disabled={submitting}
                        onClick={() => handleApprove(cert, true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1C241B] text-white text-xs font-semibold hover:bg-[#2A3528] disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Publish
                      </button>
                      <button
                        disabled={submitting}
                        onClick={() => {
                          setActionCert(cert);
                          setActionType("changes");
                          setRemarks("");
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-50"
                      >
                        <AlertCircle className="w-3.5 h-3.5" /> Request Changes
                      </button>
                      <button
                        disabled={submitting}
                        onClick={() => {
                          setActionCert(cert);
                          setActionType("reject");
                          setRemarks("");
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {previewCert && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DCE3D7] flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-[#141E14]">
                <FileText className="w-5 h-5 text-[#5B7056]" />
                {previewCert.certificateId} — {previewCert.studentName}
              </div>
              <button
                onClick={() => setPreviewCert(null)}
                className="px-3 py-1 rounded-lg text-sm font-semibold text-[#6B7666] hover:bg-[#F5F7F3]"
              >
                Close
              </button>
            </div>
            <div className="flex-1 min-h-[460px] bg-[#F5F7F3] flex items-center justify-center">
              {previewLoading ? (
                <div className="text-sm text-[#6B7666]">Loading PDF preview...</div>
              ) : previewUrl ? (
                <iframe title="Certificate PDF" src={previewUrl} className="w-full h-[70vh] border-0" />
              ) : (
                <div className="text-sm text-red-600">Preview unavailable.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {actionCert && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={handleRemarksSubmit} className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#141E14]">
              {actionType === "reject" ? "Reject Certificate" : "Request Corrections"}
            </h3>
            <p className="text-xs text-[#6B7666]">
              Certificate: <strong>{actionCert.certificateId}</strong> ({actionCert.studentName})
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#4E5A4A] mb-1">Remarks *</label>
              <textarea
                rows={4}
                required
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Explain why this certificate is rejected or what needs correction..."
                className="w-full px-3.5 py-2 rounded-xl border border-[#DCE3D7] text-sm focus:outline-none focus:ring-2 focus:ring-[#5B7056]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActionCert(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE3D7] text-xs font-semibold text-[#4E5A4A]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white ${
                  actionType === "reject" ? "bg-red-600 hover:bg-red-700" : "bg-amber-600 hover:bg-amber-700"
                }`}
              >
                {submitting ? "Submitting..." : actionType === "reject" ? "Confirm Reject" : "Send Request"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
