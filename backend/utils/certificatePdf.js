const PDFDocument = require("pdfkit");
const QRCode = require("qrcode");

const TEMPLATE_PALETTES = {
  "classic-green": { primary: "#1b261d", accent: "#344535", border: "#91AA86", bg: "#f9fbf7" },
  "royal-gold": { primary: "#1b261d", accent: "#854d0e", border: "#ca8a04", bg: "#fffdf5" },
  "modern-minimal": { primary: "#0f172a", accent: "#344535", border: "#64748b", bg: "#ffffff" }
};

async function generateCertificateQrDataUrl(verificationUrl) {
  return QRCode.toDataURL(verificationUrl, {
    width: 180,
    margin: 1,
    color: { dark: "#1b261d", light: "#ffffff" }
  });
}

async function buildCertificatePdfBuffer(cert) {
  const palette = TEMPLATE_PALETTES[cert.templateId] || TEMPLATE_PALETTES["classic-green"];
  const qrDataUrl = cert.qrDataUrl || (await generateCertificateQrDataUrl(cert.verificationUrl || `https://hillsinai.com/verify-certificate/${cert.certificateId}`));
  const qrBase64 = qrDataUrl.replace(/^data:image\/png;base64,/, "");
  const qrBuffer = Buffer.from(qrBase64, "base64");

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 36 });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const W = doc.page.width;
    const H = doc.page.height;

    // Background & Double Institutional Border
    doc.rect(0, 0, W, H).fill(palette.bg);
    doc.lineWidth(6).strokeColor(palette.primary).rect(22, 22, W - 44, H - 44).stroke();
    doc.lineWidth(2).strokeColor(palette.border).rect(32, 32, W - 64, H - 64).stroke();

    // Header
    doc.fillColor(palette.accent).fontSize(13).font("Helvetica-Bold").text("HILLSINAI FINISHING SCHOOL & SMART CAMPUS", 0, 62, { align: "center" });
    doc.fillColor(palette.primary).fontSize(10).font("Helvetica").text("Markaz Knowledge City · Official Academic & Achievement Credential", 0, 80, { align: "center" });

    // Title
    doc.moveDown(1.2);
    doc.fillColor(palette.primary).fontSize(28).font("Helvetica-Bold").text(String(cert.title || "CERTIFICATE").toUpperCase(), 60, 114, { align: "center", width: W - 120 });
    doc.fillColor(palette.accent).fontSize(12).font("Helvetica-Bold").text(String(cert.certificateType || "Achievement"), 60, 152, { align: "center", width: W - 120 });

    // Recipient
    doc.fillColor("#4a5d4c").fontSize(12).font("Helvetica").text("THIS IS PROUDLY PRESENTED TO", 60, 188, { align: "center", width: W - 120 });
    doc.fillColor(palette.primary).fontSize(30).font("Helvetica-Bold").text(cert.studentName, 60, 210, { align: "center", width: W - 120 });
    doc.fillColor("#4a5d4c").fontSize(11).font("Helvetica").text(`Register No: ${cert.studentId}  |  Department: ${cert.dept}  |  Batch: ${cert.year}`, 60, 250, { align: "center", width: W - 120 });

    // Course & Description
    doc.fillColor(palette.accent).fontSize(13).font("Helvetica-Bold").text(cert.courseName, 80, 282, { align: "center", width: W - 160 });
    doc.fillColor("#344535").fontSize(11.5).font("Helvetica").text(cert.description, 95, 306, { align: "center", width: W - 190 });

    // Footer Metadata, Signatures, and QR Code
    const footerY = H - 150;

    // Left: Certificate ID & Dates
    doc.fillColor("#4a5d4c").fontSize(9.5).font("Helvetica-Bold").text(`Certificate ID: ${cert.certificateId}`, 56, footerY);
    doc.font("Helvetica").text(`Issue Date: ${cert.issueDate}`, 56, footerY + 16);
    if (cert.validUntil) {
      doc.text(`Valid Until: ${cert.validUntil}`, 56, footerY + 32);
    }
    doc.text(`Status: ${cert.status}`, 56, footerY + 48);

    // Center: Signatures
    doc.lineWidth(1).strokeColor(palette.border).moveTo(270, footerY + 34).lineTo(420, footerY + 34).stroke();
    doc.fillColor(palette.primary).fontSize(10).font("Helvetica-Bold").text(cert.issuerName || "Certificate Issuer", 270, footerY + 40, { width: 150, align: "center" });
    doc.fillColor("#5b705d").fontSize(8.5).font("Helvetica").text("Authorized Issuer", 270, footerY + 54, { width: 150, align: "center" });

    doc.lineWidth(1).strokeColor(palette.border).moveTo(455, footerY + 34).lineTo(615, footerY + 34).stroke();
    doc.fillColor(palette.primary).fontSize(10).font("Helvetica-Bold").text(cert.coordinatorName || "Pending Coordinator", 455, footerY + 40, { width: 160, align: "center" });
    doc.fillColor("#5b705d").fontSize(8.5).font("Helvetica").text(cert.coordinatorName ? "Approved by Coordinator" : "Coordinator Approval", 455, footerY + 54, { width: 160, align: "center" });

    // Right: QR Code
    doc.image(qrBuffer, W - 142, footerY - 12, { width: 82, height: 82 });
    doc.fillColor("#5b705d").fontSize(8).font("Helvetica").text("Scan to Verify", W - 142, footerY + 73, { width: 82, align: "center" });

    doc.end();
  });
}

module.exports = {
  generateCertificateQrDataUrl,
  buildCertificatePdfBuffer
};
