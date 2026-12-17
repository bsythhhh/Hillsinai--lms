const express = require("express");
const { body } = require("express-validator");
const {
  getLiveClasses,
  createLiveClass,
  deleteLiveClass
} = require("../controllers/liveClassController");
const { protect, authorize } = require("../middleware/authMiddleware");
const { validateRequest } = require("../middleware/errorMiddleware");

const router = express.Router();

router.get("/live-classes", protect, getLiveClasses);
router.post(
  "/live-classes",
  protect,
  authorize("admin", "teacher"),
  [
    body("title").trim().notEmpty().withMessage("Live class title is required"),
    body("year").isIn(["1st Year", "2nd Year", "3rd Year"]).withMessage("Valid BCA year is required"),
    body("subject").trim().notEmpty().withMessage("Subject is required"),
    body("date").notEmpty().withMessage("Date is required"),
    body("time").trim().notEmpty().withMessage("Time is required"),
    body("meetLink").trim().notEmpty().withMessage("Google Meet link is required")
  ],
  validateRequest,
  createLiveClass
);
router.delete("/live-classes/:id", protect, authorize("admin", "teacher"), deleteLiveClass);

module.exports = router;
