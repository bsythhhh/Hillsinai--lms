const express = require("express");
const {
  getSroIdCardDashboard,
  uploadStudentPhoto,
  saveStudentIdCard,
  publishStudentIdCard,
  unpublishStudentIdCard,
  revokeStudentIdCard,
  reactivateStudentIdCard,
  bulkPublishStudentIdCards,
  getMyStudentIdCard,
  streamIdCardPdf,
  verifyIdCardPublic
} = require("../controllers/idCardController");
const { protect, authorize } = require("../middleware/authMiddleware");
const { uploadMediaMemory } = require("../middleware/uploadMiddleware");

const router = express.Router();

// Public QR Verification (no private student data exposed)
router.get("/id-cards/verify/:cardCode", verifyIdCardPublic);

// SRO Portal — Student ID Card Management
router.get("/id-cards/sro/dashboard", protect, authorize("sro"), getSroIdCardDashboard);
router.post("/id-cards/sro/photo/:studentId", protect, authorize("sro"), uploadMediaMemory.single("photo"), uploadStudentPhoto);
router.post("/id-cards/sro/save", protect, authorize("sro"), saveStudentIdCard);
router.post("/id-cards/sro/:studentId/publish", protect, authorize("sro"), publishStudentIdCard);
router.post("/id-cards/sro/:studentId/unpublish", protect, authorize("sro"), unpublishStudentIdCard);
router.post("/id-cards/sro/:studentId/revoke", protect, authorize("sro"), revokeStudentIdCard);
router.post("/id-cards/sro/:studentId/reactivate", protect, authorize("sro"), reactivateStudentIdCard);
router.post("/id-cards/sro/bulk-publish", protect, authorize("sro"), bulkPublishStudentIdCards);

// Student Portal — My ID Card
router.get("/id-cards/student/mine", protect, authorize("student"), getMyStudentIdCard);

// Protected PDF Streaming (SRO or owning Student)
router.get("/id-cards/:studentId/pdf", protect, streamIdCardPdf);

module.exports = router;
