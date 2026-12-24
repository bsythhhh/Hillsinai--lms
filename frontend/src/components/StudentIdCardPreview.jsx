import React from "react";
import { resolveMediaUrl } from "../services/api";

export default function StudentIdCardPreview({
  card = {},
  side = "front",
  qrDataUrl = ""
}) {
  const primary = card.design?.primaryColor || "#1C241B";
  const accent = card.design?.accentColor || "#91AA86";
  const bg = card.design?.bgColor || "#FFFFFF";
  const textCol = card.design?.textColor || "#141E14";

  const photoSrc = resolveMediaUrl(card.photoUrl || "");
  const zoom = Number(card.photoPosition?.zoom || 1);
  const offsetX = Number(card.photoPosition?.offsetX || 0);
  const offsetY = Number(card.photoPosition?.offsetY || 0);
  const effectiveQr = qrDataUrl || card.qrDataUrl || "";

  const cardShellStyle = {
    width: "100%",
    maxWidth: 320,
    minHeight: 480,
    background: bg,
    color: textCol,
    borderRadius: 18,
    overflow: "hidden",
    border: `1.5px solid ${accent}`,
    boxShadow: "0 16px 34px rgba(28, 36, 27, 0.14)",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    margin: "0 auto"
  };

  if (side === "back") {
    return (
      <div style={cardShellStyle} className="id-card-printable">
        <div>
          <div style={{ background: primary, padding: "14px 16px", textAlign: "center", borderBottom: `4px solid ${accent}` }}>
            <div style={{ color: "#FFFFFF", fontSize: 12, fontWeight: 800, letterSpacing: 1.2 }}>
              IDENTITY VERIFICATION &amp; DETAILS
            </div>
          </div>

          <div style={{ padding: "18px 18px 10px", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
            <div style={{ padding: 8, borderRadius: 12, border: `1.5px solid ${accent}`, background: "#FFFFFF" }}>
              {effectiveQr ? (
                <img src={effectiveQr} alt="ID Verification QR" style={{ width: 122, height: 122, display: "block" }} />
              ) : (
                <div style={{ width: 122, height: 122, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "#5b705d" }}>
                  QR Code
                </div>
              )}
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#5b705d", fontFamily: "monospace" }}>
              {card.cardCode || "HS-ID-PREVIEW"}
            </div>
          </div>

          <div style={{ padding: "4px 18px 14px", display: "flex", flexDirection: "column", gap: 10, fontSize: 11.5 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 10px", borderRadius: 10, background: "#f5f7f3" }}>
              <div>
                <div style={{ fontSize: 10, color: "#5b705d", fontWeight: 700 }}>ISSUE DATE</div>
                <strong>{card.issueDate || "—"}</strong>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 10, color: "#5b705d", fontWeight: 700 }}>VALID UNTIL</div>
                <strong>{card.expiryDate || "—"}</strong>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 10, fontWeight: 800, color: primary, letterSpacing: 0.8, marginBottom: 3 }}>
                IMPORTANT INSTRUCTIONS
              </div>
              <p style={{ margin: 0, fontSize: 11, lineHeight: 1.45, color: "#4E5A4A" }}>
                {card.instructions ||
                  "This card must be carried on campus at all times. Non-transferable. If found, please return to Hillsinai Administration."}
              </p>
            </div>

            <div>
              <div style={{ fontSize: 10, fontWeight: 800, color: primary, letterSpacing: 0.8, marginBottom: 3 }}>
                INSTITUTION ADDRESS &amp; CONTACT
              </div>
              <div style={{ fontSize: 11, color: "#4E5A4A", lineHeight: 1.4 }}>
                {card.institutionAddress || "Markaz Knowledge City, Kozhikode, Kerala 673580"}
              </div>
              <div style={{ fontSize: 11, color: "#4E5A4A", marginTop: 2 }}>
                {card.institutionContact || "+91 7025494000 · info@hillsinai.com"}
              </div>
            </div>
          </div>
        </div>

        <div>
          <div style={{ padding: "8px 18px 12px", display: "flex", justifyContent: "flex-end" }}>
            <div style={{ textAlign: "right" }}>
              <div style={{ width: 120, borderBottom: `1px solid ${accent}`, marginBottom: 4, marginLeft: "auto" }} />
              <div style={{ fontSize: 11, fontWeight: 700 }}>{card.authorizedSignatory || "Student Relation Officer"}</div>
              <div style={{ fontSize: 9.5, color: "#5b705d" }}>Authorized Signatory</div>
            </div>
          </div>
          <div style={{ background: primary, height: 14 }} />
        </div>
      </div>
    );
  }

  return (
    <div style={cardShellStyle} className="id-card-printable">
      <div>
        {/* Front Header */}
        <div
          style={{
            background: primary,
            padding: "14px 16px",
            display: "flex",
            alignItems: "center",
            gap: 10,
            borderBottom: `5px solid ${accent}`
          }}
        >
          <img
            src="/images/logo.png"
            alt="Hillsinai"
            style={{ width: 38, height: 38, objectFit: "contain", background: "#fff", borderRadius: 8, padding: 3 }}
          />
          <div>
            <div style={{ color: "#FFFFFF", fontSize: 11.5, fontWeight: 800, lineHeight: 1.2 }}>
              {card.institutionName || "HILLSINAI FINISHING SCHOOL & SMART CAMPUS"}
            </div>
            <div style={{ color: accent, fontSize: 9.5, fontWeight: 700, letterSpacing: 1, marginTop: 2 }}>
              OFFICIAL STUDENT IDENTITY CARD
            </div>
          </div>
        </div>

        {/* Photograph */}
        <div style={{ padding: "18px 18px 10px", display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div
            style={{
              width: 112,
              height: 132,
              borderRadius: 12,
              border: `3px solid ${accent}`,
              background: "#F5F7F3",
              overflow: "hidden",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            {photoSrc ? (
              <img
                src={photoSrc}
                alt={card.studentName || "Student"}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  transform: `scale(${zoom}) translate(${offsetX}px, ${offsetY}px)`,
                  transformOrigin: "center"
                }}
              />
            ) : (
              <span style={{ fontSize: 11, fontWeight: 700, color: "#991b1b", textAlign: "center", padding: 8 }}>
                Photo Not Uploaded
              </span>
            )}
          </div>

          <div style={{ marginTop: 12, textAlign: "center" }}>
            <div style={{ fontSize: 17, fontWeight: 800, color: textCol, lineHeight: 1.2 }}>
              {card.studentName || "Student Name"}
            </div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: primary, marginTop: 3 }}>
              ID No: {card.idCardNumber || `HS-${card.studentId || ""}`}
            </div>
          </div>
        </div>

        {/* Details Grid */}
        <div style={{ padding: "6px 18px 14px", display: "flex", flexDirection: "column", gap: 6, fontSize: 11.5 }}>
          {[
            ["Register No", card.registerNumber || card.studentId],
            ["Department", card.dept || "Work Integrated BCA"],
            ["Course", card.course || card.dept || "Work Integrated BCA"],
            ["Class / Year", card.year || "1st Year"],
            ["Academic Year", card.academicYear || "2026-2027"],
            ...(card.bloodGroup ? [["Blood Group", card.bloodGroup]] : [])
          ].map(([label, val]) => (
            <div key={label} style={{ display: "flex", justifyContent: "space-between", gap: 8, borderBottom: "1px dashed #e6ece2", paddingBottom: 4 }}>
              <span style={{ color: "#5b705d", fontWeight: 600 }}>{label}</span>
              <strong style={{ color: textCol, textAlign: "right" }}>{val || "—"}</strong>
            </div>
          ))}
        </div>
      </div>

      {/* Footer Strip */}
      <div style={{ background: primary, padding: "7px 14px", textAlign: "center", color: "#FFFFFF", fontSize: 10, fontWeight: 700, letterSpacing: 1 }}>
        {card.cardCode || "HILLSINAI SMART CAMPUS"}
      </div>
    </div>
  );
}
