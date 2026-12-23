const express = require("express");
const {
  listCoordinatorOpportunities,
  createOpportunity,
  updateOpportunity,
  togglePublishOpportunity,
  deleteOpportunity,
  listCoordinatorApplications,
  updateApplicationStatus,
  shareApplicationsWithCompany,
  deleteCoordinatorApplication,
  deleteShareHistoryEntry,
  listStudentOpportunities,
  applyToOpportunity,
  listMyApplications,
  streamApplicationCv,
  streamSharedCvByToken
} = require("../controllers/placementController");
const { protect, authorize } = require("../middleware/authMiddleware");
const { uploadPdfMemory } = require("../middleware/uploadMiddleware");

const router = express.Router();

// Coordinator Portal — Internship & Placement
router.get("/placements/coordinator/opportunities", protect, authorize("coordinator"), listCoordinatorOpportunities);
router.post("/placements/coordinator/opportunities", protect, authorize("coordinator"), createOpportunity);
router.put("/placements/coordinator/opportunities/:id", protect, authorize("coordinator"), updateOpportunity);
router.patch("/placements/coordinator/opportunities/:id/publish", protect, authorize("coordinator"), togglePublishOpportunity);
router.delete("/placements/coordinator/opportunities/:id", protect, authorize("coordinator"), deleteOpportunity);
router.get("/placements/coordinator/applications", protect, authorize("coordinator"), listCoordinatorApplications);
router.patch("/placements/coordinator/applications/:id/status", protect, authorize("coordinator"), updateApplicationStatus);
router.post("/placements/coordinator/applications/share", protect, authorize("coordinator"), shareApplicationsWithCompany);
router.delete("/placements/coordinator/applications/:id", protect, authorize("coordinator"), deleteCoordinatorApplication);
router.delete("/placements/coordinator/applications/:id/share/:index", protect, authorize("coordinator"), deleteShareHistoryEntry);

// Student Portal — Internship & Placement
router.get("/placements/student/opportunities", protect, authorize("student"), listStudentOpportunities);
router.post("/placements/student/opportunities/:id/apply", protect, authorize("student"), uploadPdfMemory.single("cvPdf"), applyToOpportunity);
router.get("/placements/student/applications", protect, authorize("student"), listMyApplications);

// Protected CV PDF Viewing & Downloading (never public)
router.get("/placements/applications/:id/cv", protect, streamApplicationCv);
// Signed, 7-day expiring share link for WhatsApp / Email company sharing
router.get("/placements/shared-cv/:token", streamSharedCvByToken);

module.exports = router;
