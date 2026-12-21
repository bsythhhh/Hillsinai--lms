const Student = require("../models/Student");
const { computeStudentAnalytics, computeTeacherAnalytics } = require("../utils/analyticsEngine");
const { canTeacherAccessSubject, canTeacherAccessYear } = require("../utils/teacherScope");
const { generateAiReply } = require("../utils/aiService");

async function getMyStudentAnalytics(req, res, next) {
  try {
    const studentId = req.user.studentId || req.user.campusId;
    const year = req.user.years?.[0] || "1st Year";
    const data = await computeStudentAnalytics({
      studentId,
      studentName: req.user.name,
      year
    });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

async function getStudentAiInsights(req, res, next) {
  try {
    const studentId = req.user.studentId || req.user.campusId;
    const year = req.user.years?.[0] || "1st Year";
    const analytics = await computeStudentAnalytics({
      studentId,
      studentName: req.user.name,
      year
    });

    if (analytics.overview.hasInsufficientData && analytics.assignmentStats.total === 0) {
      return res.json({
        success: true,
        aiUsed: false,
        insights: [
          "Insufficient assessment data yet. Complete quizzes, exams, or assignments to receive personalized AI study recommendations."
        ]
      });
    }

    const minimalSummary = {
      year,
      overallAverage: analytics.overview.overallAverage,
      improvementPct: analytics.overview.improvementPct,
      subjectStats: analytics.subjectStats.map((s) => ({
        subject: s.subject,
        average: s.average,
        trend: s.trend
      })),
      assignments: {
        total: analytics.assignmentStats.total,
        submitted: analytics.assignmentStats.submitted,
        pending: analytics.assignmentStats.pending
      }
    };

    try {
      const reply = await generateAiReply({
        role: "student",
        history: [],
        userPrompt: `Analyze ONLY this real academic performance summary for a ${year} student and give 4 short, encouraging, actionable study and schedule recommendations based strictly on these numbers (never invent marks or subjects):\n${JSON.stringify(minimalSummary)}`
      });
      return res.json({ success: true, aiUsed: true, insightsText: reply, insights: analytics.insights.recommendations });
    } catch {
      // Graceful fallback when AI provider key is not configured or unavailable
      return res.json({
        success: true,
        aiUsed: false,
        insightsText: analytics.insights.recommendations.map((r) => `• ${r}`).join("\n"),
        insights: analytics.insights.recommendations
      });
    }
  } catch (error) {
    next(error);
  }
}

async function getTeacherClassAnalytics(req, res, next) {
  try {
    const { year = "all", subject = "all" } = req.query;
    if (year !== "all" && !canTeacherAccessYear(req.user, year)) {
      return res.status(403).json({ success: false, message: "Unauthorized class/year access" });
    }
    if (subject !== "all" && !canTeacherAccessSubject(req.user, subject)) {
      return res.status(403).json({ success: false, message: "Unauthorized subject access" });
    }

    const data = await computeTeacherAnalytics({
      user: req.user,
      yearFilter: year,
      subjectFilter: subject
    });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

async function getTeacherStudentAnalytics(req, res, next) {
  try {
    const student = await Student.findOne({ studentId: req.params.studentId }).lean();
    if (!student) return res.status(404).json({ success: false, message: "Student not found" });

    if (!canTeacherAccessYear(req.user, student.year)) {
      return res.status(403).json({ success: false, message: "You are not authorized to view this student's analytics." });
    }

    const data = await computeStudentAnalytics({
      studentId: student.studentId,
      studentName: student.name,
      year: student.year,
      allowedSubjects: (subj) => canTeacherAccessSubject(req.user, subj)
    });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

async function getTeacherAiInsights(req, res, next) {
  try {
    const { year = "all", subject = "all" } = req.body || {};
    if (year !== "all" && !canTeacherAccessYear(req.user, year)) {
      return res.status(403).json({ success: false, message: "Unauthorized class/year access" });
    }
    if (subject !== "all" && !canTeacherAccessSubject(req.user, subject)) {
      return res.status(403).json({ success: false, message: "Unauthorized subject access" });
    }

    const analytics = await computeTeacherAnalytics({ user: req.user, yearFilter: year, subjectFilter: subject });
    const summary = {
      overview: analytics.overview,
      subjectAverages: analytics.charts.subjectAverages,
      distribution: analytics.charts.distribution
    };

    try {
      const reply = await generateAiReply({
        role: "teacher",
        history: [],
        userPrompt: `Provide a concise, constructive class performance summary and 3 teaching action recommendations based strictly on these class metrics (no invented data):\n${JSON.stringify(summary)}`
      });
      return res.json({ success: true, aiUsed: true, summaryText: reply });
    } catch {
      const fallback = [
        `• Class Average: ${analytics.overview.classAverage !== null ? `${analytics.overview.classAverage}%` : "Insufficient data"} across ${analytics.overview.totalStudents} student(s).`,
        `• ${analytics.overview.improvingStudents} student(s) showing improvement; ${analytics.overview.supportNeeded} student(s) may need additional support.`,
        `• ${analytics.overview.pendingAssignments} pending assignment submission(s) across authorized classes.`
      ].join("\n");
      return res.json({ success: true, aiUsed: false, summaryText: fallback });
    }
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getMyStudentAnalytics,
  getStudentAiInsights,
  getTeacherClassAnalytics,
  getTeacherStudentAnalytics,
  getTeacherAiInsights
};
