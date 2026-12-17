const express = require("express");
const { body } = require("express-validator");
const { getHolidays, createHoliday, deleteHoliday } = require("../controllers/holidayController");
const { protect, authorize } = require("../middleware/authMiddleware");
const { validateRequest } = require("../middleware/errorMiddleware");

const router = express.Router();

router.get("/holidays", protect, getHolidays);
router.post(
  "/holidays",
  protect,
  authorize("admin", "coordinator"),
  [
    body("date").notEmpty().withMessage("Date is required"),
    body("reason").trim().notEmpty().withMessage("Leave reason is required")
  ],
  validateRequest,
  createHoliday
);
router.delete("/holidays/:id", protect, authorize("admin", "coordinator"), deleteHoliday);

module.exports = router;
