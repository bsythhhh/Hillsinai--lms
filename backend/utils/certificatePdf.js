const PDFDocument = require("pdfkit");
const QRCode = require("qrcode");

const TEMPLATE_PALETTES = {
  "classic-green": {
    primary: "#1C241B",
    secondary: "#344535",
    ribbon: "#91AA86",
    seal: "#C8A951",
    bg: "#FFFFFF"
  },
  "royal-gold": {
    primary: "#1C241B",
    secondary: "#5B4A1E",
    ribbon: "#D4AF37",
    seal: "#E5C158",
    bg: "#FFFFFF"
  },
  "modern-minimal": {
    primary: "#141E14",
    secondary: "#4E5A4A",
    ribbon: "#A8BCA0",
    seal: "#91AA86",
    bg: "#FFFFFF"
  }
};

async function generateCertificateQrDataUrl(verificationUrl) {
  return QRCode.toDataURL(verificationUrl, {
    width: 180,
    margin: 1,
    color: { dark: "#1C241B", light: "#FFFFFF" }
  });
}

async function buildCertificatePdfBuffer(cert) {
  const palette = TEMPLATE_PALETTES[cert.templateId] || TEMPLATE_PALETTES["classic-green"];
  const qrDataUrl =
    cert.qrDataUrl ||
    (await generateCertificateQrDataUrl(
      cert.verificationUrl || `https://hillsinai-lms.vercel.app/verify-certificate/${cert.certificateId}`
    ));
  const qrBase64 = qrDataUrl.replace(/^data:image\/png;base64,/, "");
  const qrBuffer = Buffer.from(qrBase64, "base64");

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 0 });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const W = doc.page.width; // ~841.89
    const H = doc.page.height; // ~595.28

    // Clean white background
    doc.rect(0, 0, W, H).fill(palette.bg);

    // Secondary sweeping ribbon curve (sage / gold accent on right)
    doc.save();
    doc
      .moveTo(W * 0.65, 0)
      .bezierCurveTo(W * 0.78, H * 0.32, W * 0.68, H * 0.72, W * 0.42, H)
      .lineTo(W, H)
      .lineTo(W, 0)
      .closePath()
      .fill(palette.ribbon);
    doc.restore();

    // Primary sweeping dark Hillsinai curve on right
    doc.save();
    doc
      .moveTo(W * 0.79, 0)
      .bezierCurveTo(W * 0.80, H * 0.42, W * 0.68, H * 0.78, W * 0.45, H)
      .lineTo(W, H)
      .lineTo(W, 0)
      .closePath()
      .fill(palette.primary);
    doc.restore();

    // L-shaped thin framing lines (top-left and bottom-left)
    doc.lineWidth(1.5).strokeColor(palette.primary);
    // Top-left L
    doc.moveTo(42, 130).lineTo(42, 40).lineTo(W * 0.74, 40).stroke();
    // Bottom-left L
    doc.moveTo(42, H - 130).lineTo(42, H - 40).lineTo(W * 0.39, H - 40).stroke();

    // Institution header
    doc
      .fillColor(palette.secondary)
      .fontSize(10.5)
      .font("Helvetica-Bold")
      .text("HILLSINAI FINISHING SCHOOL & SMART CAMPUS", 76, 68, { characterSpacing: 1.5 });

    // Main CERTIFICATE heading
    doc
      .fillColor(palette.primary)
      .fontSize(38)
      .font("Helvetica-Bold")
      .text("CERTIFICATE", 76, 102, { characterSpacing: 4 });

    // Subtitle (e.g. OF ACHIEVEMENT / certificateType)
    doc
      .fillColor(palette.secondary)
      .fontSize(13)
      .font("Helvetica-Bold")
      .text(String(cert.certificateType || "OF ACHIEVEMENT").toUpperCase(), 78, 150, { characterSpacing: 2.2 });

    // Certificate Title & Program
    const programLabel = cert.programName || cert.courseName || "";
    doc
      .fillColor("#4E5A4A")
      .fontSize(11)
      .font("Helvetica-Bold")
      .text(`${cert.title || "Certificate of Excellence"}${programLabel ? `  ·  ${programLabel}` : ""}`, 78, 182, {
        width: W * 0.56
      });

    // Recipient Name (elegant italic script style)
    doc
      .fillColor(palette.primary)
      .fontSize(34)
      .font("Times-BoldItalic")
      .text(cert.studentName || "Student Name", 78, 222, { width: W * 0.56 });

    // Student ID / Dept / Year
    doc
      .fillColor("#5B7056")
      .fontSize(10.5)
      .font("Helvetica")
      .text(`Register No: ${cert.studentId}   |   ${cert.dept || ""}   |   ${cert.year || ""}`, 78, 266, {
        width: W * 0.56
      });

    // Description
    doc
      .fillColor("#4E5A4A")
      .fontSize(11)
      .font("Helvetica")
      .text(cert.description || "", 78, 294, { width: W * 0.54, lineGap: 4 });

    // Date & Signature at bottom-left
    const footerY = H - 122;
    doc.fillColor(palette.primary).fontSize(10).font("Helvetica-Bold").text("DATE", 78, footerY, { characterSpacing: 1.5 });
    doc.fillColor("#4E5A4A").fontSize(11).font("Helvetica").text(cert.issueDate || "", 78, footerY + 20);
    if (cert.validUntil) {
      doc.fillColor("#6B7666").fontSize(9).text(`Valid Until: ${cert.validUntil}`, 78, footerY + 38);
    }

    doc
      .fillColor(palette.primary)
      .fontSize(10)
      .font("Helvetica-Bold")
      .text("SIGNATURE", 245, footerY, { characterSpacing: 1.5 });
    doc.lineWidth(1).strokeColor("#91AA86").moveTo(245, footerY + 30).lineTo(395, footerY + 30).stroke();
    doc
      .fillColor("#4E5A4A")
      .fontSize(9.5)
      .font("Helvetica-Bold")
      .text(cert.coordinatorName || cert.issuerName || "Authorized Signatory", 245, footerY + 36, { width: 160 });
    doc
      .fillColor("#6B7666")
      .fontSize(8.5)
      .font("Helvetica")
      .text(cert.coordinatorName ? "Approved by Coordinator" : "Hillsinai Authority", 245, footerY + 50, { width: 160 });

    // Right dark panel: Seal + QR Code + Certificate ID
    const sealX = W - 128;
    const sealY = H * 0.58;
    doc.circle(sealX, sealY, 44).fill(palette.seal);
    doc.lineWidth(1.5).strokeColor("#FFFFFF").circle(sealX, sealY, 37).stroke();
    doc.lineWidth(1).strokeColor(palette.primary).circle(sealX, sealY, 18).stroke();
    doc.fillColor(palette.primary).fontSize(7).font("Helvetica-Bold").text("HILLSINAI", sealX - 30, sealY - 4, {
      width: 60,
      align: "center"
    });

    // QR Code in white badge at bottom-right
    const qrX = W - 166;
    const qrY = H - 134;
    doc.roundedRect(qrX - 6, qrY - 6, 88, 88, 8).fill("#FFFFFF");
    doc.image(qrBuffer, qrX, qrY, { width: 76, height: 76 });
    doc
      .fillColor("#E5ECE2")
      .fontSize(7.5)
      .font("Helvetica-Bold")
      .text(cert.certificateId || "", qrX - 24, qrY + 88, { width: 124, align: "center" });

    doc.end();
  });
}

module.exports = {
  generateCertificateQrDataUrl,
  buildCertificatePdfBuffer
};
