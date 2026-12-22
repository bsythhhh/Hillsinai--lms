const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    actorId: { type: String, default: "" },
    actorName: { type: String, default: "" },
    actorRole: { type: String, default: "" },
    note: { type: String, default: "" },
    at: { type: Date, default: Date.now }
  },
  { _id: false }
);

const certificateSchema = new mongoose.Schema(
  {
    certificateId: { type: String, required: true, unique: true, index: true },
    recipientRole: { type: String, enum: ["student", "teacher"], default: "student", index: true },
    studentId: { type: String, required: true, index: true },
    studentName: { type: String, required: true, trim: true },
    dept: { type: String, default: "Work Integrated BCA", trim: true },
    year: { type: String, default: "1st Year", trim: true },
    title: { type: String, required: true, trim: true },
    certificateType: { type: String, default: "Course Completion", trim: true },
    programId: { type: mongoose.Schema.Types.ObjectId, ref: "CertificateProgram", default: null },
    programName: { type: String, default: "", trim: true },
    courseName: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    issueDate: { type: String, required: true },
    validUntil: { type: String, default: "" },
    templateId: {
      type: String,
      enum: ["classic-green", "royal-gold", "modern-minimal"],
      default: "classic-green"
    },
    status: {
      type: String,
      enum: ["Draft", "PENDING_APPROVAL", "Pending Approval", "Changes Requested", "Approved", "Rejected", "Published", "Revoked"],
      default: "Draft",
      index: true
    },
    issuerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    issuerName: { type: String, required: true },
    coordinatorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    coordinatorName: { type: String, default: "" },
    rejectionRemarks: { type: String, default: "" },
    changeRequestRemarks: { type: String, default: "" },
    pdfUrl: { type: String, default: "" },
    verificationUrl: { type: String, default: "" },
    qrDataUrl: { type: String, default: "" },
    submittedAt: { type: Date, default: null },
    approvedAt: { type: Date, default: null },
    rejectedAt: { type: Date, default: null },
    publishedAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
    auditLogs: { type: [auditLogSchema], default: [] }
  },
  { timestamps: true }
);

certificateSchema.index({ studentId: 1, status: 1 });

module.exports = mongoose.model("Certificate", certificateSchema);
