import React, { useEffect, useState } from "react";
import { Award, Download, Eye, QrCode, ExternalLink, Trash2 } from "lucide-react";
import { api } from "../../services/api";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";
import CertificateTemplatePreview from "../../components/CertificateTemplatePreview";

export default function StudentCertificatesPanel() {
  const [certs, setCerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [previewCert, setPreviewCert] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [qrCert, setQrCert] = useState(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await api.studentListCertificates();
        const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        setCerts(list);
      } catch (err) {
        setError(err?.response?.data?.message || err.message || "Failed to load your certificates.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    const handleDelete = async (cert) => {
    if (!window.confirm(`Delete certificate ${cert.certificateId}?`)) return;
    try {
      await api.studentDeleteCertificate(cert._id);
      setCerts((prev) => prev.filter((c) => c._id !== cert._id));
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to delete certificate.");
    }
  };

  return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const openPreview = async (cert) => {
    setPreviewCert(cert);
    setPreviewLoading(true);
    setPreviewUrl("");
    try {
      const rawBlob = await api.getCertificatePdfBlob(cert._id, false);
      const pdfBlob = rawBlob.type === "application/pdf" ? rawBlob : new Blob([rawBlob], { type: "application/pdf" });
      setPreviewUrl(URL.createObjectURL(pdfBlob));
    } catch {
      setError("Failed to open PDF preview.");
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
      setError("Failed to download PDF.");
    }
  };

  const handleDelete = async (cert) => {
    if (!window.confirm(`Delete certificate ${cert.certificateId}?`)) return;
    try {
      await api.studentDeleteCertificate(cert._id);
      setCerts((prev) => prev.filter((c) => c._id !== cert._id));
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to delete certificate.");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box">
        <div className="card-box-head" style={{ marginBottom: 0 }}>
          <div>
            <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Award size={20} color="#344535" />
              My Certificates
            </h3>
            <p>View, download, and verify your official Hillsinai certificates.</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="card-box" style={{ background: "#fef2f2", borderColor: "#fecaca", color: "#b91c1c", fontSize: 13.5 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="card-box" style={{ padding: 36, textAlign: "center", color: "#5b705d" }}>
          Loading your certificates...
        </div>
      ) : certs.length === 0 ? (
        <div className="card-box">
          <EmptyState
            iconComponent={Award}
            title="No Published Certificates Yet"
            description="Approved certificates issued to you will appear here automatically."
          />
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 16 }}>
          {certs.map((cert) => (
            <div key={cert._id} className="card-box" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 14 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className="badge badge-sage" style={{ fontFamily: "monospace" }}>{cert.certificateId}</span>
                  <span className="badge badge-success">Verified &amp; Published</span>
                </div>
                <strong style={{ fontSize: 16.5, color: "#141e14" }}>{cert.title}</strong>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: "#5b7056" }}>{cert.certificateType}</div>
                {cert.courseName && <div style={{ fontSize: 13.5, color: "#344535" }}>Programme: {cert.courseName}</div>}
                <div style={{ fontSize: 12, color: "#5b705d" }}>
                  Issued: {cert.issueDate ? new Date(cert.issueDate).toLocaleDateString() : "—"}
                  {cert.validUntil ? ` · Valid until: ${new Date(cert.validUntil).toLocaleDateString()}` : ""}
                </div>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, paddingTop: 10, borderTop: "1px solid #eef2ec" }}>
                <button type="button" className="btn-soft" onClick={() => openPreview(cert)}>
                  <Eye size={14} /> <span>Preview</span>
                </button>
                <button type="button" className="btn-primary" onClick={() => downloadPdf(cert)}>
                  <Download size={14} /> <span>Download PDF</span>
                </button>
                <button type="button" className="btn-soft" onClick={() => setQrCert(cert)}>
                  <QrCode size={14} /> <span>QR Code</span>
                </button>
                <button type="button" className="btn-danger" onClick={() => handleDelete(cert)}>
                  <Trash2 size={14} /> <span>Delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={Boolean(previewCert)} onClose={() => setPreviewCert(null)} title={previewCert?.title || "Certificate Preview"} wide>
        {previewCert && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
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
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="btn-primary" onClick={() => downloadPdf(previewCert)}>
                <Download size={14} /> Download Official PDF
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(qrCert)} onClose={() => setQrCert(null)} title="Certificate Verification QR">
        {qrCert && (
          <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            <div style={{ fontSize: 13, color: "#5b705d", fontFamily: "monospace" }}>{qrCert.certificateId}</div>
            {qrCert.qrDataUrl ? (
              <img src={qrCert.qrDataUrl} alt="Verification QR" style={{ width: 190, height: 190, borderRadius: 12, border: "1px solid #dfe6dc" }} />
            ) : (
              <div style={{ fontSize: 12.5, color: "#5b705d" }}>QR available inside PDF.</div>
            )}
            <a
              href={`/verify-certificate/${qrCert.certificateId}`}
              target="_blank"
              rel="noreferrer"
              style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: "#344535" }}
            >
              Open Verification Page <ExternalLink size={14} />
            </a>
          </div>
        )}
      </Modal>
    </div>
  );
}
