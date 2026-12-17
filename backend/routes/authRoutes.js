const express = require("express");
const { body } = require("express-validator");
const { registerUser, loginUser, getMe } = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");
const { validateRequest } = require("../middleware/errorMiddleware");

const router = express.Router();

router.post(
  "/register",
  [
    body("name").trim().notEmpty().withMessage("Name is required"),
    body("email").isEmail().withMessage("Valid email is required"),
    body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
    body("role")
      .optional()
      .isIn(["admin", "coordinator", "sro", "finance", "media", "teacher", "faculty", "student"])
      .withMessage("Invalid role")
  ],
  validateRequest,
  registerUser
);

router.post(
  "/login",
  [
    body("identifier").trim().notEmpty().withMessage("Campus ID or email is required"),
    body("password").notEmpty().withMessage("Password is required")
  ],
  validateRequest,
  loginUser
);

router.get("/me", protect, getMe);

module.exports = router;
