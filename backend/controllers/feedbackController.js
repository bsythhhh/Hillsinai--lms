const Doubt = require("../models/Doubt");
const PerformanceReview = require("../models/PerformanceReview");
const { canTeacherAccessSubject, canTeacherAccessYear } = require("../utils/teacherScope");
const { createNotification } = require("../utils/notify");

// ---------- STUDENT DOUBTS ----------
const getDoubts = async (req, res, next) => {
  try {
    const query = {};
    if (req.user.role === "student") {
      query.studentId = req.user.studentId || req.user.campusId;
    }
    let list = await Doubt.find(query).sort({ createdAt: -1 });
    if (req.user.role === "teacher") {
      list = list.filter(
        (d) => canTeacherAccessSubject(req.user, d.subject) && canTeacherAccessYear(req.user, d.year)
      );
    }
    res.json({ success: true, count: list.length, data: list });
  } catch (error) {
    next(error);
  }
};

const createDoubt = async (req, res, next) => {
  try {
    const { subject, question } = req.body;
    const studentId = req.user.studentId || req.user.campusId;
    const year = (Array.isArray(req.user.years) && req.user.years[0]) || "1st Year";

    const doubt = await Doubt.create({
      studentId,
      studentName: req.user.name,
      year,
      subject,
      question
    });

    await createNotification({
      title: `New Student Doubt (${subject})`,
      message: `${req.user.name} (${year}) asked: "${question.slice(0, 90)}"`,
      category: "update",
      targetRoles: ["teacher"],
      targetYear: year,
      targetSubject: subject,
      sourceId: doubt._id,
      linkTab: "doubts",
      createdByName: req.user.name
    });

    res.status(201).json({ success: true, data: doubt });
  } catch (error) {
    next(error);
  }
};

const answerDoubt = async (req, res, next) => {
  try {
    const doubt = await Doubt.findById(req.params.id);
    if (!doubt) return res.status(404).json({ success: false, message: "Doubt not found" });

    if (req.user.role === "teacher") {
      if (!canTeacherAccessSubject(req.user, doubt.subject) || !canTeacherAccessYear(req.user, doubt.year)) {
        return res.status(403).json({ success: false, message: "Not authorized for this subject/year doubt." });
      }
    }

    doubt.answer = req.body.answer;
    doubt.answeredBy = req.user.name;
    doubt.answeredAt = new Date().toISOString().slice(0, 10);
    doubt.status = "Answered";
    await doubt.save();

    await createNotification({
      title: `Doubt Answered: ${doubt.subject}`,
      message: `${req.user.name} replied to your doubt: "${doubt.answer.slice(0, 90)}"`,
      category: "update",
      targetRoles: ["student"],
      targetYear: doubt.year,
      targetStudentId: doubt.studentId,
      sourceId: doubt._id,
      linkTab: "doubts",
      createdByName: req.user.name
    });

    res.json({ success: true, data: doubt });
  } catch (error) {
    next(error);
  }
};

const deleteDoubt = async (req, res, next) => {
  try {
    const item = await Doubt.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: "Doubt not found" });
    await removeNotificationsBySource(item._id);
    res.json({ success: true, message: "Doubt removed" });
  } catch (error) {
    next(error);
  }
};

function getLocalCurrentMonth() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 7);
}

// ---------- PERFORMANCE REVIEWS ----------
const getPerformanceReviews = async (req, res, next) => {
  try {
    const { reviewType, month } = req.query;
    const query = {};
    if (reviewType && reviewType !== "all") query.reviewType = reviewType;

    if (req.user.role === "teacher") {
      query.reviewType = "student";
      query.reviewerId = req.user.campusId || String(req.user._id);
    }

    let list = await PerformanceReview.find(query).sort({ createdAt: -1 });
    if (month && month !== "all") {
      list = list.filter((r) => (r.month || (r.createdAt ? r.createdAt.toISOString().slice(0, 7) : "")) === month);
    }
    res.json({ success: true, count: list.length, data: list });
  } catch (error) {
    next(error);
  }
};

const createPerformanceReview = async (req, res, next) => {
  try {
    const { reviewType, targetId, targetName, year, subject, rating, reason, month } = req.body;
    const reviewMonth = month && /^\d{4}-\d{2}$/.test(String(month)) ? String(month) : getLocalCurrentMonth();

    if (req.user.role === "teacher") {
      if (reviewType !== "student") {
        return res.status(403).json({ success: false, message: "Teachers can only submit student performance reviews." });
      }
      if (subject && !canTeacherAccessSubject(req.user, subject)) {
        return res.status(403).json({ success: false, message: "Not authorized for this subject." });
      }
      if (year && !canTeacherAccessYear(req.user, year)) {
        return res.status(403).json({ success: false, message: "Not authorized for this year." });
      }
    }

    if (req.user.role === "coordinator" && reviewType !== "teacher") {
      return res.status(403).json({ success: false, message: "Coordinator can only submit teacher performance reviews." });
    }

    const review = await PerformanceReview.create({
      reviewType,
      targetId,
      targetName,
      year: year || "",
      subject: subject || "",
      rating,
      reason,
      reviewerId: req.user.campusId || String(req.user._id),
      reviewerName: req.user.name,
      reviewerRole: req.user.role,
      month: reviewMonth
    });

    await createNotification({
      title: `${reviewType === "student" ? "Student" : "Teacher"} Performance (${reviewMonth}): ${rating}`,
      message: `${req.user.name} rated ${targetName} as ${rating} for ${reviewMonth}. Reason: ${reason}`,
      category: "update",
      targetRoles: reviewType === "student" ? ["admin", "coordinator"] : ["admin"],
      linkTab: "performance",
      createdByName: req.user.name
    });

    res.status(201).json({ success: true, data: review });
  } catch (error) {
    next(error);
  }
};

const deletePerformanceReview = async (req, res, next) => {
  try {
    const item = await PerformanceReview.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: "Review not found" });
    res.json({ success: true, message: "Performance review removed" });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDoubts,
  createDoubt,
  answerDoubt,
  deleteDoubt,
  getPerformanceReviews,
  createPerformanceReview,
  deletePerformanceReview
};
