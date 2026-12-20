const express = require("express");
const { body } = require("express-validator");
const {
  getUpdates,
  createUpdate,
  toggleEventRegistration,
  deleteUpdate,
  submitContactMessage,
  getContactMessages,
  getGalleryPhotos,
  createGalleryPhoto,
  deleteGalleryPhoto
} = require("../controllers/updatesController");
const { protect, authorize } = require("../middleware/authMiddleware");
const { validateRequest } = require("../middleware/errorMiddleware");
const { uploadMediaMemory } = require("../middleware/uploadMiddleware");
const { streamGridFsMedia } = require("../utils/mediaStorage");

const router = express.Router();

router.get("/media/:id", streamGridFsMedia);
router.get("/updates", getUpdates);
router.post(
  "/updates",
  protect,
  authorize("admin", "coordinator", "teacher", "media"),
  uploadMediaMemory.fields([
    { name: "media", maxCount: 1 },
    { name: "photo", maxCount: 1 },
    { name: "videoFile", maxCount: 1 }
  ]),
  [
    body("type").isIn(["College Event", "Sports Event", "Circular"]).withMessage("Invalid update type"),
    body("title").trim().notEmpty().withMessage("Title is required"),
    body("date").notEmpty().withMessage("Date is required"),
    body("venue").trim().notEmpty().withMessage("Venue is required"),
    body("desc").trim().notEmpty().withMessage("Description is required")
  ],
  validateRequest,
  createUpdate
);
router.post("/updates/:id/register", protect, authorize("student"), toggleEventRegistration);
router.delete("/updates/:id", protect, authorize("admin", "coordinator", "teacher", "media"), deleteUpdate);

router.post(
  "/contact",
  [
    body("name").trim().notEmpty().withMessage("Name is required"),
    body("email").isEmail().withMessage("Valid email is required"),
    body("subject").trim().notEmpty().withMessage("Subject is required"),
    body("message").trim().notEmpty().withMessage("Message is required")
  ],
  validateRequest,
  submitContactMessage
);
router.get("/contact", protect, authorize("admin"), getContactMessages);

router.get("/gallery", getGalleryPhotos);
router.post(
  "/gallery",
  protect,
  authorize("admin", "coordinator", "media"),
  uploadMediaMemory.single("photo"),
  createGalleryPhoto
);
router.delete("/gallery/:id", protect, authorize("admin", "coordinator", "media"), deleteGalleryPhoto);

module.exports = router;
