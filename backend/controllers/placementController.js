const jwt = require("jsonwebtoken");
const PlacementOpportunity = require("../models/PlacementOpportunity");
const PlacementApplication = require("../models/PlacementApplication");
const Student = require("../models/Student");
const { uploadBufferToPersistentStorage, streamGridFsMedia, deleteStoredMediaByUrl } = require("../utils/mediaStorage");
const { createNotification } = require("../utils/notify");

const GENERIC_DEPTS = new Set(["", "all", "academic", "administration", "general"]);

function getCoordinatorScope(user) {
  const hasYears = Array.isArray(user?.years) && user.years.length > 0;
  const years = hasYears ? user.years : null;
  const rawDept = String(user?.dept || "").trim();
  const dept = GENERIC_DEPTS.has(rawDept.toLowerCase()) ? "" : rawDept;
  return { years, dept };
}

function isStudentEligible(opp, student) {
  const years = Array.isArray(opp.eligibleYears) && opp.eligibleYears.length ? opp.eligibleYears : ["1st Year", "2nd Year", "3rd Year"];
  const yearMatch = !student?.year || years.includes(student.year);
  const oppDept = String(opp.eligibleDepartment || "All").trim().toLowerCase();
  const stDept = String(student?.dept || "").trim().toLowerCase();
  const deptMatch = oppDept === "all" || !oppDept || !stDept || oppDept === stDept;
  return yearMatch && deptMatch;
}

function parseSkills(skillsInput) {
  if (Array.isArray(skillsInput)) return skillsInput.map((s) => String(s).trim()).filter(Boolean);
  return String(skillsInput || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseYears(yearsInput) {
  if (Array.isArray(yearsInput) && yearsInput.length) return yearsInput;
  const raw = String(yearsInput || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return raw.length ? raw : ["1st Year", "2nd Year", "3rd Year"];
}

// ---------- COORDINATOR: OPPORTUNITIES ----------
async function listCoordinatorOpportunities(req, res, next) {
  try {
    const opportunities = await PlacementOpportunity.find({}).sort({ createdAt: -1 }).lean();
    const counts = await PlacementApplication.aggregate([
      { $group: { _id: "$opportunityId", total: { $sum: 1 } } }
    ]);
    const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.total]));
    const data = opportunities.map((o) => ({ ...o, applicationCount: countMap[String(o._id)] || 0 }));
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

async function createOpportunity(req, res, next) {
  try {
    const body = req.body || {};
    const {
      academicYear,
      companyName,
      companyLogoUrl = "",
      opportunityType = "Internship",
      title,
      jobRole,
      companyDescription = "",
      jobDescription,
      eligibilityCriteria = "",
      requiredSkills = [],
      eligibleDepartment = "All",
      eligibleYears = ["1st Year", "2nd Year", "3rd Year"],
      salaryOrStipend = "",
      location = "",
      applicationDeadline,
      interviewDate = "",
      interviewTime = "",
      interviewVenue = "",
      contactInfo = "",
      additionalInstructions = "",
      status = "Draft"
    } = body;

    if (!academicYear || !companyName || !title || !jobRole || !jobDescription || !applicationDeadline) {
      return res.status(400).json({
        success: false,
        message: "Academic year, company name, title, job role, job description, and deadline are required"
      });
    }

    const finalStatus = status === "Published" ? "Published" : "Draft";
    const opp = await PlacementOpportunity.create({
      academicYear: String(academicYear).trim(),
      companyName: String(companyName).trim(),
      companyLogoUrl: String(companyLogoUrl || "").trim(),
      opportunityType,
      title: String(title).trim(),
      jobRole: String(jobRole).trim(),
      companyDescription: String(companyDescription || "").trim(),
      jobDescription: String(jobDescription).trim(),
      eligibilityCriteria: String(eligibilityCriteria || "").trim(),
      requiredSkills: parseSkills(requiredSkills),
      eligibleDepartment: String(eligibleDepartment || "All").trim(),
      eligibleYears: parseYears(eligibleYears),
      salaryOrStipend: String(salaryOrStipend || "").trim(),
      location: String(location || "").trim(),
      applicationDeadline: String(applicationDeadline).trim(),
      interviewDate: String(interviewDate || "").trim(),
      interviewTime: String(interviewTime || "").trim(),
      interviewVenue: String(interviewVenue || "").trim(),
      contactInfo: String(contactInfo || "").trim(),
      additionalInstructions: String(additionalInstructions || "").trim(),
      status: finalStatus,
      publishedAt: finalStatus === "Published" ? new Date() : null,
      createdBy: req.user._id,
      createdByName: req.user.name
    });

    if (finalStatus === "Published") {
      await notifyEligibleStudents(opp, req.user.name);
    }

    res.status(201).json({ success: true, data: opp });
  } catch (error) {
    next(error);
  }
}

async function notifyEligibleStudents(opp, actorName) {
  const years = opp.eligibleYears || ["1st Year", "2nd Year", "3rd Year"];
  for (const yr of years) {
    await createNotification({
      title: `${opp.opportunityType}: ${opp.companyName} — ${opp.title}`,
      message: `Role: ${opp.jobRole} · Deadline: ${opp.applicationDeadline}. Open Internship & Placement to apply.`,
      category: "update",
      targetRoles: ["student"],
      targetYear: yr,
      sourceId: opp._id,
      linkTab: "internship-placement",
      createdByName: actorName
    });
  }
}

async function updateOpportunity(req, res, next) {
  try {
    const opp = await PlacementOpportunity.findById(req.params.id);
    if (!opp) return res.status(404).json({ success: false, message: "Opportunity not found" });

    const body = req.body || {};
    const fields = [
      "academicYear",
      "companyName",
      "companyLogoUrl",
      "opportunityType",
      "title",
      "jobRole",
      "companyDescription",
      "jobDescription",
      "eligibilityCriteria",
      "eligibleDepartment",
      "salaryOrStipend",
      "location",
      "applicationDeadline",
      "interviewDate",
      "interviewTime",
      "interviewVenue",
      "contactInfo",
      "additionalInstructions"
    ];
    for (const f of fields) {
      if (body[f] !== undefined) opp[f] = String(body[f]).trim();
    }
    if (body.requiredSkills !== undefined) opp.requiredSkills = parseSkills(body.requiredSkills);
    if (body.eligibleYears !== undefined) opp.eligibleYears = parseYears(body.eligibleYears);

    await opp.save();
    res.json({ success: true, data: opp });
  } catch (error) {
    next(error);
  }
}

async function togglePublishOpportunity(req, res, next) {
  try {
    const opp = await PlacementOpportunity.findById(req.params.id);
    if (!opp) return res.status(404).json({ success: false, message: "Opportunity not found" });

    const targetStatus = req.body?.status || (opp.status === "Published" ? "Draft" : "Published");
    opp.status = ["Draft", "Published", "Closed"].includes(targetStatus) ? targetStatus : "Draft";
    if (opp.status === "Published" && !opp.publishedAt) {
      opp.publishedAt = new Date();
    }
    await opp.save();

    if (opp.status === "Published") {
      await notifyEligibleStudents(opp, req.user.name);
    }

    res.json({ success: true, data: opp });
  } catch (error) {
    next(error);
  }
}

async function deleteOpportunity(req, res, next) {
  try {
    const opp = await PlacementOpportunity.findById(req.params.id);
    if (!opp) return res.status(404).json({ success: false, message: "Opportunity not found" });

    const apps = await PlacementApplication.find({ opportunityId: opp._id });
    for (const app of apps) {
      if (app.cvFileUrl) await deleteStoredMediaByUrl(app.cvFileUrl);
    }
    await PlacementApplication.deleteMany({ opportunityId: opp._id });
    await opp.deleteOne();
    res.json({ success: true, message: "Opportunity and associated applications deleted" });
  } catch (error) {
    next(error);
  }
}

// ---------- COORDINATOR: RECEIVED CVS & SHARING ----------
async function listCoordinatorApplications(req, res, next) {
  try {
    const scope = getCoordinatorScope(req.user);
    const { opportunityId, status, dept, academicYear, company, search } = req.query;

    const query = {};
    if (opportunityId) query.opportunityId = opportunityId;
    if (status && status !== "All") query.status = status;
    if (dept && dept !== "All") query.dept = dept;
    if (scope.years) query.year = { $in: scope.years };
    if (scope.dept) query.dept = new RegExp(`^${scope.dept.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
    if (search) {
      const rx = new RegExp(String(search).trim(), "i");
      query.$or = [{ studentName: rx }, { studentId: rx }];
    }

    let list = await PlacementApplication.find(query)
      .populate("opportunityId", "companyName title jobRole academicYear location salaryOrStipend interviewDate interviewTime interviewVenue")
      .sort({ submittedAt: -1 })
      .lean();

    if (academicYear && academicYear !== "All") {
      list = list.filter((a) => a.opportunityId?.academicYear === academicYear);
    }
    if (company && company !== "All") {
      const compLower = company.toLowerCase();
      list = list.filter((a) => (a.opportunityId?.companyName || "").toLowerCase().includes(compLower));
    }

    res.json({ success: true, data: list });
  } catch (error) {
    next(error);
  }
}

async function updateApplicationStatus(req, res, next) {
  try {
    const { status, coordinatorRemarks, resubmissionAllowed, interview } = req.body || {};
    const validStatuses = ["Applied", "Under Review", "Shortlisted", "Interview Scheduled", "Rejected", "Selected"];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid application status" });
    }

    const app = await PlacementApplication.findById(req.params.id).populate("opportunityId", "companyName title");
    if (!app) return res.status(404).json({ success: false, message: "Application not found" });

    const scope = getCoordinatorScope(req.user);
    if (scope.years && app.year && !scope.years.includes(app.year)) {
      return res.status(403).json({ success: false, message: "Unauthorized class/year for coordinator" });
    }

    if (status) app.status = status;
    if (coordinatorRemarks !== undefined) app.coordinatorRemarks = String(coordinatorRemarks).trim();
    if (resubmissionAllowed !== undefined) app.resubmissionAllowed = Boolean(resubmissionAllowed);

    if (interview && typeof interview === "object") {
      app.interview = {
        scheduled: Boolean(interview.date || interview.time || interview.message),
        date: String(interview.date || "").trim(),
        time: String(interview.time || "").trim(),
        mode: String(interview.mode || "Online").trim(),
        venueOrLink: String(interview.venueOrLink || "").trim(),
        message: String(interview.message || "").trim(),
        scheduledAt: new Date()
      };
      if (app.interview.scheduled && !status) {
        app.status = "Interview Scheduled";
      }
    }

    await app.save();

    const interviewSummary =
      app.interview?.scheduled
        ? ` Interview: ${app.interview.date}${app.interview.time ? ` at ${app.interview.time}` : ""}${app.interview.message ? ` — ${app.interview.message}` : ""}`
        : "";

    await createNotification({
      title: `Placement Update: ${app.opportunityId?.companyName || "Opportunity"}`,
      message: `Your application for "${app.opportunityId?.title || "Placement"}" is now "${app.status}".${interviewSummary}${app.coordinatorRemarks ? ` Note: ${app.coordinatorRemarks}` : ""}`,
      category: "update",
      targetRoles: ["student"],
      targetYear: app.year,
      targetStudentId: app.studentId,
      sourceId: app._id,
      linkTab: "internship-placement",
      createdByName: req.user.name
    });

    res.json({ success: true, data: app });
  } catch (error) {
    next(error);
  }
}

async function shareApplicationsWithCompany(req, res, next) {
  try {
    const { applicationIds = [], companyName = "", recipientEmail = "", recipientPhone = "", shareMethod = "Company Email", note = "" } = req.body || {};
    if (!Array.isArray(applicationIds) || applicationIds.length === 0) {
      return res.status(400).json({ success: false, message: "Select at least one student CV to share" });
    }

    const apps = await PlacementApplication.find({ _id: { $in: applicationIds } }).populate("opportunityId", "companyName title");
    if (!apps.length) {
      return res.status(404).json({ success: false, message: "Selected applications not found" });
    }

    const scope = getCoordinatorScope(req.user);
    for (const app of apps) {
      if (scope.years && app.year && !scope.years.includes(app.year)) {
        return res.status(403).json({ success: false, message: `Unauthorized scope for student ${app.studentId}` });
      }
      if (!app.consentToShare) {
        return res.status(400).json({
          success: false,
          message: `Cannot share ${app.studentName}'s CV: student did not grant sharing consent.`
        });
      }
    }

    const allowedMethod = ["Company Email", "WhatsApp", "PDF Download"].includes(shareMethod) ? shareMethod : "Company Email";
    const now = new Date();
    const proto = req.headers["x-forwarded-proto"] || req.protocol || "https";
    const host = req.get("host");
    const backendBase = `${proto}://${host}`;
    const shareLinks = [];

    for (const app of apps) {
      const targetCompany = String(companyName || app.opportunityId?.companyName || "Company").trim();
      app.sharingHistory.push({
        companyName: targetCompany,
        recipientEmail: String(recipientEmail || "").trim(),
        recipientPhone: String(recipientPhone || "").trim(),
        shareMethod: allowedMethod,
        sharedByName: req.user.name,
        note: String(note || "").trim(),
        sharedAt: now
      });
      if (app.status === "Applied") {
        app.status = "Under Review";
      }
      await app.save();

      const shareToken = jwt.sign(
        { purpose: "placement-cv-share", appId: String(app._id) },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
      );
      shareLinks.push({
        appId: app._id,
        studentName: app.studentName,
        studentId: app.studentId,
        cvFileName: app.cvFileName,
        url: `${backendBase}/api/placements/shared-cv/${shareToken}`
      });
    }

    res.json({
      success: true,
      message: `Shared ${apps.length} CV(s) with ${companyName || apps[0].opportunityId?.companyName}`,
      shareLinks,
      data: apps
    });
  } catch (error) {
    next(error);
  }
}

async function deleteCoordinatorApplication(req, res, next) {
  try {
    const app = await PlacementApplication.findById(req.params.id);
    if (!app) return res.status(404).json({ success: false, message: "Application not found" });

    const scope = getCoordinatorScope(req.user);
    if (scope.years && app.year && !scope.years.includes(app.year)) {
      return res.status(403).json({ success: false, message: "Unauthorized class/year" });
    }
    if (app.cvFileUrl) {
      await deleteStoredMediaByUrl(app.cvFileUrl);
    }
    await app.deleteOne();
    res.json({ success: true, message: "Received CV deleted" });
  } catch (error) {
    next(error);
  }
}

async function deleteShareHistoryEntry(req, res, next) {
  try {
    const idx = Number(req.params.index);
    const app = await PlacementApplication.findById(req.params.id);
    if (!app) return res.status(404).json({ success: false, message: "Application not found" });

    const scope = getCoordinatorScope(req.user);
    if (scope.years && app.year && !scope.years.includes(app.year)) {
      return res.status(403).json({ success: false, message: "Unauthorized class/year" });
    }
    if (!Number.isInteger(idx) || idx < 0 || idx >= app.sharingHistory.length) {
      return res.status(400).json({ success: false, message: "Invalid sharing history entry" });
    }
    app.sharingHistory.splice(idx, 1);
    await app.save();
    res.json({ success: true, message: "Sharing history entry deleted" });
  } catch (error) {
    next(error);
  }
}

// ---------- STUDENT: OPPORTUNITIES & APPLY ----------
async function listStudentOpportunities(req, res, next) {
  try {
    const sid = req.user.studentId || req.user.campusId;
    const student = await Student.findOne({ studentId: sid }).lean();
    const studentInfo = student || { studentId: sid, dept: req.user.dept || "Work Integrated BCA", year: req.user.years?.[0] || "1st Year" };

    const [opportunities, myApps] = await Promise.all([
      PlacementOpportunity.find({ status: "Published" }).sort({ publishedAt: -1, createdAt: -1 }).lean(),
      PlacementApplication.find({ studentId: sid }).lean()
    ]);

    const appMap = Object.fromEntries(myApps.map((a) => [String(a.opportunityId), a]));
    const eligible = opportunities
      .filter((o) => isStudentEligible(o, studentInfo))
      .map((o) => ({
        ...o,
        myApplication: appMap[String(o._id)] || null
      }));

    res.json({ success: true, data: eligible });
  } catch (error) {
    next(error);
  }
}

async function applyToOpportunity(req, res, next) {
  try {
    const opp = await PlacementOpportunity.findById(req.params.id);
    if (!opp || opp.status !== "Published") {
      return res.status(404).json({ success: false, message: "Opportunity is not open for applications" });
    }

    const sid = req.user.studentId || req.user.campusId;
    const student = await Student.findOne({ studentId: sid }).lean();
    const studentInfo = student || {
      studentId: sid,
      name: req.user.name,
      dept: req.user.dept || "Work Integrated BCA",
      year: req.user.years?.[0] || "1st Year",
      email: req.user.email || ""
    };

    if (!isStudentEligible(opp, studentInfo)) {
      return res.status(403).json({ success: false, message: "You are not in the eligible department/year for this opportunity" });
    }

    const consent = req.body?.consentToShare === true || req.body?.consentToShare === "true";
    if (!consent) {
      return res.status(400).json({ success: false, message: "You must consent to share your CV with the company before submitting" });
    }

    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ success: false, message: "Please upload your CV as a PDF file" });
    }
    const header = req.file.buffer.slice(0, 5).toString("utf8");
    if (header !== "%PDF-") {
      return res.status(400).json({ success: false, message: "Invalid PDF file. Please upload a valid PDF document." });
    }

    const existing = await PlacementApplication.findOne({ opportunityId: opp._id, studentId: sid });
    if (existing && !existing.resubmissionAllowed) {
      return res.status(409).json({
        success: false,
        message: "You have already submitted an application for this opportunity."
      });
    }

    const uploaded = await uploadBufferToPersistentStorage({
      buffer: req.file.buffer,
      originalname: req.file.originalname || `${sid}-CV.pdf`,
      mimetype: "application/pdf"
    });

    let application;
    if (existing) {
      if (existing.cvFileUrl && existing.cvFileUrl !== uploaded.url) {
        await deleteStoredMediaByUrl(existing.cvFileUrl);
      }
      existing.cvFileUrl = uploaded.url;
      existing.cvFileName = req.file.originalname || `${sid}-CV.pdf`;
      existing.consentToShare = true;
      existing.consentAt = new Date();
      existing.resubmissionAllowed = false;
      existing.status = "Applied";
      existing.submittedAt = new Date();
      application = await existing.save();
    } else {
      application = await PlacementApplication.create({
        opportunityId: opp._id,
        studentId: sid,
        studentUserId: req.user._id,
        studentName: studentInfo.name,
        dept: studentInfo.dept,
        year: studentInfo.year,
        email: studentInfo.email || "",
        cvFileUrl: uploaded.url,
        cvFileName: req.file.originalname || `${sid}-CV.pdf`,
        consentToShare: true,
        consentAt: new Date(),
        status: "Applied"
      });
    }

    await createNotification({
      title: `New CV Submitted: ${studentInfo.name}`,
      message: `${studentInfo.name} (${sid}) applied for ${opp.companyName} — ${opp.title}.`,
      category: "update",
      targetRoles: ["coordinator"],
      targetYear: studentInfo.year,
      sourceId: application._id,
      linkTab: "internship-placement",
      createdByName: studentInfo.name
    });

    res.status(201).json({ success: true, data: application });
  } catch (error) {
    next(error);
  }
}

async function listMyApplications(req, res, next) {
  try {
    const sid = req.user.studentId || req.user.campusId;
    const apps = await PlacementApplication.find({ studentId: sid })
      .populate("opportunityId", "companyName companyLogoUrl title jobRole academicYear location salaryOrStipend applicationDeadline")
      .sort({ submittedAt: -1 })
      .lean();
    res.json({ success: true, data: apps });
  } catch (error) {
    next(error);
  }
}

// ---------- PROTECTED CV PDF STREAMING ----------
async function streamApplicationCv(req, res, next) {
  try {
    const app = await PlacementApplication.findById(req.params.id);
    if (!app) return res.status(404).json({ success: false, message: "Application not found" });

    const role = req.user.role;
    if (role === "student") {
      const sid = req.user.studentId || req.user.campusId;
      if (app.studentId !== sid) {
        return res.status(403).json({ success: false, message: "Unauthorized access to another student's CV" });
      }
    } else if (role === "coordinator") {
      const scope = getCoordinatorScope(req.user);
      if (scope.years && app.year && !scope.years.includes(app.year)) {
        return res.status(403).json({ success: false, message: "Unauthorized class/year" });
      }
    } else if (role !== "admin") {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }

    const download = req.query.download === "1";
    const disposition = download ? "attachment" : "inline";
    const gridMatch = String(app.cvFileUrl || "").match(/\/api\/media\/([a-f0-9]{24})/i);
    if (gridMatch) {
      res.setHeader("Content-Disposition", `${disposition}; filename="${app.cvFileName || "CV.pdf"}"`);
      req.params.id = gridMatch[1];
      return streamGridFsMedia(req, res, next);
    }

    if (String(app.cvFileUrl || "").startsWith("http")) {
      return res.redirect(app.cvFileUrl);
    }

    return res.status(404).json({ success: false, message: "CV PDF file not found" });
  } catch (error) {
    next(error);
  }
}

async function streamSharedCvByToken(req, res, next) {
  try {
    let payload;
    try {
      payload = jwt.verify(String(req.params.token || ""), process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({ success: false, message: "Invalid or expired CV share link" });
    }
    if (payload?.purpose !== "placement-cv-share" || !payload?.appId) {
      return res.status(403).json({ success: false, message: "Invalid share token" });
    }

    const app = await PlacementApplication.findById(payload.appId);
    if (!app || !app.consentToShare) {
      return res.status(404).json({ success: false, message: "Shared CV is no longer available" });
    }

    const download = req.query.download === "1";
    const disposition = download ? "attachment" : "inline";
    const gridMatch = String(app.cvFileUrl || "").match(/\/api\/media\/([a-f0-9]{24})/i);
    if (gridMatch) {
      res.setHeader("Content-Disposition", `${disposition}; filename="${app.cvFileName || "CV.pdf"}"`);
      req.params.id = gridMatch[1];
      return streamGridFsMedia(req, res, next);
    }
    if (String(app.cvFileUrl || "").startsWith("http")) {
      return res.redirect(app.cvFileUrl);
    }
    return res.status(404).json({ success: false, message: "CV PDF file not found" });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listCoordinatorOpportunities,
  createOpportunity,
  updateOpportunity,
  togglePublishOpportunity,
  deleteOpportunity,
  listCoordinatorApplications,
  updateApplicationStatus,
  shareApplicationsWithCompany,
  deleteCoordinatorApplication,
  deleteShareHistoryEntry,
  listStudentOpportunities,
  applyToOpportunity,
  listMyApplications,
  streamApplicationCv,
  streamSharedCvByToken
};
