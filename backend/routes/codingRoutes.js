const express = require("express");
const {
  runPlaygroundCode,
  getPracticeChallenges,
  runPracticeChallenge,
  getStudentProjects,
  createStudentProject,
  updateStudentProject,
  deleteStudentProject,
  getStudentCodingAssignments,
  submitStudentCodingAssignment,
  getTeacherCodingEligibility,
  getTeacherCodingAssignments,
  createTeacherCodingAssignment,
  updateTeacherCodingAssignment,
  deleteTeacherCodingAssignment,
  reviewCodingSubmission
} = require("../controllers/codingController");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

// Isolated Code Execution (Students & Teachers)
router.post("/coding/run", protect, authorize("student", "teacher"), runPlaygroundCode);

// Student Portal — Coding Playground (ALL students regardless of year/subject)
router.get("/coding/student/challenges", protect, authorize("student"), getPracticeChallenges);
router.post("/coding/student/challenges/:id/run", protect, authorize("student"), runPracticeChallenge);
router.get("/coding/student/projects", protect, authorize("student"), getStudentProjects);
router.post("/coding/student/projects", protect, authorize("student"), createStudentProject);
router.put("/coding/student/projects/:id", protect, authorize("student"), updateStudentProject);
router.delete("/coding/student/projects/:id", protect, authorize("student"), deleteStudentProject);
router.get("/coding/student/assignments", protect, authorize("student"), getStudentCodingAssignments);
router.post("/coding/student/assignments/:id/submit", protect, authorize("student"), submitStudentCodingAssignment);

// Teacher Portal — Coding Lab Management (Enforces PSEF / OJT subject assignment in controller)
router.get("/coding/teacher/eligibility", protect, authorize("teacher"), getTeacherCodingEligibility);
router.get("/coding/teacher/assignments", protect, authorize("teacher"), getTeacherCodingAssignments);
router.post("/coding/teacher/assignments", protect, authorize("teacher"), createTeacherCodingAssignment);
router.put("/coding/teacher/assignments/:id", protect, authorize("teacher"), updateTeacherCodingAssignment);
router.delete("/coding/teacher/assignments/:id", protect, authorize("teacher"), deleteTeacherCodingAssignment);
router.patch("/coding/teacher/assignments/:id/submissions/:studentId/review", protect, authorize("teacher"), reviewCodingSubmission);

module.exports = router;
