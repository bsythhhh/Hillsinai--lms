const express = require("express");
const { body } = require("express-validator");
const {
    getAttendance,
    markAttendance,
    getStudentAttendanceSummary,
    getLeaveReasons,
    submitLeaveReason,
    approveLeaveReason,
    getAssignments,
    createAssignment,
    submitAssignment,
    evaluateAssignmentSubmission,
    deleteAssignment,
    getExams,
    createExamResult,
    updateExamResult,
    deleteExamResult,
    getFees,
    createFee,
    publishSemesterFee,
    updateFee,
    deleteFee,
    getHostelStudents,
    updateStudentHostelStatus,
    publishHostelFee,
    getTeachingLogs,
    createTeachingLog,
    reviewTeachingLog,
    deleteTeachingLog
} = require("../controllers/academicController");
const { protect, authorize } = require("../middleware/authMiddleware");
const { validateRequest } = require("../middleware/errorMiddleware");
const { uploadMediaMemory } = require("../middleware/uploadMiddleware");

const router = express.Router();

// Attendance
router.get("/attendance", protect, getAttendance);
router.get("/attendance/student/:studentId", protect, getStudentAttendanceSummary);
router.post(
    "/attendance/mark",
    protect,
    authorize("admin", "teacher"),
    [body("entries").isArray({ min: 1 }).withMessage("Attendance entries array is required")],
    validateRequest,
    markAttendance
);

// Leave Reasons
router.get("/leaves", protect, getLeaveReasons);
router.post(
    "/leaves",
    protect,
    authorize("student"),
    [
        body("date").notEmpty().withMessage("Date is required"),
        body("slotId").notEmpty().withMessage("Slot ID is required"),
        body("reason").trim().notEmpty().withMessage("Leave reason is required")
    ],
    validateRequest,
    submitLeaveReason
);
router.patch("/leaves/:id/approve", protect, authorize("admin", "teacher"), approveLeaveReason);

// Assignments
router.get("/assignments", protect, getAssignments);
router.post(
    "/assignments",
    protect,
    authorize("admin", "teacher"),
    uploadMediaMemory.single("attachment"),
    [
        body("title").trim().notEmpty().withMessage("Title is required"),
        body("subject").trim().notEmpty().withMessage("Subject is required"),
        body("year").isIn(["1st Year", "2nd Year", "3rd Year"]).withMessage("Valid BCA year is required"),
        body("dueDate").notEmpty().withMessage("Due date is required")
    ],
    validateRequest,
    createAssignment
);
router.post("/assignments/:id/submit", protect, authorize("student"), uploadMediaMemory.single("file"), submitAssignment);
router.patch("/assignments/:id/evaluate", protect, authorize("admin", "teacher"), evaluateAssignmentSubmission);
router.delete("/assignments/:id", protect, authorize("admin", "teacher"), deleteAssignment);

// Exams & Results
router.get("/exams", protect, getExams);
router.post(
    "/exams",
    protect,
    authorize("admin", "teacher"),
    [
        body("studentId").notEmpty().withMessage("Student ID is required"),
        body("subject").notEmpty().withMessage("Subject is required"),
        body("internal").isFloat({ min: 0, max: 30 }).withMessage("Internal marks must be 0–30"),
        body("semester").isFloat({ min: 0, max: 70 }).withMessage("Semester marks must be 0–70")
    ],
    validateRequest,
    createExamResult
);
router.put("/exams/:id", protect, authorize("admin", "teacher"), updateExamResult);
router.delete("/exams/:id", protect, authorize("admin", "teacher"), deleteExamResult);

// Fees
router.get("/fees", protect, authorize("admin", "finance", "faculty", "student"), getFees);
router.post("/fees", protect, authorize("admin", "finance", "faculty"), createFee);
router.post(
    "/fees/publish-semester",
    protect,
    authorize("admin", "finance", "faculty"),
    [
        body("semester").trim().notEmpty().withMessage("Semester is required"),
        body("amount").isFloat({ min: 100 }).withMessage("Amount must be at least 100")
    ],
    validateRequest,
    publishSemesterFee
);
router.put("/fees/:id", protect, authorize("admin", "finance", "faculty"), updateFee);
router.delete("/fees/:id", protect, authorize("admin", "finance", "faculty"), deleteFee);
router.get("/fees/hostel-students", protect, authorize("admin", "finance", "faculty"), getHostelStudents);
router.patch("/fees/hostel-students/:studentId", protect, authorize("admin", "finance", "faculty"), updateStudentHostelStatus);
router.post(
    "/fees/publish-hostel",
    protect,
    authorize("admin", "finance", "faculty"),
    [
        body("month").trim().notEmpty().withMessage("Month is required"),
        body("amount").isFloat({ min: 100 }).withMessage("Amount must be at least 100")
    ],
    validateRequest,
    publishHostelFee
);

// Daily Teaching Logs
router.get("/teaching-logs", protect, authorize("admin", "coordinator", "teacher"), getTeachingLogs);
router.post(
    "/teaching-logs",
    protect,
    authorize("teacher"),
    [
        body("subject").notEmpty().withMessage("Subject is required"),
        body("topic").trim().notEmpty().withMessage("Topic is required"),
        body("details").trim().notEmpty().withMessage("Teaching details are required")
    ],
    validateRequest,
    createTeachingLog
);
router.patch("/teaching-logs/:id/review", protect, authorize("admin", "coordinator"), reviewTeachingLog);
router.delete("/teaching-logs/:id", protect, authorize("admin", "coordinator", "teacher"), deleteTeachingLog);

module.exports = router;
