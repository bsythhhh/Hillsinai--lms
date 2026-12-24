import React, { useEffect, useState } from "react";
import { CreditCard, Download, ExternalLink, Printer, QrCode } from "lucide-react";
import { api } from "../../services/api";
import EmptyState from "../../components/EmptyState";
import Modal from "../../components/Modal";
import StudentIdCardPreview from "../../components/StudentIdCardPreview";

export default function StudentIdCardPanel({ showToast }) {
  const [card, setCard] = useState(null);
  const [emptyMsg, setEmptyMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [side, setSide] = useState("front");
  const [qrOpen, setQrOpen] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await api.studentGetMyIdCard();
        if (res.published && res.data) {
          setCard(res.data);
          setEmptyMsg("");
        } else {
          setCard(null);
          setEmptyMsg(res.message || "Your Student ID Card has not been published yet. Please contact the administration.");
        }
      } catch (err) {
        setEmptyMsg(err?.response?.data?.message || "Could not load your Student ID Card.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleDownloadPdf = async () => {
    if (!card) return;
    try {
      const raw = await api.getIdCardPdfBlob(card.studentId, true);
      const blob = raw.type === "application/pdf" ? raw : new Blob([raw], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${card.cardCode || "Student-ID-Card"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      showToast?.("Failed to download ID card PDF", "error");
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card-box">
        <div className="card-box-head" style={{ marginBottom: 0 }}>
          <div>
            <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <CreditCard size={20} color="#344535" />
              My Student ID Card
            </h3>
            <p>View your official Hillsinai Digital Student ID Card, download PDF, or print.</p>
          </div>
          {card && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn-soft" onClick={() => setQrOpen(true)}>
                <QrCode size={14} /> <span>QR Verification</span>
              </button>
              <button type="button" className="btn-soft" onClick={handlePrint}>
                <Printer size={14} /> <span>Print ID Card</span>
              </button>
              <button type="button" className="btn-primary" onClick={handleDownloadPdf}>
                <Download size={14} /> <span>Download PDF</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <div className="card-box" style={{ padding: 36, textAlign: "center", color: "#5b705d" }}>
          Loading your Student ID Card...
        </div>
      ) : !card ? (
        <div className="card-box">
          <EmptyState
            iconComponent={CreditCard}
            title="Student ID Card Not Published"
            description={emptyMsg || "Your Student ID Card has not been published yet. Please contact the administration."}
          />
        </div>
      ) : (
        <div className="card-box" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className={side === "front" ? "btn-primary" : "btn-soft"} onClick={() => setSide("front")}>
              Front Side
            </button>
            <button type="button" className={side === "back" ? "btn-primary" : "btn-soft"} onClick={() => setSide("back")}>
              Back Side
            </button>
          </div>

          <StudentIdCardPreview card={card} side={side} />

          <div style={{ fontSize: 12.5, color: "#5b705d", textAlign: "center" }}>
            Card ID: <strong>{card.cardCode}</strong> · Valid from <strong>{card.issueDate}</strong> to <strong>{card.expiryDate}</strong>
          </div>
        </div>
      )}

      <Modal open={qrOpen} title="Student ID Verification QR" onClose={() => setQrOpen(false)}>
        {card && (
          <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            <div style={{ fontSize: 13, color: "#5b705d", fontFamily: "monospace" }}>{card.cardCode}</div>
            {card.qrDataUrl && (
              <img src={card.qrDataUrl} alt="ID Verification QR" style={{ width: 190, height: 190, borderRadius: 12, border: "1px solid #dfe6dc" }} />
            )}
            <a
              href={`/verify-id-card/${card.cardCode}`}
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
