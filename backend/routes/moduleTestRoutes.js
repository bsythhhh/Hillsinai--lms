const express = require("express");
const {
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
} = require("../controllers/moduleTestController");
const { protect, authorize } = require("../middleware/authMiddleware");
const { uploadPdfMemory } = require("../middleware/uploadMiddleware");

const router = express.Router();

// Teacher Portal — Module Test Management
router.get("/module-tests/teacher", protect, authorize("teacher"), getTeacherModuleTests);
router.post("/module-tests", protect, authorize("teacher"), uploadPdfMemory.single("questionPaper"), createModuleTest);
router.put("/module-tests/:id", protect, authorize("teacher"), uploadPdfMemory.single("questionPaper"), updateModuleTest);
router.patch("/module-tests/:id/publish", protect, authorize("teacher"), togglePublishModuleTest);
router.delete("/module-tests/:id", protect, authorize("teacher"), deleteModuleTest);
router.get("/module-tests/:id/submissions", protect, authorize("teacher"), getTeacherTestSubmissions);
router.patch("/module-tests/:id/submissions/:studentId/review", protect, authorize("teacher"), reviewStudentSubmission);
router.post("/module-tests/:id/remind", protect, authorize("teacher"), sendDeadlineReminders);

// Student Portal — Module Test
router.get("/module-tests/student", protect, authorize("student"), getStudentModuleTests);
router.post("/module-tests/:id/submit", protect, authorize("student"), uploadPdfMemory.single("answerPdf"), submitStudentModuleTest);

// Admin & Coordinator Portal — Module Test Monitoring
router.get("/module-tests/monitor", protect, authorize("admin", "coordinator"), getMonitoringOverview);
router.get("/module-tests/:id/monitor-details", protect, authorize("admin", "coordinator"), getMonitoringDetails);

// Protected PDF Viewing & Downloading (JWT + Role/Ownership Verified)
router.get("/module-tests/:id/question-paper", protect, getQuestionPaperPdf);
router.get("/module-tests/:id/submissions/:studentId/pdf", protect, getSubmissionPdf);

module.exports = router;
