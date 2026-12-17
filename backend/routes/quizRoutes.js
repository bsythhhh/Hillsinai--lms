const express = require("express");
const { body } = require("express-validator");
const {
  getQuizzes,
  createQuiz,
  startQuizAttempt,
  flagMalpractice,
  submitQuizAttempt,
  getQuizResults,
  togglePublishQuiz,
  deleteQuiz
} = require("../controllers/quizController");
const { protect, authorize } = require("../middleware/authMiddleware");
const { validateRequest } = require("../middleware/errorMiddleware");

const router = express.Router();

router.get("/quizzes", protect, getQuizzes);
router.post(
  "/quizzes",
  protect,
  authorize("admin", "teacher", "faculty"),
  [
    body("title").trim().notEmpty().withMessage("Quiz title is required"),
    body("subject").trim().notEmpty().withMessage("Subject is required"),
    body("questions").isArray({ min: 1 }).withMessage("At least 1 question is required")
  ],
  validateRequest,
  createQuiz
);
router.post("/quizzes/:id/start", protect, authorize("student"), startQuizAttempt);
router.post("/quizzes/:id/malpractice", protect, authorize("student"), flagMalpractice);
router.post("/quizzes/:id/submit", protect, authorize("student"), submitQuizAttempt);
router.get("/quizzes/:id/results", protect, authorize("admin", "teacher", "faculty"), getQuizResults);
router.patch("/quizzes/:id/publish", protect, authorize("admin", "teacher", "faculty"), togglePublishQuiz);
router.delete("/quizzes/:id", protect, authorize("admin", "teacher", "faculty"), deleteQuiz);

module.exports = router;
