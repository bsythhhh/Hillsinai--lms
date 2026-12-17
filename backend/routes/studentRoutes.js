const express = require("express");
const { body } = require("express-validator");
const {
  getStudents,
  createStudent,
  updateStudent,
  deleteStudent,
  getStaff,
  createStaff,
  updateStaff,
  toggleStaffStatus,
  markStaffAttendance,
  getMyTeacherProfile,
  deleteStaff,
  getSubstitutions,
  assignSubstitution,
  deleteSubstitution
} = require("../controllers/studentController");
const { protect, authorize } = require("../middleware/authMiddleware");
const { validateRequest } = require("../middleware/errorMiddleware");

const router = express.Router();

// Students (Admin, Coordinator, SRO manage; Teachers, Faculty, Finance can read)
router.get("/students", protect, authorize("admin", "coordinator", "sro", "teacher", "faculty", "finance"), getStudents);
router.post(
  "/students",
  protect,
  authorize("admin", "coordinator", "sro"),
  [
    body("studentId").trim().notEmpty().withMessage("Student ID is required"),
    body("name").trim().notEmpty().withMessage("Name is required"),
    body("year").isIn(["1st Year", "2nd Year", "3rd Year"]).withMessage("Valid BCA year is required"),
    body("gender").isIn(["Male", "Female"]).withMessage("Gender must be Male or Female"),
    body("email").isEmail().withMessage("Valid email is required")
  ],
  validateRequest,
  createStudent
);
router.put("/students/:id", protect, authorize("admin", "coordinator", "sro"), updateStudent);
router.delete("/students/:id", protect, authorize("admin", "coordinator", "sro"), deleteStudent);

// Staff & Teachers
router.get("/staff/profile/me", protect, authorize("teacher", "faculty", "admin"), getMyTeacherProfile);
router.get("/staff", protect, authorize("admin", "coordinator", "teacher"), getStaff);
router.post(
  "/staff",
  protect,
  authorize("admin", "coordinator"),
  [
    body("name").trim().notEmpty().withMessage("Teacher name is required"),
    body("email").isEmail().withMessage("Valid email is required")
  ],
  validateRequest,
  createStaff
);
router.post(
  "/staff/attendance",
  protect,
  authorize("admin", "coordinator"),
  [body("entries").isArray({ min: 1 }).withMessage("Staff attendance entries required")],
  validateRequest,
  markStaffAttendance
);
router.put("/staff/:id", protect, authorize("admin", "coordinator"), updateStaff);
router.patch("/staff/:id/status", protect, authorize("admin", "coordinator"), toggleStaffStatus);
router.delete("/staff/:id", protect, authorize("admin", "coordinator"), deleteStaff);
router.get("/staff/substitutions", protect, authorize("admin", "coordinator", "teacher"), getSubstitutions);
router.post(
  "/staff/substitutions",
  protect,
  authorize("coordinator"),
  [
    body("date").notEmpty().withMessage("Date is required"),
    body("year").isIn(["1st Year", "2nd Year", "3rd Year"]).withMessage("Valid BCA year is required"),
    body("slotId").notEmpty().withMessage("Slot ID is required"),
    body("subject").notEmpty().withMessage("Subject is required"),
    body("substituteTeacherId").notEmpty().withMessage("Substitute teacher is required")
  ],
  validateRequest,
  assignSubstitution
);
router.delete("/staff/substitutions/:id", protect, authorize("coordinator"), deleteSubstitution);

module.exports = router;
