const express = require("express");
const {
  getMyStudentAnalytics,
  getStudentAiInsights,
  getTeacherClassAnalytics,
  getTeacherStudentAnalytics,
  getTeacherAiInsights
} = require("../controllers/analyticsController");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

// Student Portal — My Performance
router.get("/analytics/student/me", protect, authorize("student"), getMyStudentAnalytics);
router.post("/analytics/student/ai-insights", protect, authorize("student"), getStudentAiInsights);

// Teacher Portal — Performance Analytics
router.get("/analytics/teacher/overview", protect, authorize("teacher"), getTeacherClassAnalytics);
router.get("/analytics/teacher/student/:studentId", protect, authorize("teacher"), getTeacherStudentAnalytics);
router.post("/analytics/teacher/ai-insights", protect, authorize("teacher"), getTeacherAiInsights);

module.exports = router;
