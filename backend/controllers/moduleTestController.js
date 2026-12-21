const ModuleTest = require("../models/ModuleTest");
const Student = require("../models/Student");
const { canTeacherAccessSubject, canTeacherAccessYear } = require("../utils/teacherScope");
const { uploadBufferToPersistentStorage, streamGridFsMedia, deleteStoredMediaByUrl } = require("../utils/mediaStorage");
const { createNotification, removeNotificationsBySource } = require("../utils/notify");

function assertValidPdfBuffer(file) {
  if (!file || !file.buffer || file.buffer.length < 5) {
    const err = new Error("Uploaded PDF file is empty or invalid.");
    err.statusCode = 400;
    throw err;
  }
  const header = file.buffer.subarray(0, 5).toString("utf8");
  if (!header.startsWith("%PDF-")) {
    const err = new Error("Invalid file content. Please upload a genuine PDF document.");
    err.statusCode = 400;
    throw err;
  }
}

function isPastDeadline(deadlineStr) {
  if (!deadlineStr) return false;
  const s = String(deadlineStr).trim();
  // If date-only YYYY-MM-DD, treat end of that day (23:59:59) as deadline
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T23:59:59`) : new Date(s);
  if (Number.isNaN(parsed.getTime())) return false;
  return Date.now() > parsed.getTime();
}

async function computeTestStatsAndRows(test) {
  const students = await Student.find({ year: test.year })
    .select("studentId name year dept")
    .sort({ studentId: 1 })
    .lean();

  const subMap = new Map((test.submissions || []).map((s) => [s.studentId, s]));
  const rows = students.map((st) => {
    const sub = subMap.get(st.studentId);
    return {
      studentId: st.studentId,
      studentName: st.name,
      year: st.year,
      dept: st.dept,
      status: sub ? sub.status : "Not Submitted",
      isLate: Boolean(sub?.isLate),
      submittedAt: sub?.submittedAt || null,
      answerPdfName: sub?.answerPdfName || "",
      hasPdf: Boolean(sub?.answerPdfUrl),
      marks: sub?.marks ?? null,
      feedback: sub?.feedback || "",
      reviewedAt: sub?.reviewedAt || null
    };
  });

  const totalAssigned = rows.length;
  const submittedCount = rows.filter((r) => r.status !== "Not Submitted").length;
  const notSubmittedCount = Math.max(0, totalAssigned - submittedCount);
  const lateCount = rows.filter((r) => r.isLate).length;
  const submissionPct = totalAssigned > 0 ? Math.round((submittedCount / totalAssigned) * 100) : 0;

  return {
    stats: { totalAssigned, submittedCount, notSubmittedCount, lateCount, submissionPct },
    rows
  };
}

function getCoordinatorScope(user) {
  const years = Array.isArray(user?.years) && user.years.length ? user.years : ["1st Year", "2nd Year", "3rd Year"];
  const dept = user?.dept || "";
  return { years, dept };
}

// ---------- TEACHER ENDPOINTS ----------
async function getTeacherModuleTests(req, res, next) {
  try {
    const { subject = "all", year = "all", status = "all" } = req.query;
    const query = { teacherId: req.user._id };
    if (subject && subject !== "all") query.subject = subject;
    if (year && year !== "all") query.year = year;
    if (status && status !== "all") query.status = status;

    const tests = await ModuleTest.find(query).sort({ createdAt: -1 }).lean();
    const enriched = await Promise.all(
      tests.map(async (t) => {
        const { stats } = await computeTestStatsAndRows(t);
        return { ...t, stats };
      })
    );
    res.json({ success: true, count: enriched.length, data: enriched });
  } catch (error) {
    next(error);
  }
}

async function createModuleTest(req, res, next) {
  try {
    const {
      title,
      subject,
      year,
      instructions = "",
      testDate,
      deadline,
      totalMarks,
      allowLateSubmission = "true",
      allowResubmission = "false",
      status = "draft"
    } = req.body || {};

    if (!String(title || "").trim() || !String(subject || "").trim() || !String(year || "").trim() || !testDate || !deadline) {
      return res.status(400).json({ success: false, message: "Title, subject, class year, test date, and deadline are required" });
    }
    if (!canTeacherAccessSubject(req.user, subject) || !canTeacherAccessYear(req.user, year)) {
      return res.status(403).json({ success: false, message: "You can only create module tests for your assigned subjects and classes." });
    }

    let questionPaperUrl = "";
    let questionPaperName = "";
    let questionPaperSize = 0;

    if (req.file) {
      try {
        assertValidPdfBuffer(req.file);
      } catch (pdfErr) {
        return res.status(pdfErr.statusCode || 400).json({ success: false, message: pdfErr.message });
      }
      const uploaded = await uploadBufferToPersistentStorage(req.file);
      if (!uploaded?.url) {
        return res.status(500).json({ success: false, message: "Failed to store question paper PDF" });
      }
      questionPaperUrl = uploaded.url;
      questionPaperName = req.file.originalname;
      questionPaperSize = req.file.size || req.file.buffer.length;
    }

    const safeStatus = status === "published" ? "published" : "draft";
    if (safeStatus === "published" && !questionPaperUrl) {
      return res.status(400).json({ success: false, message: "Upload the question paper PDF before publishing" });
    }

    const test = await ModuleTest.create({
      title: String(title).trim(),
      subject: String(subject).trim(),
      year: String(year).trim(),
      dept: req.user.dept || "Work Integrated BCA",
      instructions: String(instructions || "").trim(),
      testDate: String(testDate).trim(),
      deadline: String(deadline).trim(),
      totalMarks: Number(totalMarks) || 50,
      allowLateSubmission: String(allowLateSubmission) !== "false",
      allowResubmission: String(allowResubmission) === "true",
      teacherId: req.user._id,
      teacherCampusId: req.user.campusId || "",
      teacherName: req.user.name,
      status: safeStatus,
      questionPaperUrl,
      questionPaperName,
      questionPaperSize,
      publishedAt: safeStatus === "published" ? new Date() : null
    });

    if (safeStatus === "published") {
      await createNotification({
        title: `New Module Test: ${test.title}`,
        message: `${test.teacherName} published a ${test.subject} module test for ${test.year}. Deadline: ${test.deadline}.`,
        category: "exam",
        targetRoles: ["student"],
        targetYear: test.year,
        sourceId: test._id,
        linkTab: "module-test",
        createdByName: req.user.name
      });
    }

    res.status(201).json({ success: true, data: test });
  } catch (error) {
    next(error);
  }
}

async function updateModuleTest(req, res, next) {
  try {
    const test = await ModuleTest.findById(req.params.id);
    if (!test) return res.status(404).json({ success: false, message: "Module test not found" });
    if (String(test.teacherId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "You can only edit your own module tests" });
    }

    const { title, subject, year, instructions, testDate, deadline, totalMarks, allowLateSubmission, allowResubmission, status } = req.body || {};
    if (subject && !canTeacherAccessSubject(req.user, subject)) {
      return res.status(403).json({ success: false, message: "Unauthorized subject" });
    }
    if (year && !canTeacherAccessYear(req.user, year)) {
      return res.status(403).json({ success: false, message: "Unauthorized class year" });
    }

    if (req.file) {
      try {
        assertValidPdfBuffer(req.file);
      } catch (pdfErr) {
        return res.status(pdfErr.statusCode || 400).json({ success: false, message: pdfErr.message });
      }
      const uploaded = await uploadBufferToPersistentStorage(req.file);
      if (uploaded?.url) {
        if (test.questionPaperUrl) await deleteStoredMediaByUrl(test.questionPaperUrl);
        test.questionPaperUrl = uploaded.url;
        test.questionPaperName = req.file.originalname;
        test.questionPaperSize = req.file.size || req.file.buffer.length;
      }
    }

    if (title !== undefined) test.title = String(title).trim() || test.title;
    if (subject !== undefined) test.subject = String(subject).trim() || test.subject;
    if (year !== undefined) test.year = String(year).trim() || test.year;
    if (instructions !== undefined) test.instructions = String(instructions).trim();
    if (testDate !== undefined) test.testDate = String(testDate).trim() || test.testDate;
    if (deadline !== undefined) test.deadline = String(deadline).trim() || test.deadline;
    if (totalMarks !== undefined) test.totalMarks = Number(totalMarks) || test.totalMarks;
    if (allowLateSubmission !== undefined) test.allowLateSubmission = String(allowLateSubmission) !== "false";
    if (allowResubmission !== undefined) test.allowResubmission = String(allowResubmission) === "true";

    const wasDraft = test.status === "draft";
    if (status === "published" || status === "draft") {
      if (status === "published" && !test.questionPaperUrl) {
        return res.status(400).json({ success: false, message: "Upload a question paper PDF before publishing" });
      }
      test.status = status;
      if (status === "published" && !test.publishedAt) test.publishedAt = new Date();
    }

    await test.save();

    if (wasDraft && test.status === "published") {
      await createNotification({
        title: `New Module Test: ${test.title}`,
        message: `${test.teacherName} published a ${test.subject} module test for ${test.year}. Deadline: ${test.deadline}.`,
        category: "exam",
        targetRoles: ["student"],
        targetYear: test.year,
        sourceId: test._id,
        linkTab: "module-test",
        createdByName: req.user.name
      });
    }

    res.json({ success: true, data: test });
  } catch (error) {
    next(error);
  }
}

async function togglePublishModuleTest(req, res, next) {
  try {
    const test = await ModuleTest.findById(req.params.id);
    if (!test) return res.status(404).json({ success: false, message: "Module test not found" });
    if (String(test.teacherId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "You can only publish/unpublish your own module tests" });
    }

    const nextStatus =
      req.body?.status === "published" || req.body?.status === "draft"
        ? req.body.status
        : test.status === "published"
        ? "draft"
        : "published";

    if (nextStatus === "published" && !test.questionPaperUrl) {
      return res.status(400).json({ success: false, message: "Upload a question paper PDF before publishing" });
    }

    const wasDraft = test.status !== "published";
    test.status = nextStatus;
    test.publishedAt = nextStatus === "published" ? test.publishedAt || new Date() : null;
    await test.save();

    if (wasDraft && nextStatus === "published") {
      await createNotification({
        title: `New Module Test: ${test.title}`,
        message: `${test.teacherName} published a ${test.subject} module test for ${test.year}. Deadline: ${test.deadline}.`,
        category: "exam",
        targetRoles: ["student"],
        targetYear: test.year,
        sourceId: test._id,
        linkTab: "module-test",
        createdByName: req.user.name
      });
    }

    res.json({ success: true, data: test });
  } catch (error) {
    next(error);
  }
}

async function deleteModuleTest(req, res, next) {
  try {
    const test = await ModuleTest.findById(req.params.id);
    if (!test) return res.status(404).json({ success: false, message: "Module test not found" });
    if (String(test.teacherId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "You can only delete your own module tests" });
    }
    if (test.questionPaperUrl) await deleteStoredMediaByUrl(test.questionPaperUrl);
    for (const sub of test.submissions || []) {
      if (sub.answerPdfUrl) await deleteStoredMediaByUrl(sub.answerPdfUrl);
    }
    await test.deleteOne();
    await removeNotificationsBySource(test._id);
    res.json({ success: true, message: "Module test deleted" });
  } catch (error) {
    next(error);
  }
}

async function getTeacherTestSubmissions(req, res, next) {
  try {
    const test = await ModuleTest.findById(req.params.id).lean();
    if (!test) return res.status(404).json({ success: false, message: "Module test not found" });
    if (String(test.teacherId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Unauthorized access to module test submissions" });
    }
    const { stats, rows } = await computeTestStatsAndRows(test);
    res.json({ success: true, data: { test, stats, rows } });
  } catch (error) {
    next(error);
  }
}

async function reviewStudentSubmission(req, res, next) {
  try {
    const test = await ModuleTest.findById(req.params.id);
    if (!test) return res.status(404).json({ success: false, message: "Module test not found" });
    if (String(test.teacherId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }

    const sub = (test.submissions || []).find((s) => s.studentId === req.params.studentId);
    if (!sub) return res.status(404).json({ success: false, message: "Student has not submitted an answer paper yet" });

    const { marks, feedback = "", publishMarks = false } = req.body || {};
    if (marks !== undefined && marks !== null && marks !== "") {
      const num = Number(marks);
      if (Number.isNaN(num) || num < 0 || num > test.totalMarks) {
        return res.status(400).json({ success: false, message: `Marks must be between 0 and ${test.totalMarks}` });
      }
      sub.marks = num;
    }
    sub.feedback = String(feedback || "").trim();
    sub.reviewedAt = new Date();
    sub.reviewedBy = req.user.name;
    sub.status = publishMarks && sub.marks !== null ? "Marks Published" : "Reviewed";
    if (publishMarks) test.marksPublished = true;

    await test.save();
    res.json({ success: true, data: sub });
  } catch (error) {
    next(error);
  }
}

async function sendDeadlineReminders(req, res, next) {
  try {
    const test = await ModuleTest.findById(req.params.id).lean();
    if (!test) return res.status(404).json({ success: false, message: "Module test not found" });
    if (String(test.teacherId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }

    const { rows } = await computeTestStatsAndRows(test);
    const pending = rows.filter((r) => r.status === "Not Submitted");
    for (const st of pending) {
      await createNotification({
        title: `Module Test Reminder: ${test.title}`,
        message: `Please upload your answer PDF for ${test.subject} (${test.title}) before ${test.deadline}.`,
        category: "exam",
        targetRoles: ["student"],
        targetYear: test.year,
        targetStudentId: st.studentId,
        sourceId: test._id,
        linkTab: "module-test",
        createdByName: req.user.name
      });
    }
    res.json({ success: true, sentCount: pending.length, message: `Reminder sent to ${pending.length} student(s)` });
  } catch (error) {
    next(error);
  }
}

// ---------- STUDENT ENDPOINTS ----------
async function getStudentModuleTests(req, res, next) {
  try {
    const studentId = req.user.studentId || req.user.campusId;
    const studentYear = req.user.years?.[0] || "1st Year";
    const { subject = "all" } = req.query;

    const query = { status: "published", year: studentYear };
    if (subject && subject !== "all") query.subject = subject;

    const tests = await ModuleTest.find(query).sort({ publishedAt: -1, createdAt: -1 }).lean();
    const safeList = tests.map((t) => {
      const sub = (t.submissions || []).find((s) => s.studentId === studentId) || null;
      return {
        _id: t._id,
        title: t.title,
        subject: t.subject,
        year: t.year,
        instructions: t.instructions,
        testDate: t.testDate,
        deadline: t.deadline,
        totalMarks: t.totalMarks,
        allowLateSubmission: t.allowLateSubmission,
        allowResubmission: t.allowResubmission,
        teacherName: t.teacherName,
        questionPaperName: t.questionPaperName,
        hasQuestionPaper: Boolean(t.questionPaperUrl),
        myStatus: sub ? sub.status : "Not Submitted",
        mySubmission: sub
          ? {
              answerPdfName: sub.answerPdfName,
              submittedAt: sub.submittedAt,
              isLate: sub.isLate,
              status: sub.status,
              marks: sub.status === "Marks Published" ? sub.marks : null,
              feedback: sub.feedback
            }
          : null
      };
    });

    res.json({ success: true, count: safeList.length, data: safeList });
  } catch (error) {
    next(error);
  }
}

async function submitStudentModuleTest(req, res, next) {
  try {
    const test = await ModuleTest.findById(req.params.id);
    if (!test || test.status !== "published") {
      return res.status(404).json({ success: false, message: "Published module test not found" });
    }

    const studentId = req.user.studentId || req.user.campusId;
    const studentYear = req.user.years?.[0] || "1st Year";
    if (test.year !== studentYear) {
      return res.status(403).json({ success: false, message: "This module test is not assigned to your class." });
    }

    const existingIdx = (test.submissions || []).findIndex((s) => s.studentId === studentId);
    if (existingIdx >= 0 && !test.allowResubmission) {
      return res.status(409).json({ success: false, message: "You have already submitted your answer sheet for this module test." });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: "Please select and upload your completed answer-sheet PDF." });
    }
    try {
      assertValidPdfBuffer(req.file);
    } catch (pdfErr) {
      return res.status(pdfErr.statusCode || 400).json({ success: false, message: pdfErr.message });
    }

    const late = isPastDeadline(test.deadline);
    if (late && !test.allowLateSubmission) {
      return res.status(400).json({ success: false, message: "Submission deadline has passed and late submissions are closed." });
    }

    const uploaded = await uploadBufferToPersistentStorage(req.file);
    if (!uploaded?.url) {
      return res.status(500).json({ success: false, message: "Failed to store answer-sheet PDF" });
    }

    if (existingIdx >= 0 && test.submissions[existingIdx]?.answerPdfUrl) {
      await deleteStoredMediaByUrl(test.submissions[existingIdx].answerPdfUrl);
      test.submissions.splice(existingIdx, 1);
    }

    const subEntry = {
      studentId,
      studentName: req.user.name,
      answerPdfUrl: uploaded.url,
      answerPdfName: req.file.originalname,
      answerPdfSize: req.file.size || req.file.buffer.length,
      status: late ? "Late Submitted" : "Submitted",
      isLate: late,
      submittedAt: new Date()
    };

    test.submissions.push(subEntry);
    await test.save();

    await createNotification({
      title: `Module Test Submitted: ${test.title}`,
      message: `${req.user.name} (${studentId}) submitted their ${test.subject} answer PDF (${subEntry.status}).`,
      category: "exam",
      targetRoles: ["teacher"],
      targetTeacherId: test.teacherCampusId || "",
      targetYear: test.year,
      targetSubject: test.subject,
      sourceId: test._id,
      linkTab: "module-tests",
      createdByName: req.user.name
    });

    res.json({ success: true, data: subEntry, message: `Answer sheet ${subEntry.status.toLowerCase()} successfully!` });
  } catch (error) {
    next(error);
  }
}

// ---------- ADMIN & COORDINATOR MONITORING ENDPOINTS ----------
async function getMonitoringOverview(req, res, next) {
  try {
    const { subject = "all", year = "all", teacher = "all" } = req.query;
    const query = { status: "published" };

    if (req.user.role === "coordinator") {
      const scope = getCoordinatorScope(req.user);
      if (year !== "all" && !scope.years.includes(year)) {
        return res.status(403).json({ success: false, message: "Unauthorized class year for coordinator" });
      }
      query.year = year !== "all" ? year : { $in: scope.years };
      if (scope.dept) query.dept = scope.dept;
    } else if (year !== "all") {
      query.year = year;
    }

    if (subject && subject !== "all") query.subject = subject;
    if (teacher && teacher !== "all") query.teacherName = teacher;

    const tests = await ModuleTest.find(query).sort({ publishedAt: -1, createdAt: -1 }).lean();
    const enriched = await Promise.all(
      tests.map(async (t) => {
        const { stats } = await computeTestStatsAndRows(t);
        return {
          _id: t._id,
          title: t.title,
          subject: t.subject,
          year: t.year,
          dept: t.dept,
          teacherName: t.teacherName,
          testDate: t.testDate,
          deadline: t.deadline,
          totalMarks: t.totalMarks,
          questionPaperName: t.questionPaperName,
          hasQuestionPaper: Boolean(t.questionPaperUrl),
          stats
        };
      })
    );

    res.json({ success: true, count: enriched.length, data: enriched });
  } catch (error) {
    next(error);
  }
}

async function getMonitoringDetails(req, res, next) {
  try {
    const test = await ModuleTest.findById(req.params.id).lean();
    if (!test) return res.status(404).json({ success: false, message: "Module test not found" });

    if (req.user.role === "coordinator") {
      const scope = getCoordinatorScope(req.user);
      if (!scope.years.includes(test.year) || (scope.dept && test.dept && test.dept !== scope.dept)) {
        return res.status(403).json({ success: false, message: "Unauthorized access to this class/department module test" });
      }
    }

    const { stats, rows } = await computeTestStatsAndRows(test);
    res.json({ success: true, data: { test, stats, rows } });
  } catch (error) {
    next(error);
  }
}

// ---------- PROTECTED PDF STREAMING ENDPOINTS ----------
async function streamProtectedPdf(url, fileName, req, res, next, downloadMode = false) {
  if (!url) return res.status(404).json({ success: false, message: "PDF file not found" });
  const disposition = downloadMode ? "attachment" : "inline";
  const gridMatch = String(url).match(/\/api\/media\/([a-f0-9]{24})/i);
  if (gridMatch) {
    res.setHeader("Content-Disposition", `${disposition}; filename="${fileName || "document.pdf"}"`);
    req.params.id = gridMatch[1];
    return streamGridFsMedia(req, res, next);
  }
  if (/^https?:\/\//i.test(url)) {
    return res.redirect(url);
  }
  return res.status(404).json({ success: false, message: "PDF file not found" });
}

async function getQuestionPaperPdf(req, res, next) {
  try {
    const test = await ModuleTest.findById(req.params.id).lean();
    if (!test) return res.status(404).json({ success: false, message: "Module test not found" });

    const role = req.user.role;
    if (role === "student") {
      const studentYear = req.user.years?.[0] || "1st Year";
      if (test.status !== "published" || test.year !== studentYear) {
        return res.status(403).json({ success: false, message: "Unauthorized access to question paper" });
      }
    } else if (role === "teacher") {
      if (String(test.teacherId) !== String(req.user._id)) {
        return res.status(403).json({ success: false, message: "Unauthorized" });
      }
    } else if (role === "coordinator") {
      const scope = getCoordinatorScope(req.user);
      if (!scope.years.includes(test.year)) {
        return res.status(403).json({ success: false, message: "Unauthorized" });
      }
    } else if (role !== "admin") {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }

    return streamProtectedPdf(
      test.questionPaperUrl,
      test.questionPaperName || `${test.title}.pdf`,
      req,
      res,
      next,
      req.query.download === "1"
    );
  } catch (error) {
    next(error);
  }
}

async function getSubmissionPdf(req, res, next) {
  try {
    const test = await ModuleTest.findById(req.params.id).lean();
    if (!test) return res.status(404).json({ success: false, message: "Module test not found" });

    const targetStudentId = req.params.studentId;
    const role = req.user.role;

    if (role === "student") {
      const myId = req.user.studentId || req.user.campusId;
      if (myId !== targetStudentId) {
        return res.status(403).json({ success: false, message: "Students can only access their own submission PDF" });
      }
    } else if (role === "teacher") {
      if (String(test.teacherId) !== String(req.user._id)) {
        return res.status(403).json({ success: false, message: "Unauthorized access to this submission" });
      }
    } else if (role === "coordinator") {
      const scope = getCoordinatorScope(req.user);
      if (!scope.years.includes(test.year) || (scope.dept && test.dept && test.dept !== scope.dept)) {
        return res.status(403).json({ success: false, message: "Unauthorized access to this class/department submission" });
      }
    } else if (role !== "admin") {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }

    const sub = (test.submissions || []).find((s) => s.studentId === targetStudentId);
    if (!sub || !sub.answerPdfUrl) {
      return res.status(404).json({ success: false, message: "Submission PDF not found" });
    }

    return streamProtectedPdf(
      sub.answerPdfUrl,
      sub.answerPdfName || `${targetStudentId}-answer.pdf`,
      req,
      res,
      next,
      req.query.download === "1"
    );
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getTeacherModuleTests,
  createModuleTest,
  updateModuleTest,
  togglePublishModuleTest,
  deleteModuleTest,
  getTeacherTestSubmissions,
  reviewStudentSubmission,
  sendDeadlineReminders,
  getStudentModuleTests,
  submitStudentModuleTest,
  getMonitoringOverview,
  getMonitoringDetails,
  getQuestionPaperPdf,
  getSubmissionPdf
};
