const mongoose = require("mongoose");

const idHistorySchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    actorName: { type: String, default: "" },
    actorRole: { type: String, default: "sro" },
    note: { type: String, default: "" },
    at: { type: Date, default: Date.now }
  },
  { _id: false }
);

const studentIdCardSchema = new mongoose.Schema(
  {
    cardCode: { type: String, required: true, unique: true, index: true },
    studentRef: { type: mongoose.Schema.Types.ObjectId, ref: "Student", default: null },
    studentId: { type: String, required: true, unique: true, index: true },
    studentName: { type: String, required: true, trim: true },
    registerNumber: { type: String, required: true, trim: true },
    idCardNumber: { type: String, required: true, trim: true },
    dept: { type: String, default: "Work Integrated BCA", trim: true },
    course: { type: String, default: "Work Integrated BCA", trim: true },
    year: { type: String, default: "1st Year", trim: true },
    academicYear: { type: String, default: "2026-2027", trim: true },
    bloodGroup: { type: String, default: "", trim: true },
    photoUrl: { type: String, default: "", trim: true },
    photoPosition: {
      zoom: { type: Number, default: 1 },
      offsetX: { type: Number, default: 0 },
      offsetY: { type: Number, default: 0 }
    },
    institutionName: {
      type: String,
      default: "HILLSINAI FINISHING SCHOOL & SMART CAMPUS",
      trim: true
    },
    institutionAddress: {
      type: String,
      default: "Markaz Knowledge City, Kozhikode, Kerala 673580",
      trim: true
    },
    institutionContact: {
      type: String,
      default: "+91 7025494000 · info@hillsinai.com",
      trim: true
    },
    authorizedSignatory: {
      type: String,
      default: "Student Relation Officer",
      trim: true
    },
    instructions: {
      type: String,
      default: "This card must be carried on campus at all times. Non-transferable. If found, please return to Hillsinai Administration.",
      trim: true
    },
    issueDate: { type: String, required: true },
    expiryDate: { type: String, required: true },
    design: {
      primaryColor: { type: String, default: "#1C241B" },
      accentColor: { type: String, default: "#91AA86" },
      bgColor: { type: String, default: "#FFFFFF" },
      textColor: { type: String, default: "#141E14" }
    },
    status: {
      type: String,
      enum: ["Draft", "Published", "Unpublished", "Revoked"],
      default: "Draft",
      index: true
    },
    qrDataUrl: { type: String, default: "" },
    verificationUrl: { type: String, default: "" },
    pdfUrl: { type: String, default: "" },
    publishedAt: { type: Date, default: null },
    republishedAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
    revokeReason: { type: String, default: "" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    publicationHistory: { type: [idHistorySchema], default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.model("StudentIdCard", studentIdCardSchema);
