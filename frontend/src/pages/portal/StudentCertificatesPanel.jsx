import React, { useEffect, useState } from "react";
import { Award, Download, Eye, QrCode, ExternalLink, FileText } from "lucide-react";
import { api } from "../../services/api";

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
        setError(err?.response?.data?.message || "Failed to load your certificates.");
      } finally {
        setLoading(false);
      }
    })();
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
      setPreviewUrl(URL.createObjectURL(new Blob([blob], { type: "application/pdf" })));
    } catch {
      setError("Failed to open PDF preview.");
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
      setError("Failed to download PDF.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-[#141E14] flex items-center gap-2">
          <Award className="w-6 h-6 text-[#5B7056]" />
          My Certificates
        </h2>
        <p className="text-sm text-[#6B7666] mt-1">
          View, download, and verify your official Hillsinai certificates.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-[#DCE3D7] p-12 text-center text-sm text-[#6B7666]">
          Loading your certificates...
        </div>
      ) : certs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#DCE3D7] p-12 text-center space-y-2">
          <Award className="w-10 h-10 text-[#9AA696] mx-auto" />
          <div className="font-semibold text-[#141E14]">No Published Certificates Yet</div>
          <p className="text-sm text-[#6B7666]">
            Approved certificates issued to you will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {certs.map((cert) => (
            <div
              key={cert._id}
              className="bg-white rounded-2xl border border-[#DCE3D7] p-5 flex flex-col justify-between gap-4 shadow-sm"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-[#E7ECE3] text-[#1C241B]">
                    {cert.certificateId}
                  </span>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    Verified & Published
                  </span>
                </div>
                <h3 className="text-lg font-bold text-[#141E14]">{cert.title}</h3>
                <div className="text-xs font-medium text-[#5B7056]">{cert.certificateType}</div>
                {cert.courseName && (
                  <p className="text-sm text-[#4E5A4A]">Course / Programme: {cert.courseName}</p>
                )}
                <p className="text-xs text-[#6B7666]">
                  Issued on: {cert.issueDate ? new Date(cert.issueDate).toLocaleDateString() : "—"}
                  {cert.validUntil ? ` · Valid until: ${new Date(cert.validUntil).toLocaleDateString()}` : ""}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F0F3ED]">
                <button
                  onClick={() => openPreview(cert)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE3D7] text-xs font-semibold text-[#141E14] hover:bg-[#F5F7F3]"
                >
                  <Eye className="w-3.5 h-3.5" /> Preview
                </button>
                <button
                  onClick={() => downloadPdf(cert)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1C241B] text-white text-xs font-semibold hover:bg-[#2A3528]"
                >
                  <Download className="w-3.5 h-3.5" /> Download PDF
                </button>
                <button
                  onClick={() => setQrCert(cert)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE3D7] text-xs font-semibold text-[#141E14] hover:bg-[#F5F7F3]"
                >
                  <QrCode className="w-3.5 h-3.5" /> QR Code
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {previewCert && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DCE3D7] flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-[#141E14]">
                <FileText className="w-5 h-5 text-[#5B7056]" />
                {previewCert.title}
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
                <div className="text-sm text-[#6B7666]">Loading certificate PDF...</div>
              ) : previewUrl ? (
                <iframe title="Student Certificate PDF" src={previewUrl} className="w-full h-[70vh] border-0" />
              ) : (
                <div className="text-sm text-red-600">Unable to display PDF.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {qrCert && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 text-center space-y-4">
            <h3 className="font-bold text-[#141E14]">Certificate Verification QR</h3>
            <p className="text-xs text-[#6B7666]">{qrCert.certificateId}</p>
            {qrCert.qrDataUrl ? (
              <img src={qrCert.qrDataUrl} alt="Verification QR" className="w-48 h-48 mx-auto rounded-xl border border-[#DCE3D7]" />
            ) : (
              <div className="text-xs text-[#6B7666]">QR available inside PDF.</div>
            )}
            <a
              href={`/verify-certificate/${qrCert.certificateId}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#5B7056] hover:underline"
            >
              Open Verification Page <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <div>
              <button
                onClick={() => setQrCert(null)}
                className="w-full py-2 rounded-xl bg-[#1C241B] text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
