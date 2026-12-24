const crypto = require("crypto");
const Student = require("../models/Student");
const StudentIdCard = require("../models/StudentIdCard");
const { generateIdCardQrDataUrl, buildIdCardPdfBuffer } = require("../utils/idCardPdf");
const { uploadBufferToPersistentStorage, streamGridFsMedia, deleteStoredMediaByUrl } = require("../utils/mediaStorage");
const { createNotification } = require("../utils/notify");

function buildVerificationUrl(req, cardCode) {
  const base =
    process.env.CLIENT_PUBLIC_URL ||
    (req.headers.origin ? req.headers.origin.replace(/\/$/, "") : "https://hillsinai-lms.vercel.app");
  return `${base}/verify-id-card/${encodeURIComponent(cardCode)}`;
}

async function generateUniqueCardCode() {
  const yr = new Date().getFullYear();
  for (let i = 0; i < 6; i++) {
    const code = crypto.randomBytes(3).toString("hex").toUpperCase();
    const candidate = `HS-ID-${yr}-${code}`;
    const exists = await StudentIdCard.exists({ cardCode: candidate });
    if (!exists) return candidate;
  }
  return `HS-ID-${yr}-${Date.now().toString(36).toUpperCase()}`;
}

async function regenerateAndStorePdf(card) {
  const pdfBuffer = await buildIdCardPdfBuffer(card);
  const uploaded = await uploadBufferToPersistentStorage({
    buffer: pdfBuffer,
    originalname: `${card.cardCode}.pdf`,
    mimetype: "application/pdf"
  });
  if (uploaded?.url) {
    if (card.pdfUrl && card.pdfUrl !== uploaded.url) {
      await deleteStoredMediaByUrl(card.pdfUrl);
    }
    card.pdfUrl = uploaded.url;
  }
  return pdfBuffer;
}

// ---------- SRO: DASHBOARD & LIST ----------
async function getSroIdCardDashboard(req, res, next) {
  try {
    const { search = "", dept = "All", year = "All", academicYear = "All", status = "All" } = req.query;
    const [students, cards] = await Promise.all([
      Student.find({}).sort({ year: 1, studentId: 1 }).lean(),
      StudentIdCard.find({}).lean()
    ]);

    const cardMap = Object.fromEntries(cards.map((c) => [c.studentId, c]));

    const combined = students.map((st) => {
      const card = cardMap[st.studentId] || null;
      const cardStatus = card ? card.status : "Not Created";
      return {
        student: st,
        card,
        effectivePhotoUrl: card?.photoUrl || st.photoUrl || "",
        cardStatus
      };
    });

    const stats = {
      totalStudents: students.length,
      created: cards.length,
      published: cards.filter((c) => c.status === "Published").length,
      pending: combined.filter((r) => !r.card || r.card.status === "Draft").length,
      draft: cards.filter((c) => c.status === "Draft").length,
      unpublished: cards.filter((c) => c.status === "Unpublished").length,
      revoked: cards.filter((c) => c.status === "Revoked").length
    };

    const q = String(search || "").trim().toLowerCase();
    const filtered = combined.filter((row) => {
      const st = row.student;
      const card = row.card;
      if (dept !== "All" && (card?.dept || st.dept) !== dept) return false;
      if (year !== "All" && (card?.year || st.year) !== year) return false;
      if (academicYear !== "All" && (card?.academicYear || "2026-2027") !== academicYear) return false;
      if (status !== "All" && row.cardStatus !== status) return false;
      if (q) {
        const hay = `${st.name} ${st.studentId} ${st.dept} ${card?.idCardNumber || ""} ${card?.cardCode || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    res.json({ success: true, stats, data: filtered });
  } catch (error) {
    next(error);
  }
}

// ---------- SRO: UPLOAD / REPLACE STUDENT PHOTOGRAPH ----------
async function uploadStudentPhoto(req, res, next) {
  try {
    const studentId = String(req.params.studentId || "").trim();
    const student = await Student.findOne({ studentId });
    if (!student) return res.status(404).json({ success: false, message: "Student record not found" });

    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ success: false, message: "Please select an image file (JPG, PNG, WEBP)" });
    }
    if (!String(req.file.mimetype || "").startsWith("image/")) {
      return res.status(400).json({ success: false, message: "Only image files are allowed for student photographs" });
    }

    const uploaded = await uploadBufferToPersistentStorage({
      buffer: req.file.buffer,
      originalname: req.file.originalname || `${studentId}-photo.jpg`,
      mimetype: req.file.mimetype || "image/jpeg"
    });

    if (student.photoUrl && student.photoUrl !== uploaded.url) {
      await deleteStoredMediaByUrl(student.photoUrl);
    }
    student.photoUrl = uploaded.url;
    await student.save();

    const card = await StudentIdCard.findOne({ studentId });
    if (card) {
      card.photoUrl = uploaded.url;
      card.updatedBy = req.user._id;
      card.publicationHistory.push({
        action: "Updated Student Photograph",
        actorName: req.user.name,
        actorRole: "sro"
      });
      await regenerateAndStorePdf(card);
      await card.save();
    }

    res.json({ success: true, photoUrl: uploaded.url, message: "Student photograph saved" });
  } catch (error) {
    next(error);
  }
}

// ---------- SRO: CREATE / SAVE DRAFT / EDIT ID CARD ----------
async function saveStudentIdCard(req, res, next) {
  try {
    const body = req.body || {};
    const studentId = String(body.studentId || "").trim();
    if (!studentId) return res.status(400).json({ success: false, message: "Student ID is required" });

    const student = await Student.findOne({ studentId });
    if (!student) return res.status(404).json({ success: false, message: "Student record not found" });

    let card = await StudentIdCard.findOne({ studentId });
    const isNew = !card;
    if (!card) {
      const cardCode = await generateUniqueCardCode();
      const verificationUrl = buildVerificationUrl(req, cardCode);
      const qrDataUrl = await generateIdCardQrDataUrl(verificationUrl);
      card = new StudentIdCard({
        cardCode,
        studentRef: student._id,
        studentId: student.studentId,
        studentName: body.studentName || student.name,
        registerNumber: body.registerNumber || student.studentId,
        idCardNumber: body.idCardNumber || `HS-${student.studentId}`,
        verificationUrl,
        qrDataUrl,
        issueDate: body.issueDate || new Date().toISOString().slice(0, 10),
        expiryDate: body.expiryDate || `${new Date().getFullYear() + 1}-05-31`,
        createdBy: req.user._id
      });
    }

    const fields = [
      "studentName",
      "registerNumber",
      "idCardNumber",
      "dept",
      "course",
      "year",
      "academicYear",
      "bloodGroup",
      "institutionName",
      "institutionAddress",
      "institutionContact",
      "authorizedSignatory",
      "instructions",
      "issueDate",
      "expiryDate"
    ];
    for (const f of fields) {
      if (body[f] !== undefined) card[f] = String(body[f]).trim();
    }
    if (body.photoUrl !== undefined) card.photoUrl = String(body.photoUrl).trim();
    if (!card.photoUrl && student.photoUrl) card.photoUrl = student.photoUrl;

    if (body.photoPosition && typeof body.photoPosition === "object") {
      card.photoPosition = {
        zoom: Number(body.photoPosition.zoom) || 1,
        offsetX: Number(body.photoPosition.offsetX) || 0,
        offsetY: Number(body.photoPosition.offsetY) || 0
      };
    }
    if (body.design && typeof body.design === "object") {
      card.design = {
        primaryColor: body.design.primaryColor || card.design?.primaryColor || "#1C241B",
        accentColor: body.design.accentColor || card.design?.accentColor || "#91AA86",
        bgColor: body.design.bgColor || card.design?.bgColor || "#FFFFFF",
        textColor: body.design.textColor || card.design?.textColor || "#141E14"
      };
    }
    if (body.bloodGroup !== undefined) {
      student.bloodGroup = String(body.bloodGroup).trim();
      await student.save();
    }

    card.updatedBy = req.user._id;
    card.publicationHistory.push({
      action: isNew ? "Created Draft ID Card" : "Edited ID Card Details",
      actorName: req.user.name,
      actorRole: "sro"
    });

    await regenerateAndStorePdf(card);
    await card.save();

    res.status(isNew ? 201 : 200).json({ success: true, data: card });
  } catch (error) {
    next(error);
  }
}

// ---------- SRO: PUBLISH / REPUBLISH ----------
async function publishStudentIdCard(req, res, next) {
  try {
    const studentId = String(req.params.studentId || "").trim();
    const student = await Student.findOne({ studentId });
    if (!student) return res.status(404).json({ success: false, message: "Student record not found" });

    let card = await StudentIdCard.findOne({ studentId });
    if (!card) {
      const cardCode = await generateUniqueCardCode();
      const verificationUrl = buildVerificationUrl(req, cardCode);
      const qrDataUrl = await generateIdCardQrDataUrl(verificationUrl);
      card = new StudentIdCard({
        cardCode,
        studentRef: student._id,
        studentId: student.studentId,
        studentName: student.name,
        registerNumber: student.studentId,
        idCardNumber: `HS-${student.studentId}`,
        dept: student.dept || "Work Integrated BCA",
        course: student.dept || "Work Integrated BCA",
        year: student.year || "1st Year",
        academicYear: "2026-2027",
        bloodGroup: student.bloodGroup || "",
        photoUrl: student.photoUrl || "",
        issueDate: new Date().toISOString().slice(0, 10),
        expiryDate: `${new Date().getFullYear() + 1}-05-31`,
        verificationUrl,
        qrDataUrl,
        createdBy: req.user._id
      });
    }

    const effectivePhoto = card.photoUrl || student.photoUrl || "";
    if (!effectivePhoto) {
      return res.status(400).json({
        success: false,
        message: "Photo Not Uploaded. Please upload the student's real photograph before publishing their ID card."
      });
    }
    card.photoUrl = effectivePhoto;

    const wasPublished = card.status === "Published";
    card.status = "Published";
    if (!card.publishedAt) card.publishedAt = new Date();
    if (wasPublished) card.republishedAt = new Date();
    card.revokedAt = null;
    card.revokeReason = "";
    card.updatedBy = req.user._id;
    card.publicationHistory.push({
      action: wasPublished ? "Republished Updated ID Card" : "Published ID Card",
      actorName: req.user.name,
      actorRole: "sro"
    });

    await regenerateAndStorePdf(card);
    await card.save();

    await createNotification({
      title: wasPublished ? "Student ID Card Updated" : "Digital Student ID Card Published",
      message: `Your official Hillsinai Student ID Card (${card.cardCode}) is now available in My ID Card.`,
      category: "update",
      targetRoles: ["student"],
      targetYear: card.year,
      targetStudentId: card.studentId,
      sourceId: card._id,
      linkTab: "my-id-card",
      createdByName: req.user.name
    });

    res.json({ success: true, data: card });
  } catch (error) {
    next(error);
  }
}

async function unpublishStudentIdCard(req, res, next) {
  try {
    const card = await StudentIdCard.findOne({ studentId: String(req.params.studentId || "").trim() });
    if (!card) return res.status(404).json({ success: false, message: "ID card not found" });
    card.status = "Unpublished";
    card.updatedBy = req.user._id;
    card.publicationHistory.push({
      action: "Unpublished ID Card",
      actorName: req.user.name,
      actorRole: "sro"
    });
    await card.save();
    res.json({ success: true, data: card });
  } catch (error) {
    next(error);
  }
}

async function revokeStudentIdCard(req, res, next) {
  try {
    const { reason = "Revoked by Student Relation Officer" } = req.body || {};
    const card = await StudentIdCard.findOne({ studentId: String(req.params.studentId || "").trim() });
    if (!card) return res.status(404).json({ success: false, message: "ID card not found" });
    card.status = "Revoked";
    card.revokedAt = new Date();
    card.revokeReason = String(reason).trim();
    card.updatedBy = req.user._id;
    card.publicationHistory.push({
      action: "Revoked ID Card",
      actorName: req.user.name,
      actorRole: "sro",
      note: card.revokeReason
    });
    await card.save();
    res.json({ success: true, data: card });
  } catch (error) {
    next(error);
  }
}

async function reactivateStudentIdCard(req, res, next) {
  try {
    const card = await StudentIdCard.findOne({ studentId: String(req.params.studentId || "").trim() });
    if (!card) return res.status(404).json({ success: false, message: "ID card not found" });
    if (!card.photoUrl) {
      return res.status(400).json({ success: false, message: "Photo Not Uploaded. Upload a real photograph first." });
    }
    card.status = "Published";
    card.revokedAt = null;
    card.revokeReason = "";
    card.republishedAt = new Date();
    card.updatedBy = req.user._id;
    card.publicationHistory.push({
      action: "Reactivated ID Card",
      actorName: req.user.name,
      actorRole: "sro"
    });
    await regenerateAndStorePdf(card);
    await card.save();
    res.json({ success: true, data: card });
  } catch (error) {
    next(error);
  }
}

// ---------- SRO: BULK INDIVIDUALIZED PUBLISHING ----------
async function bulkPublishStudentIdCards(req, res, next) {
  try {
    const { studentIds = [], templateSettings = {} } = req.body || {};
    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      return res.status(400).json({ success: false, message: "Select at least one student" });
    }

    const students = await Student.find({ studentId: { $in: studentIds } });
    const studentMap = Object.fromEntries(students.map((s) => [s.studentId, s]));
    const results = [];

    for (const sid of studentIds) {
      const student = studentMap[sid];
      if (!student) {
        results.push({ studentId: sid, name: sid, success: false, message: "Student record not found" });
        continue;
      }

      let card = await StudentIdCard.findOne({ studentId: sid });
      const effectivePhoto = card?.photoUrl || student.photoUrl || "";
      if (!effectivePhoto) {
        results.push({
          studentId: sid,
          name: student.name,
          success: false,
          message: "Photo Not Uploaded — skipped"
        });
        continue;
      }

      try {
        if (!card) {
          const cardCode = await generateUniqueCardCode();
          const verificationUrl = buildVerificationUrl(req, cardCode);
          const qrDataUrl = await generateIdCardQrDataUrl(verificationUrl);
          card = new StudentIdCard({
            cardCode,
            studentRef: student._id,
            studentId: student.studentId,
            studentName: student.name,
            registerNumber: student.studentId,
            idCardNumber: `HS-${student.studentId}`,
            dept: student.dept || "Work Integrated BCA",
            course: templateSettings.course || student.dept || "Work Integrated BCA",
            year: student.year || "1st Year",
            academicYear: templateSettings.academicYear || "2026-2027",
            bloodGroup: student.bloodGroup || "",
            photoUrl: effectivePhoto,
            issueDate: templateSettings.issueDate || new Date().toISOString().slice(0, 10),
            expiryDate: templateSettings.expiryDate || `${new Date().getFullYear() + 1}-05-31`,
            verificationUrl,
            qrDataUrl,
            createdBy: req.user._id
          });
        } else {
          card.photoUrl = effectivePhoto;
          if (templateSettings.academicYear) card.academicYear = templateSettings.academicYear;
          if (templateSettings.issueDate) card.issueDate = templateSettings.issueDate;
          if (templateSettings.expiryDate) card.expiryDate = templateSettings.expiryDate;
        }

        if (templateSettings.design) {
          card.design = { ...card.design, ...templateSettings.design };
        }
        const wasPub = card.status === "Published";
        card.status = "Published";
        if (!card.publishedAt) card.publishedAt = new Date();
        if (wasPub) card.republishedAt = new Date();
        card.updatedBy = req.user._id;
        card.publicationHistory.push({
          action: "Bulk Published Personalized ID Card",
          actorName: req.user.name,
          actorRole: "sro"
        });

        await regenerateAndStorePdf(card);
        await card.save();

        await createNotification({
          title: "Digital Student ID Card Published",
          message: `Your official Hillsinai Student ID Card (${card.cardCode}) is now available in My ID Card.`,
          category: "update",
          targetRoles: ["student"],
          targetYear: card.year,
          targetStudentId: card.studentId,
          sourceId: card._id,
          linkTab: "my-id-card",
          createdByName: req.user.name
        });

        results.push({ studentId: sid, name: student.name, success: true, cardCode: card.cardCode, message: "Published" });
      } catch (err) {
        results.push({ studentId: sid, name: student.name, success: false, message: err.message || "Failed" });
      }
    }

    res.json({ success: true, results });
  } catch (error) {
    next(error);
  }
}

// ---------- STUDENT: MY ID CARD ----------
async function getMyStudentIdCard(req, res, next) {
  try {
    const sid = req.user.studentId || req.user.campusId;
    const card = await StudentIdCard.findOne({ studentId: sid, status: "Published" }).lean();
    if (!card) {
      return res.json({
        success: true,
        published: false,
        message: "Your Student ID Card has not been published yet. Please contact the administration.",
        data: null
      });
    }
    res.json({ success: true, published: true, data: card });
  } catch (error) {
    next(error);
  }
}

// ---------- PROTECTED PDF STREAMING ----------
async function streamIdCardPdf(req, res, next) {
  try {
    const studentId = String(req.params.studentId || "").trim();
    const card = await StudentIdCard.findOne({ studentId });
    if (!card) return res.status(404).json({ success: false, message: "ID card not found" });

    const role = req.user.role;
    if (role === "student") {
      const sid = req.user.studentId || req.user.campusId;
      if (card.studentId !== sid || card.status !== "Published") {
        return res.status(403).json({ success: false, message: "Unauthorized access to ID card PDF" });
      }
    } else if (role !== "sro") {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }

    const download = req.query.download === "1";
    const disposition = download ? "attachment" : "inline";
    const gridMatch = String(card.pdfUrl || "").match(/\/api\/media\/([a-f0-9]{24})/i);
    if (gridMatch) {
      res.setHeader("Content-Disposition", `${disposition}; filename="${card.cardCode}.pdf"`);
      req.params.id = gridMatch[1];
      return streamGridFsMedia(req, res, next);
    }

    const pdfBuf = await regenerateAndStorePdf(card);
    await card.save();
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `${disposition}; filename="${card.cardCode}.pdf"`);
    return res.send(pdfBuf);
  } catch (error) {
    next(error);
  }
}

// ---------- PUBLIC QR VERIFICATION (NO PRIVATE DATA EXPOSED) ----------
async function verifyIdCardPublic(req, res, next) {
  try {
    const card = await StudentIdCard.findOne({ cardCode: String(req.params.cardCode || "").trim() })
      .select("cardCode institutionName studentName registerNumber dept course year academicYear issueDate expiryDate status")
      .lean();

    if (!card) {
      return res.status(404).json({
        success: false,
        verificationStatus: "Invalid",
        message: "Student ID Card not found"
      });
    }

    let verificationStatus = "Not Published";
    if (card.status === "Revoked") {
      verificationStatus = "Revoked";
    } else if (card.status === "Published") {
      const today = new Date().toISOString().slice(0, 10);
      verificationStatus = card.expiryDate && card.expiryDate < today ? "Expired" : "Active";
    }

    res.json({
      success: true,
      verificationStatus,
      data: {
        cardCode: card.cardCode,
        institutionName: card.institutionName,
        studentName: card.studentName,
        registerNumber: card.registerNumber,
        dept: card.dept,
        course: card.course,
        year: card.year,
        academicYear: card.academicYear,
        issueDate: card.issueDate,
        expiryDate: card.expiryDate
      }
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getSroIdCardDashboard,
  uploadStudentPhoto,
  saveStudentIdCard,
  publishStudentIdCard,
  unpublishStudentIdCard,
  revokeStudentIdCard,
  reactivateStudentIdCard,
  bulkPublishStudentIdCards,
  getMyStudentIdCard,
  streamIdCardPdf,
  verifyIdCardPublic
};
