const express = require("express");
const {
  issuerLogin,
  issuerChangePassword,
  requirePasswordChanged,
  searchStudentsForIssuer,
  listIssuerPrograms,
  createIssuerProgram,
  deleteIssuerProgram,
  listIssuerCertificates,
  createCertificate,
  updateIssuerCertificate,
  deleteIssuerCertificate,
  submitCertificateForApproval,
  publishApprovedCertificate,
  listCoordinatorCertificates,
  approveCertificate,
  rejectCertificate,
  requestCertificateChanges,
  deleteCoordinatorCertificate,
  revokeCertificate,
  getMyStudentCertificates,
  deleteMyStudentCertificate,
  streamCertificatePdf,
  verifyCertificatePublic
} = require("../controllers/certificateController");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

// Public QR Verification (no private student IDs exposed)
router.get("/certificates/verify/:certificateId", verifyCertificatePublic);

// Separate Certificate Issuing Portal Auth
router.post("/certificates/issuer/login", issuerLogin);
router.post("/certificates/issuer/change-password", protect, authorize("issuer"), issuerChangePassword);

// Issuer Portal Protected Routes (require password change first)
router.get("/certificates/issuer/students", protect, authorize("issuer"), requirePasswordChanged, searchStudentsForIssuer);
router.get("/certificates/issuer/programs", protect, authorize("issuer"), requirePasswordChanged, listIssuerPrograms);
router.post("/certificates/issuer/programs", protect, authorize("issuer"), requirePasswordChanged, createIssuerProgram);
router.delete("/certificates/issuer/programs/:id", protect, authorize("issuer"), requirePasswordChanged, deleteIssuerProgram);
router.get("/certificates/issuer/list", protect, authorize("issuer"), requirePasswordChanged, listIssuerCertificates);
router.post("/certificates/issuer/create", protect, authorize("issuer"), requirePasswordChanged, createCertificate);
router.put("/certificates/issuer/:id", protect, authorize("issuer"), requirePasswordChanged, updateIssuerCertificate);
router.delete("/certificates/issuer/:id", protect, authorize("issuer"), requirePasswordChanged, deleteIssuerCertificate);
router.post("/certificates/issuer/:id/submit", protect, authorize("issuer"), requirePasswordChanged, submitCertificateForApproval);
router.post("/certificates/issuer/:id/publish", protect, authorize("issuer"), requirePasswordChanged, publishApprovedCertificate);

// Coordinator Approval Routes
router.get("/certificates/coordinator/list", protect, authorize("coordinator"), listCoordinatorCertificates);
router.post("/certificates/coordinator/:id/approve", protect, authorize("coordinator"), approveCertificate);
router.post("/certificates/coordinator/:id/reject", protect, authorize("coordinator"), rejectCertificate);
router.post("/certificates/coordinator/:id/request-changes", protect, authorize("coordinator"), requestCertificateChanges);
router.delete("/certificates/coordinator/:id", protect, authorize("coordinator"), deleteCoordinatorCertificate);

// Admin Revocation Route
router.post("/certificates/admin/:id/revoke", protect, authorize("admin"), revokeCertificate);

// Student & Teacher Portal Routes (My Certificates)
router.get("/certificates/student/mine", protect, authorize("student", "teacher", "faculty"), getMyStudentCertificates);
router.delete("/certificates/student/:id", protect, authorize("student", "teacher", "faculty"), deleteMyStudentCertificate);

// Protected PDF Streaming
router.get("/certificates/:id/pdf", protect, streamCertificatePdf);

module.exports = router;
