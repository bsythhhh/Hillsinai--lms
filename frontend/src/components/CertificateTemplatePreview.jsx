import React from "react";

const PALETTES = {
  "classic-green": { primary: "#1C241B", secondary: "#344535", ribbon: "#91AA86", seal: "#C8A951" },
  "royal-gold": { primary: "#1C241B", secondary: "#5B4A1E", ribbon: "#D4AF37", seal: "#E5C158" },
  "modern-minimal": { primary: "#141E14", secondary: "#4E5A4A", ribbon: "#A8BCA0", seal: "#91AA86" }
};

export default function CertificateTemplatePreview({
  title = "Certificate of Excellence",
  certificateType = "Course Completion",
  programName = "",
  studentName = "Select a Student",
  studentId = "",
  dept = "",
  year = "",
  description = "",
  issueDate = "",
  certificateId = "PREVIEW",
  signatory = "Authorized Signatory",
  templateId = "classic-green",
  qrDataUrl = ""
}) {
  const palette = PALETTES[templateId] || PALETTES["classic-green"];

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: "1.414 / 1",
        minHeight: 320,
        background: "#ffffff",
        borderRadius: 14,
        overflow: "hidden",
        border: "1px solid #dce3d7",
        boxShadow: "0 14px 32px rgba(28, 36, 27, 0.12)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "clamp(18px, 4%, 36px)"
      }}
    >
      {/* Curved right waves matching reference model in Hillsinai colors */}
      <svg
        viewBox="0 0 1000 707"
        preserveAspectRatio="none"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      >
        <path
          d="M 660 0 C 785 225, 685 510, 425 707 L 1000 707 L 1000 0 Z"
          fill={palette.ribbon}
        />
        <path
          d="M 795 0 C 805 295, 685 550, 455 707 L 1000 707 L 1000 0 Z"
          fill={palette.primary}
        />
        {/* Top-left & bottom-left L-shaped framing lines */}
        <polyline points="46,160 46,44 745,44" fill="none" stroke={palette.primary} strokeWidth="2.5" />
        <polyline points="46,545 46,663 395,663" fill="none" stroke={palette.primary} strokeWidth="2.5" />
      </svg>

      {/* Main Content (Left) */}
      <div style={{ position: "relative", zIndex: 2, maxWidth: "63%", paddingLeft: "3%", paddingTop: "2%" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <img src="/images/logo.png" alt="Hillsinai" style={{ width: 26, height: 26, objectFit: "contain" }} />
          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, color: palette.secondary }}>
            HILLSINAI SMART CAMPUS
          </span>
        </div>

        <div style={{ fontSize: "clamp(20px, 3vw, 32px)", fontWeight: 800, letterSpacing: 3, color: palette.primary, lineHeight: 1.05 }}>
          CERTIFICATE
        </div>
        <div style={{ fontSize: "clamp(10px, 1.3vw, 13px)", fontWeight: 700, letterSpacing: 2, color: palette.secondary, marginTop: 4, textTransform: "uppercase" }}>
          {certificateType}
        </div>

        <div style={{ fontSize: 11.5, fontWeight: 700, color: "#4E5A4A", marginTop: 10 }}>
          {title}{programName ? ` · ${programName}` : ""}
        </div>

        <div
          style={{
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontStyle: "italic",
            fontWeight: 700,
            fontSize: "clamp(22px, 3.1vw, 34px)",
            color: palette.primary,
            marginTop: 14,
            lineHeight: 1.15
          }}
        >
          {studentName}
        </div>

        {studentId && (
          <div style={{ fontSize: 11, color: "#5B7056", marginTop: 4 }}>
            Reg No: {studentId} {dept ? `· ${dept}` : ""} {year ? `· ${year}` : ""}
          </div>
        )}

        <p style={{ fontSize: 11.5, color: "#4E5A4A", lineHeight: 1.5, marginTop: 10, marginBottom: 0 }}>
          {description}
        </p>
      </div>

      {/* Bottom Footer (Date & Signature) */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          maxWidth: "56%",
          paddingLeft: "3%",
          paddingBottom: "2%",
          display: "flex",
          gap: 32,
          flexWrap: "wrap",
          alignItems: "flex-end"
        }}
      >
        <div>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, color: palette.primary }}>DATE</div>
          <div style={{ fontSize: 12, color: "#4E5A4A", marginTop: 4 }}>{issueDate || "—"}</div>
        </div>
        <div>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, color: palette.primary }}>SIGNATURE</div>
          <div style={{ width: 130, borderBottom: "1px solid #91AA86", marginTop: 14, marginBottom: 4 }} />
          <div style={{ fontSize: 10.5, fontWeight: 600, color: "#4E5A4A" }}>{signatory}</div>
        </div>
      </div>

      {/* Right Seal & QR */}
      <div
        style={{
          position: "absolute",
          right: "5%",
          bottom: "9%",
          zIndex: 2,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10
        }}
      >
        <div
          style={{
            width: 58,
            height: 58,
            borderRadius: "50%",
            background: palette.seal,
            border: "2px solid #fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 8,
            fontWeight: 800,
            color: palette.primary,
            boxShadow: "0 4px 12px rgba(0,0,0,0.2)"
          }}
        >
          HILLSINAI
        </div>
        {qrDataUrl && (
          <div style={{ background: "#fff", padding: 4, borderRadius: 6 }}>
            <img src={qrDataUrl} alt="QR" style={{ width: 52, height: 52, display: "block" }} />
          </div>
        )}
        <span style={{ fontSize: 9, color: "#E5ECE2", fontFamily: "monospace" }}>{certificateId}</span>
      </div>
    </div>
  );
}
