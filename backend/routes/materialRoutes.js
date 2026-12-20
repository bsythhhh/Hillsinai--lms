const express = require("express");
const { body } = require("express-validator");
const {
  getMaterials,
  createMaterial,
  downloadMaterial,
  deleteMaterial
} = require("../controllers/materialController");
const { protect, authorize } = require("../middleware/authMiddleware");
const { validateRequest } = require("../middleware/errorMiddleware");
const { uploadMediaMemory } = require("../middleware/uploadMiddleware");

const router = express.Router();

router.get("/materials", protect, getMaterials);
router.post(
  "/materials",
  protect,
  authorize("admin", "teacher", "faculty"),
  uploadMediaMemory.single("file"),
  [
    body("title").trim().notEmpty().withMessage("Material title is required"),
    body("subject").trim().notEmpty().withMessage("Subject is required"),
    body("desc").trim().notEmpty().withMessage("Description is required")
  ],
  validateRequest,
  createMaterial
);
router.get("/materials/:id/download", protect, downloadMaterial);
router.delete("/materials/:id", protect, authorize("admin", "teacher", "faculty"), deleteMaterial);

module.exports = router;
