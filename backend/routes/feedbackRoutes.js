const express = require("express");
const { body } = require("express-validator");
const {
  getDoubts,
  createDoubt,
  answerDoubt,
  deleteDoubt,
  getPerformanceReviews,
  createPerformanceReview,
  deletePerformanceReview
} = require("../controllers/feedbackController");
const { protect, authorize } = require("../middleware/authMiddleware");
const { validateRequest } = require("../middleware/errorMiddleware");

const router = express.Router();

// Doubts
router.get("/doubts", protect, authorize("student", "teacher", "admin"), getDoubts);
router.post(
  "/doubts",
  protect,
  authorize("student"),
  [
    body("subject").trim().notEmpty().withMessage("Subject is required"),
    body("question").trim().notEmpty().withMessage("Question is required")
  ],
  validateRequest,
  createDoubt
);
router.patch(
  "/doubts/:id/answer",
  protect,
  authorize("teacher", "admin"),
  [body("answer").trim().notEmpty().withMessage("Answer is required")],
  validateRequest,
  answerDoubt
);
router.delete("/doubts/:id", protect, authorize("student", "teacher", "admin"), deleteDoubt);

// Performance Reviews
router.get("/performance", protect, authorize("teacher", "coordinator", "admin"), getPerformanceReviews);
router.post(
  "/performance",
  protect,
  authorize("teacher", "coordinator"),
  [
    body("reviewType").isIn(["student", "teacher"]).withMessage("Invalid review type"),
    body("targetId").trim().notEmpty().withMessage("Target ID is required"),
    body("targetName").trim().notEmpty().withMessage("Target name is required"),
    body("rating").isIn(["Excellent", "Good", "Average", "Bad"]).withMessage("Invalid rating"),
    body("reason").trim().notEmpty().withMessage("Reason is required")
  ],
  validateRequest,
  createPerformanceReview
);
router.delete("/performance/:id", protect, authorize("teacher", "coordinator", "admin"), deletePerformanceReview);

module.exports = router;
