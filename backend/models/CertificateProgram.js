const mongoose = require("mongoose");

const certificateProgramSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    certificateType: { type: String, default: "Course Completion", trim: true },
    defaultTitle: { type: String, default: "Certificate of Excellence", trim: true },
    description: {
      type: String,
      default: "Has successfully demonstrated outstanding academic dedication and completed all programme milestones.",
      trim: true
    },
    templateId: {
      type: String,
      enum: ["classic-green", "royal-gold", "modern-minimal"],
      default: "classic-green"
    },
    issuerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    issuerName: { type: String, required: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model("CertificateProgram", certificateProgramSchema);
