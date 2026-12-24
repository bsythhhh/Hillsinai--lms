const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const PDFDocument = require("pdfkit");
const QRCode = require("qrcode");

async function generateIdCardQrDataUrl(verificationUrl) {
  return QRCode.toDataURL(verificationUrl, {
    width: 180,
    margin: 1,
    color: { dark: "#1C241B", light: "#FFFFFF" }
  });
}

async function readGridFsBuffer(fileId) {
  if (!mongoose.connection?.db || !mongoose.Types.ObjectId.isValid(fileId)) return null;
  const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "media" });
  return new Promise((resolve) => {
    const chunks = [];
    const stream = bucket.openDownloadStream(new mongoose.Types.ObjectId(fileId));
    stream.on("data", (c) => chunks.push(c));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", () => resolve(null));
  });
}

async function fetchImageBuffer(url) {
  if (!url) return null;
  const gridMatch = String(url).match(/\/api\/media\/([a-f0-9]{24})/i);
  if (gridMatch) {
    return readGridFsBuffer(gridMatch[1]);
  }
  if (/^https?:\/\//i.test(url)) {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      return Buffer.from(await res.arrayBuffer());
    } catch {
      return null;
    }
  }
  return null;
}

function getLogoBuffer() {
  const candidates = [
    path.join(__dirname, "..", "..", "frontend", "public", "images", "logo.png"),
    path.join(__dirname, "..", "public", "images", "logo.png")
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        return fs.readFileSync(p);
      } catch {
        // ignore
      }
    }
  }
  return null;
}

async function buildIdCardPdfBuffer(card) {
  const qrDataUrl =
    card.qrDataUrl ||
    (await generateIdCardQrDataUrl(
      card.verificationUrl || `https://hillsinai-lms.vercel.app/verify-id-card/${card.cardCode}`
    ));
  const qrBuffer = Buffer.from(qrDataUrl.replace(/^data:image\/png;base64,/, ""), "base64");
  const photoBuffer = await fetchImageBuffer(card.photoUrl);
  const logoBuffer = getLogoBuffer();

  const primary = card.design?.primaryColor || "#1C241B";
  const accent = card.design?.accentColor || "#91AA86";
  const bg = card.design?.bgColor || "#FFFFFF";
  const textCol = card.design?.textColor || "#141E14";

  // Standard CR80 portrait ratio scaled cleanly for crisp printing (243pt x 384pt)
  const W = 243;
  const H = 384;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: [W, H], margin: 0 });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // ===== PAGE 1: FRONT SIDE =====
    doc.rect(0, 0, W, H).fill(bg);
    doc.rect(0, 0, W, 68).fill(primary);
    doc.rect(0, 68, W, 5).fill(accent);

    if (logoBuffer) {
      try {
        doc.image(logoBuffer, 14, 14, { width: 32, height: 32 });
      } catch {
        // ignore non-png logo edge cases
      }
    }

    doc
      .fillColor("#FFFFFF")
      .font("Helvetica-Bold")
      .fontSize(8.5)
      .text(String(card.institutionName || "HILLSINAI SMART CAMPUS").toUpperCase(), 52, 16, {
        width: W - 64,
        align: "left"
      });
    doc
      .fillColor(accent)
      .font("Helvetica-Bold")
      .fontSize(7)
      .text("OFFICIAL STUDENT IDENTITY CARD", 52, 42, { width: W - 64 });

    // Student Photograph Box
    const photoX = (W - 92) / 2;
    const photoY = 86;
    doc.roundedRect(photoX - 3, photoY - 3, 98, 114, 8).fill(accent);
    doc.roundedRect(photoX, photoY, 92, 108, 6).fill("#F5F7F3");
    if (photoBuffer) {
      try {
        doc.save();
        doc.roundedRect(photoX, photoY, 92, 108, 6).clip();
        doc.image(photoBuffer, photoX, photoY, { fit: [92, 108], align: "center", valign: "center" });
        doc.restore();
      } catch {
        doc.fillColor("#5B7056").fontSize(8).text("Photo", photoX, photoY + 48, { width: 92, align: "center" });
      }
    } else {
      doc.fillColor("#991B1B").font("Helvetica-Bold").fontSize(8).text("Photo Not Uploaded", photoX, photoY + 48, { width: 92, align: "center" });
    }

    // Student Name & Details
    doc.fillColor(textCol).font("Helvetica-Bold").fontSize(12.5).text(card.studentName || "", 14, 210, {
      width: W - 28,
      align: "center"
    });
    doc.fillColor(primary).font("Helvetica-Bold").fontSize(8.5).text(`ID: ${card.idCardNumber || card.studentId}`, 14, 232, {
      width: W - 28,
      align: "center"
    });

    const rows = [
      ["Register No", card.registerNumber || card.studentId],
      ["Department", card.dept || "Work Integrated BCA"],
      ["Course", card.course || card.dept || "BCA"],
      ["Class / Year", card.year || "1st Year"],
      ["Academic Year", card.academicYear || "2026-2027"]
    ];
    if (card.bloodGroup) rows.push(["Blood Group", card.bloodGroup]);

    let ry = 252;
    for (const [label, val] of rows) {
      doc.fillColor("#5B7056").font("Helvetica-Bold").fontSize(7.2).text(`${label}:`, 18, ry, { width: 72 });
      doc.fillColor(textCol).font("Helvetica").fontSize(7.5).text(String(val || "—"), 92, ry, { width: W - 110 });
      ry += 15;
    }

    doc.rect(0, H - 18, W, 18).fill(primary);
    doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(7).text(card.cardCode || "", 0, H - 12, {
      width: W,
      align: "center"
    });

    // ===== PAGE 2: BACK SIDE =====
    doc.addPage({ size: [W, H], margin: 0 });
    doc.rect(0, 0, W, H).fill(bg);
    doc.rect(0, 0, W, 42).fill(primary);
    doc.rect(0, 42, W, 4).fill(accent);
    doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(8.5).text("IDENTITY VERIFICATION & DETAILS", 12, 16, {
      width: W - 24,
      align: "center"
    });

    // QR Code
    const qrSize = 104;
    const qrX = (W - qrSize) / 2;
    doc.roundedRect(qrX - 6, 58, qrSize + 12, qrSize + 12, 8).lineWidth(1).strokeColor(accent).stroke();
    doc.image(qrBuffer, qrX, 64, { width: qrSize, height: qrSize });
    doc.fillColor("#5B7056").font("Helvetica-Bold").fontSize(7).text(`Scan QR to Verify · ${card.cardCode}`, 14, 174, {
      width: W - 28,
      align: "center"
    });

    // Issue & Expiry Dates
    doc.fillColor(textCol).font("Helvetica-Bold").fontSize(7.5).text(`Issue Date: ${card.issueDate}`, 18, 196, { width: 100 });
    doc.text(`Valid Until: ${card.expiryDate}`, 124, 196, { width: 102, align: "right" });

    // Instructions
    doc.fillColor(primary).font("Helvetica-Bold").fontSize(7.5).text("IMPORTANT INSTRUCTIONS", 18, 218);
    doc.fillColor("#4E5A4A").font("Helvetica").fontSize(7).text(card.instructions || "", 18, 230, {
      width: W - 36,
      lineGap: 2
    });

    // Address & Contact
    doc.fillColor(primary).font("Helvetica-Bold").fontSize(7.5).text("INSTITUTION ADDRESS & CONTACT", 18, 282);
    doc.fillColor("#4E5A4A").font("Helvetica").fontSize(7).text(card.institutionAddress || "", 18, 294, { width: W - 36 });
    doc.text(card.institutionContact || "", 18, 314, { width: W - 36 });

    // Authorized Signature
    doc.lineWidth(1).strokeColor(accent).moveTo(W - 125, H - 44).lineTo(W - 18, H - 44).stroke();
    doc.fillColor(textCol).font("Helvetica-Bold").fontSize(7.5).text(card.authorizedSignatory || "Student Relation Officer", W - 140, H - 38, {
      width: 122,
      align: "right"
    });
    doc.fillColor("#5B7056").font("Helvetica").fontSize(6.5).text("Authorized Signatory", W - 140, H - 28, {
      width: 122,
      align: "right"
    });

    doc.rect(0, H - 14, W, 14).fill(primary);
    doc.end();
  });
}

module.exports = {
  generateIdCardQrDataUrl,
  buildIdCardPdfBuffer
};
