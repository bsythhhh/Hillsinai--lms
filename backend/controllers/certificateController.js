const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Student = require("../models/Student");
const Certificate = require("../models/Certificate");
const CertificateProgram = require("../models/CertificateProgram");
const { generateCertificateQrDataUrl, buildCertificatePdfBuffer } = require("../utils/certificatePdf");
const { uploadBufferToPersistentStorage, streamGridFsMedia, deleteStoredMediaByUrl } = require("../utils/mediaStorage");
const { createNotification } = require("../utils/notify");

// Login rate limiter for separate Certificate Issuing Portal (10 attempts / 15 min)
const issuerLoginAttempts = new Map();
function checkIssuerLoginRate(key) {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const entry = issuerLoginAttempts.get(key) || { count: 0, resetAt: now + windowMs };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + windowMs;
  }
  entry.count += 1;
  issuerLoginAttempts.set(key, entry);
  return entry.count <= 10;
}

function signToken(id) {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d"
  });
}

const PENDING_STATUSES = ["PENDING_APPROVAL", "Pending Approval"];
const GENERIC_DEPTS = new Set(["", "all", "academic", "administration", "general"]);

function getCoordinatorScope(user) {
  const hasExplicitYears = Array.isArray(user?.years) && user.years.length > 0;
  const years = hasExplicitYears ? user.years : null;
  const rawDept = String(user?.dept || "").trim();
  const dept = GENERIC_DEPTS.has(rawDept.toLowerCase()) ? "" : rawDept;
  return { years, dept };
}

function assertCoordinatorScope(user, cert) {
  if (cert.recipientRole === "teacher" || cert.year === "Faculty") return true;
  const scope = getCoordinatorScope(user);
  if (scope.years && cert.year && !scope.years.includes(cert.year)) return false;
  if (scope.dept && cert.dept && cert.dept.toLowerCase() !== scope.dept.toLowerCase()) return false;
  return true;
}

function buildVerificationUrl(req, certificateId) {
  const base =
    process.env.CLIENT_PUBLIC_URL ||
    (req.headers.origin ? req.headers.origin.replace(/\/$/, "") : "https://hillsinai-lms.vercel.app");
  return `${base}/verify-certificate/${encodeURIComponent(certificateId)}`;
}

async function generateUniqueCertId() {
  const year = new Date().getFullYear();
  for (let i = 0; i < 6; i++) {
    const code = crypto.randomBytes(3).toString("hex").toUpperCase();
    const candidate = `HS-CERT-${year}-${code}`;
    const exists = await Certificate.exists({ certificateId: candidate });
    if (!exists) return candidate;
  }
  return `HS-CERT-${year}-${Date.now().toString(36).toUpperCase()}`;
}

async function regenerateAndStorePdf(cert) {
  const pdfBuffer = await buildCertificatePdfBuffer(cert);
  const uploaded = await uploadBufferToPersistentStorage({
    buffer: pdfBuffer,
    originalname: `${cert.certificateId}.pdf`,
    mimetype: "application/pdf"
  });
  if (uploaded?.url) {
    if (cert.pdfUrl && cert.pdfUrl !== uploaded.url) {
      await deleteStoredMediaByUrl(cert.pdfUrl);
    }
    cert.pdfUrl = uploaded.url;
  }
  return pdfBuffer;
}

// ---------- SEPARATE ISSUER AUTH ----------
async function issuerLogin(req, res, next) {
  try {
    const { username = "", password = "" } = req.body || {};
    const cleanUser = String(username).trim();
    const rateKey = `${req.ip}:${cleanUser.toLowerCase()}`;
    if (!checkIssuerLoginRate(rateKey)) {
      return res.status(429).json({ success: false, message: "Too many login attempts. Please try again in 15 minutes." });
    }
    if (!cleanUser || !password) {
      return res.status(400).json({ success: false, message: "Username and password are required" });
    }

    const user = await User.findOne({
      role: "issuer",
      campusId: new RegExp(`^${cleanUser.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i")
    }).select("+password");

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: "Invalid issuer username or password" });
    }

    issuerLoginAttempts.delete(rateKey);
    const token = signToken(user._id);
    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        campusId: user.campusId,
        role: user.role,
        mustChangePassword: Boolean(user.mustChangePassword)
      }
    });
  } catch (error) {
    next(error);
  }
}

async function issuerChangePassword(req, res, next) {
  try {
    const { currentPassword = "", newPassword = "" } = req.body || {};
    if (!currentPassword || !newPassword || String(newPassword).length < 8) {
      return res.status(400).json({ success: false, message: "New password must be at least 8 characters long" });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ success: false, message: "New password must be different from your initial password" });
    }

    const user = await User.findById(req.user._id).select("+password");
    if (!user || user.role !== "issuer") {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }
    if (!(await user.matchPassword(currentPassword))) {
      return res.status(401).json({ success: false, message: "Current password is incorrect" });
    }

    user.password = newPassword;
    user.mustChangePassword = false;
    await user.save();

    res.json({
      success: true,
      message: "Password updated successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        campusId: user.campusId,
        role: user.role,
        mustChangePassword: false
      }
    });
  } catch (error) {
    next(error);
  }
}

function requirePasswordChanged(req, res, next) {
  return next();
}

// ---------- ISSUER PORTAL ENDPOINTS ----------
async function searchStudentsForIssuer(req, res, next) {
  try {
    const q = String(req.query.q || "").trim();
    const year = String(req.query.year || "").trim();
    const recipientRole = String(req.query.recipientRole || "student").trim().toLowerCase();

    if (recipientRole === "teacher") {
      const tQuery = { role: { $in: ["teacher", "faculty"] } };
      if (q) {
        tQuery.$or = [
          { name: { $regex: q, $options: "i" } },
          { campusId: { $regex: q, $options: "i" } },
          { designation: { $regex: q, $options: "i" } },
          { dept: { $regex: q, $options: "i" } }
        ];
      }
      const teachers = await User.find(tQuery)
        .select("campusId name dept designation years email")
        .sort({ campusId: 1 })
        .limit(200)
        .lean();
      const mapped = teachers.map((t) => ({
        studentId: t.campusId,
        name: t.name,
        dept: t.designation || t.dept || "Faculty",
        year: "Faculty",
        email: t.email || "",
        recipientRole: "teacher"
      }));
      return res.json({ success: true, data: mapped });
    }

    const query = {};
    if (year && year !== "All") {
      query.year = year;
    }
    if (q) {
      query.$or = [
        { name: { $regex: q, $options: "i" } },
        { studentId: { $regex: q, $options: "i" } },
        { dept: { $regex: q, $options: "i" } }
      ];
    }
    const students = await Student.find(query)
      .select("studentId name dept year email")
      .sort({ year: 1, studentId: 1 })
      .limit(200)
      .lean();
    res.json({ success: true, data: students.map((s) => ({ ...s, recipientRole: "student" })) });
  } catch (error) {
    next(error);
  }
}

async function listIssuerPrograms(req, res, next) {
  try {
    const programs = await CertificateProgram.find({ issuerId: req.user._id }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: programs });
  } catch (error) {
    next(error);
  }
}

async function createIssuerProgram(req, res, next) {
  try {
    const {
      name,
      certificateType = "Course Completion",
      defaultTitle = "Certificate of Excellence",
      description = "Has successfully demonstrated outstanding academic dedication and completed all programme milestones.",
      templateId = "classic-green"
    } = req.body || {};

    if (!String(name || "").trim()) {
      return res.status(400).json({ success: false, message: "Program name is required" });
    }

    const program = await CertificateProgram.create({
      name: String(name).trim(),
      certificateType: String(certificateType).trim() || "Course Completion",
      defaultTitle: String(defaultTitle).trim() || "Certificate of Excellence",
      description: String(description).trim(),
      templateId: ["classic-green", "royal-gold", "modern-minimal"].includes(templateId) ? templateId : "classic-green",
      issuerId: req.user._id,
      issuerName: req.user.name
    });

    res.status(201).json({ success: true, data: program });
  } catch (error) {
    next(error);
  }
}

async function deleteIssuerProgram(req, res, next) {
  try {
    const deleted = await CertificateProgram.findOneAndDelete({ _id: req.params.id, issuerId: req.user._id });
    if (!deleted) return res.status(404).json({ success: false, message: "Program not found" });
    res.json({ success: true, message: "Program deleted" });
  } catch (error) {
    next(error);
  }
}

async function listIssuerCertificates(req, res, next) {
  try {
    const { status = "all" } = req.query;
    const all = await Certificate.find({ issuerId: req.user._id }).sort({ updatedAt: -1 }).lean();
    const stats = {
      total: all.length,
      draft: all.filter((c) => c.status === "Draft").length,
      pending: all.filter((c) => PENDING_STATUSES.includes(c.status)).length,
      changesRequested: all.filter((c) => c.status === "Changes Requested").length,
      approved: all.filter((c) => c.status === "Approved").length,
      rejected: all.filter((c) => c.status === "Rejected").length,
      published: all.filter((c) => c.status === "Published").length
    };
    const data = status && status !== "all" ? all.filter((c) => c.status === status) : all;
    res.json({ success: true, stats, data });
  } catch (error) {
    next(error);
  }
}

async function createCertificate(req, res, next) {
  try {
    const {
      studentId,
      recipientRole = "student",
      title,
      certificateType = "Course Completion",
      programId = null,
      programName = "",
      courseName,
      description,
      issueDate,
      validUntil = "",
      templateId = "classic-green",
      submitForApproval = false
    } = req.body || {};

    const resolvedCourse = String(courseName || programName || "").trim();
    if (!studentId || !String(title || "").trim() || !resolvedCourse || !String(description || "").trim() || !issueDate) {
      return res.status(400).json({ success: false, message: "Recipient, title, program/course, description, and issue date are required" });
    }

    let recipient = null;
    const isTeacher = String(recipientRole).toLowerCase() === "teacher";
    if (isTeacher) {
      const teacher = await User.findOne({ campusId: String(studentId).trim(), role: { $in: ["teacher", "faculty"] } }).lean();
      if (!teacher) {
        return res.status(404).json({ success: false, message: "Selected teacher record not found in LMS" });
      }
      recipient = {
        studentId: teacher.campusId,
        name: teacher.name,
        dept: teacher.designation || teacher.dept || "Faculty",
        year: "Faculty",
        recipientRole: "teacher"
      };
    } else {
      const student = await Student.findOne({ studentId: String(studentId).trim() }).lean();
      if (!student) {
        return res.status(404).json({ success: false, message: "Selected student record not found in LMS" });
      }
      recipient = {
        studentId: student.studentId,
        name: student.name,
        dept: student.dept || "Work Integrated BCA",
        year: student.year || "1st Year",
        recipientRole: "student"
      };
    }

    const certificateId = await generateUniqueCertId();
    const verificationUrl = buildVerificationUrl(req, certificateId);
    const qrDataUrl = await generateCertificateQrDataUrl(verificationUrl);
    const status = submitForApproval ? "PENDING_APPROVAL" : "Draft";

    const cert = new Certificate({
      certificateId,
      recipientRole: recipient.recipientRole,
      studentId: recipient.studentId,
      studentName: recipient.name,
      dept: recipient.dept,
      year: recipient.year,
      title: String(title).trim(),
      certificateType: String(certificateType).trim(),
      programId: programId || null,
      programName: String(programName || resolvedCourse).trim(),
      courseName: resolvedCourse,
      description: String(description).trim(),
      issueDate: String(issueDate).trim(),
      validUntil: String(validUntil || "").trim(),
      templateId: ["classic-green", "royal-gold", "modern-minimal"].includes(templateId) ? templateId : "classic-green",
      status,
      issuerId: req.user._id,
      issuerName: req.user.name,
      verificationUrl,
      qrDataUrl,
      submittedAt: submitForApproval ? new Date() : null,
      auditLogs: [
        {
          action: submitForApproval ? "Created & Submitted for Coordinator Approval" : "Created Draft",
          actorId: req.user.campusId,
          actorName: req.user.name,
          actorRole: "issuer"
        }
      ]
    });

    await regenerateAndStorePdf(cert);
    await cert.save();

    if (submitForApproval) {
      await createNotification({
        title: `Certificate Approval Request: ${cert.studentName}`,
        message: `${req.user.name} submitted "${cert.title}" (${cert.certificateId}) for Coordinator approval.`,
        category: "update",
        targetRoles: ["coordinator"],
        targetYear: cert.year,
        sourceId: cert._id,
        linkTab: "certificate-approval",
        createdByName: req.user.name
      });
    }

    res.status(201).json({ success: true, data: cert });
  } catch (error) {
    next(error);
  }
}

async function updateIssuerCertificate(req, res, next) {
  try {
    const cert = await Certificate.findOne({ _id: req.params.id, issuerId: req.user._id });
    if (!cert) return res.status(404).json({ success: false, message: "Certificate not found" });
    if (!["Draft", "Rejected", "Changes Requested"].includes(cert.status)) {
      return res.status(400).json({ success: false, message: `Cannot edit certificate in '${cert.status}' status` });
    }

    const { title, certificateType, courseName, description, issueDate, validUntil, templateId } = req.body || {};
    if (title !== undefined) cert.title = String(title).trim() || cert.title;
    if (certificateType !== undefined) cert.certificateType = String(certificateType).trim() || cert.certificateType;
    if (courseName !== undefined) cert.courseName = String(courseName).trim() || cert.courseName;
    if (description !== undefined) cert.description = String(description).trim() || cert.description;
    if (issueDate !== undefined) cert.issueDate = String(issueDate).trim() || cert.issueDate;
    if (validUntil !== undefined) cert.validUntil = String(validUntil).trim();
    if (["classic-green", "royal-gold", "modern-minimal"].includes(templateId)) cert.templateId = templateId;

    cert.auditLogs.push({
      action: "Updated Certificate Details",
      actorId: req.user.campusId,
      actorName: req.user.name,
      actorRole: "issuer"
    });

    await regenerateAndStorePdf(cert);
    await cert.save();
    res.json({ success: true, data: cert });
  } catch (error) {
    next(error);
  }
}

async function deleteIssuerCertificate(req, res, next) {
  try {
    const cert = await Certificate.findOne({ _id: req.params.id, issuerId: req.user._id });
    if (!cert) return res.status(404).json({ success: false, message: "Certificate not found" });
    if (cert.pdfUrl) {
      await deleteStoredMediaByUrl(cert.pdfUrl);
    }
    await cert.deleteOne();
    res.json({ success: true, message: "Certificate deleted" });
  } catch (error) {
    next(error);
  }
}

async function submitCertificateForApproval(req, res, next) {
  try {
    const cert = await Certificate.findOne({ _id: req.params.id, issuerId: req.user._id });
    if (!cert) return res.status(404).json({ success: false, message: "Certificate not found" });
    if (!["Draft", "Rejected", "Changes Requested"].includes(cert.status)) {
      return res.status(400).json({ success: false, message: `Cannot submit certificate in '${cert.status}' status` });
    }

    cert.status = "PENDING_APPROVAL";
    cert.submittedAt = new Date();
    cert.rejectionRemarks = "";
    cert.changeRequestRemarks = "";
    cert.auditLogs.push({
      action: "Submitted for Coordinator Approval",
      actorId: req.user.campusId,
      actorName: req.user.name,
      actorRole: "issuer"
    });

    await regenerateAndStorePdf(cert);
    await cert.save();
    console.log(`[Certificates][Submit] id=${cert.certificateId} studentId=${cert.studentId} status=${cert.status}`);

    await createNotification({
      title: `Certificate Approval Request: ${cert.studentName}`,
      message: `${req.user.name} submitted "${cert.title}" (${cert.certificateId}) for approval.`,
      category: "update",
      targetRoles: ["coordinator"],
      targetYear: cert.year,
      sourceId: cert._id,
      linkTab: "certificate-approval",
      createdByName: req.user.name
    });

    res.json({ success: true, data: cert });
  } catch (error) {
    next(error);
  }
}

async function publishApprovedCertificate(req, res, next) {
  try {
    const cert = await Certificate.findOne({ _id: req.params.id, issuerId: req.user._id });
    if (!cert) return res.status(404).json({ success: false, message: "Certificate not found" });
    if (cert.status !== "Approved") {
      return res.status(400).json({ success: false, message: "Only Coordinator-approved certificates can be published" });
    }

    cert.status = "Published";
    cert.publishedAt = new Date();
    cert.auditLogs.push({
      action: "Published to Student Portal",
      actorId: req.user.campusId,
      actorName: req.user.name,
      actorRole: "issuer"
    });

    await regenerateAndStorePdf(cert);
    await cert.save();

    await createNotification({
      title: `Certificate Published: ${cert.title}`,
      message: `Your certificate (${cert.certificateId}) is now available in My Certificates.`,
      category: "update",
      targetRoles: [cert.recipientRole === "teacher" ? "teacher" : "student"],
      targetYear: cert.recipientRole === "teacher" ? "" : cert.year,
      targetStudentId: cert.studentId,
      sourceId: cert._id,
      linkTab: "my-certificates",
      createdByName: req.user.name
    });

    res.json({ success: true, data: cert });
  } catch (error) {
    next(error);
  }
}

// ---------- COORDINATOR APPROVAL ENDPOINTS ----------
async function listCoordinatorCertificates(req, res, next) {
  try {
    const scope = getCoordinatorScope(req.user);
    const query = {
      status: { $ne: "Draft" }
    };
    if (scope.years) {
      query.$or = [
        { recipientRole: "teacher" },
        { year: { $in: [...scope.years, "Faculty", "", null] } }
      ];
    }
    if (scope.dept) {
      query.$and = [
        {
          $or: [
            { recipientRole: "teacher" },
            { dept: new RegExp(`^${scope.dept.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") }
          ]
        }
      ];
    }

    const list = await Certificate.find(query).sort({ submittedAt: -1, updatedAt: -1 }).lean();
    console.log(
      `[Certificates][CoordinatorList] user=${req.user?.campusId || req.user?._id} years=${JSON.stringify(scope.years)} dept="${scope.dept}" count=${list.length}`
    );
    res.json({ success: true, count: list.length, data: list });
  } catch (error) {
    next(error);
  }
}

async function approveCertificate(req, res, next) {
  try {
    const cert = await Certificate.findById(req.params.id);
    if (!cert) return res.status(404).json({ success: false, message: "Certificate not found" });
    if (!assertCoordinatorScope(req.user, cert)) {
      return res.status(403).json({ success: false, message: "You can only approve certificates for your authorized classes/department" });
    }
    if (!PENDING_STATUSES.includes(cert.status)) {
      return res.status(400).json({ success: false, message: `Certificate is currently '${cert.status}', not Pending Approval` });
    }

    const autoPublish = req.body?.autoPublish !== false;
    cert.coordinatorId = req.user._id;
    cert.coordinatorName = req.user.name;
    cert.approvedAt = new Date();
    cert.status = autoPublish ? "Published" : "Approved";
    if (autoPublish) cert.publishedAt = new Date();

    cert.auditLogs.push({
      action: autoPublish ? "Coordinator Approved & Published to Student Portal" : "Coordinator Approved",
      actorId: req.user.campusId,
      actorName: req.user.name,
      actorRole: "coordinator"
    });

    await regenerateAndStorePdf(cert);
    await cert.save();

    await createNotification({
      title: `Certificate Approved: ${cert.certificateId}`,
      message: `${req.user.name} approved "${cert.title}" for ${cert.studentName}.`,
      category: "update",
      targetRoles: ["issuer"],
      sourceId: cert._id,
      createdByName: req.user.name
    });

    if (autoPublish) {
      await createNotification({
        title: `New Certificate Issued: ${cert.title}`,
        message: `Congratulations ${cert.studentName}! Your certificate (${cert.certificateId}) is now ready in My Certificates.`,
        category: "update",
        targetRoles: [cert.recipientRole === "teacher" ? "teacher" : "student"],
        targetYear: cert.recipientRole === "teacher" ? "" : cert.year,
        targetStudentId: cert.studentId,
        sourceId: cert._id,
        linkTab: "my-certificates",
        createdByName: req.user.name
      });
    }

    res.json({ success: true, data: cert });
  } catch (error) {
    next(error);
  }
}

async function rejectCertificate(req, res, next) {
  try {
    const { remarks = "" } = req.body || {};
    if (!String(remarks).trim()) {
      return res.status(400).json({ success: false, message: "Rejection remarks are required" });
    }
    const cert = await Certificate.findById(req.params.id);
    if (!cert) return res.status(404).json({ success: false, message: "Certificate not found" });
    if (!assertCoordinatorScope(req.user, cert)) {
      return res.status(403).json({ success: false, message: "Unauthorized class/department" });
    }
    if (!PENDING_STATUSES.includes(cert.status)) {
      return res.status(400).json({ success: false, message: "Only pending certificates can be rejected" });
    }

    cert.status = "Rejected";
    cert.coordinatorId = req.user._id;
    cert.coordinatorName = req.user.name;
    cert.rejectedAt = new Date();
    cert.rejectionRemarks = String(remarks).trim();
    cert.auditLogs.push({
      action: "Coordinator Rejected",
      actorId: req.user.campusId,
      actorName: req.user.name,
      actorRole: "coordinator",
      note: cert.rejectionRemarks
    });

    await cert.save();

    await createNotification({
      title: `Certificate Rejected: ${cert.certificateId}`,
      message: `${req.user.name} rejected "${cert.title}" (${cert.studentName}). Reason: ${cert.rejectionRemarks}`,
      category: "update",
      targetRoles: ["issuer"],
      sourceId: cert._id,
      createdByName: req.user.name
    });

    res.json({ success: true, data: cert });
  } catch (error) {
    next(error);
  }
}

async function requestCertificateChanges(req, res, next) {
  try {
    const { remarks = "" } = req.body || {};
    if (!String(remarks).trim()) {
      return res.status(400).json({ success: false, message: "Please enter correction details for the issuer" });
    }
    const cert = await Certificate.findById(req.params.id);
    if (!cert) return res.status(404).json({ success: false, message: "Certificate not found" });
    if (!assertCoordinatorScope(req.user, cert)) {
      return res.status(403).json({ success: false, message: "Unauthorized class/department" });
    }
    if (!PENDING_STATUSES.includes(cert.status)) {
      return res.status(400).json({ success: false, message: "Only pending certificates can be returned for changes" });
    }

    cert.status = "Changes Requested";
    cert.coordinatorId = req.user._id;
    cert.coordinatorName = req.user.name;
    cert.changeRequestRemarks = String(remarks).trim();
    cert.auditLogs.push({
      action: "Coordinator Requested Changes",
      actorId: req.user.campusId,
      actorName: req.user.name,
      actorRole: "coordinator",
      note: cert.changeRequestRemarks
    });

    await cert.save();

    await createNotification({
      title: `Changes Requested: ${cert.certificateId}`,
      message: `${req.user.name} requested corrections on "${cert.title}": ${cert.changeRequestRemarks}`,
      category: "update",
      targetRoles: ["issuer"],
      sourceId: cert._id,
      createdByName: req.user.name
    });

    res.json({ success: true, data: cert });
  } catch (error) {
    next(error);
  }
}

// ---------- ADMIN REVOCATION ----------
async function revokeCertificate(req, res, next) {
  try {
    const cert = await Certificate.findById(req.params.id);
    if (!cert) return res.status(404).json({ success: false, message: "Certificate not found" });
    cert.status = "Revoked";
    cert.revokedAt = new Date();
    cert.auditLogs.push({
      action: "Certificate Revoked by Admin",
      actorId: req.user.campusId,
      actorName: req.user.name,
      actorRole: "admin",
      note: String(req.body?.reason || "").trim()
    });
    await cert.save();
    res.json({ success: true, data: cert });
  } catch (error) {
    next(error);
  }
}

// ---------- STUDENT PORTAL ENDPOINT ----------
async function getMyStudentCertificates(req, res, next) {
  try {
    const sid = req.user.studentId || req.user.campusId;
    const list = await Certificate.find({ studentId: sid, status: "Published" })
      .select("certificateId title certificateType courseName description issueDate validUntil templateId status coordinatorName issuerName publishedAt qrDataUrl verificationUrl pdfUrl")
      .sort({ publishedAt: -1, createdAt: -1 })
      .lean();
    res.json({ success: true, count: list.length, data: list });
  } catch (error) {
    next(error);
  }
}

// ---------- PROTECTED PDF STREAMING ----------
async function streamCertificatePdf(req, res, next) {
  try {
    const cert = await Certificate.findById(req.params.id);
    if (!cert) return res.status(404).json({ success: false, message: "Certificate not found" });

    const role = req.user.role;
    if (role === "student" || role === "teacher" || role === "faculty") {
      const sid = req.user.studentId || req.user.campusId;
      if (cert.studentId !== sid || cert.status !== "Published") {
        return res.status(403).json({ success: false, message: "Unauthorized access to certificate PDF" });
      }
    } else if (role === "issuer") {
      if (String(cert.issuerId) !== String(req.user._id)) {
        return res.status(403).json({ success: false, message: "Unauthorized" });
      }
    } else if (role === "coordinator") {
      if (!assertCoordinatorScope(req.user, cert) || cert.status === "Draft") {
        return res.status(403).json({ success: false, message: "Unauthorized" });
      }
    } else if (role !== "admin") {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }

    const download = req.query.download === "1";
    const disposition = download ? "attachment" : "inline";
    const gridMatch = String(cert.pdfUrl || "").match(/\/api\/media\/([a-f0-9]{24})/i);
    if (gridMatch) {
      res.setHeader("Content-Disposition", `${disposition}; filename="${cert.certificateId}.pdf"`);
      req.params.id = gridMatch[1];
      return streamGridFsMedia(req, res, next);
    }

    const pdfBuf = await regenerateAndStorePdf(cert);
    await cert.save();
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `${disposition}; filename="${cert.certificateId}.pdf"`);
    return res.send(pdfBuf);
  } catch (error) {
    next(error);
  }
}

// ---------- PUBLIC QR VERIFICATION (NO PRIVATE DATA EXPOSED) ----------
async function verifyCertificatePublic(req, res, next) {
  try {
    const cert = await Certificate.findOne({ certificateId: String(req.params.certificateId || "").trim() })
      .select("certificateId studentName title certificateType courseName issueDate validUntil status")
      .lean();

    if (!cert) {
      return res.status(404).json({
        success: false,
        verificationStatus: "Invalid",
        message: "Certificate not found"
      });
    }

    const verificationStatus =
      cert.status === "Published"
        ? "Verified"
        : cert.status === "Revoked"
        ? "Revoked"
        : "Not Published";

    res.json({
      success: true,
      verificationStatus,
      data: {
        certificateId: cert.certificateId,
        studentName: cert.studentName,
        title: cert.title,
        certificateType: cert.certificateType,
        courseName: cert.courseName,
        issueDate: cert.issueDate,
        validUntil: cert.validUntil || ""
      }
    });
  } catch (error) {
    next(error);
  }
}

async function deleteCoordinatorCertificate(req, res, next) {
  try {
    const cert = await Certificate.findById(req.params.id);
    if (!cert) return res.status(404).json({ success: false, message: "Certificate not found" });
    if (!assertCoordinatorScope(req.user, cert)) {
      return res.status(403).json({ success: false, message: "Unauthorized class/department" });
    }
    if (cert.pdfUrl) await deleteStoredMediaByUrl(cert.pdfUrl);
    await cert.deleteOne();
    res.json({ success: true, message: "Certificate deleted by coordinator" });
  } catch (error) {
    next(error);
  }
}

async function deleteMyStudentCertificate(req, res, next) {
  try {
    const sid = req.user.studentId || req.user.campusId;
    const cert = await Certificate.findOne({
      _id: req.params.id,
      studentId: sid
    });
    if (!cert) return res.status(404).json({ success: false, message: "Certificate not found" });
    if (cert.pdfUrl) await deleteStoredMediaByUrl(cert.pdfUrl);
    await cert.deleteOne();
    res.json({ success: true, message: "Certificate deleted" });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  issuerLogin,
  issuerChangePassword,
  requirePasswordChanged,
  searchStudentsForIssuer,
  listIssuerPrograms,
  createIssuerProgram,
  deleteIssuerProgram,
  listIssuerCertificates,
  createCertificate,
  updateIssuerCertificate,
  deleteIssuerCertificate,
  submitCertificateForApproval,
  publishApprovedCertificate,
  listCoordinatorCertificates,
  approveCertificate,
  rejectCertificate,
  requestCertificateChanges,
  deleteCoordinatorCertificate,
  revokeCertificate,
  getMyStudentCertificates,
  deleteMyStudentCertificate,
  streamCertificatePdf,
  verifyCertificatePublic
};
