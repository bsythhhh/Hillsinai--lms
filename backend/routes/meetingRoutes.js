const express = require("express");
const { body } = require("express-validator");
const { getMeetings, createMeeting, deleteMeeting } = require("../controllers/meetingController");
const { protect, authorize } = require("../middleware/authMiddleware");
const { validateRequest } = require("../middleware/errorMiddleware");

const router = express.Router();

router.get("/meetings", protect, authorize("admin", "coordinator", "teacher", "student"), getMeetings);
router.post(
  "/meetings",
  protect,
  authorize("admin", "coordinator"),
  [
    body("title").trim().notEmpty().withMessage("Meeting title is required"),
    body("date").notEmpty().withMessage("Meeting date is required"),
    body("time").trim().notEmpty().withMessage("Meeting time is required"),
    body("agenda").trim().notEmpty().withMessage("Meeting agenda is required")
  ],
  validateRequest,
  createMeeting
);
router.delete("/meetings/:id", protect, authorize("admin", "coordinator"), deleteMeeting);

module.exports = router;
