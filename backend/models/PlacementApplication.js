const mongoose = require("mongoose");

const sharingHistorySchema = new mongoose.Schema(
  {
    companyName: { type: String, required: true, trim: true },
    recipientEmail: { type: String, default: "", trim: true },
    shareMethod: { type: String, enum: ["Company Email", "WhatsApp", "PDF Download"], default: "Company Email" },
    recipientPhone: { type: String, default: "", trim: true },
    sharedByName: { type: String, default: "Academic Coordinator" },
    note: { type: String, default: "", trim: true },
    sharedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const placementApplicationSchema = new mongoose.Schema(
  {
    opportunityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PlacementOpportunity",
      required: true,
      index: true
    },
    studentId: { type: String, required: true, index: true },
    studentUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    studentName: { type: String, required: true, trim: true },
    dept: { type: String, default: "Work Integrated BCA", trim: true },
    year: { type: String, default: "1st Year", trim: true },
    email: { type: String, default: "", trim: true },
    cvFileUrl: { type: String, required: true },
    cvFileName: { type: String, required: true },
    consentToShare: { type: Boolean, required: true, default: false },
    consentAt: { type: Date, default: Date.now },
    resubmissionAllowed: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["Applied", "Under Review", "Shortlisted", "Interview Scheduled", "Rejected", "Selected"],
      default: "Applied",
      index: true
    },
    interview: {
      scheduled: { type: Boolean, default: false },
      date: { type: String, default: "" },
      time: { type: String, default: "" },
      mode: { type: String, default: "Online" },
      venueOrLink: { type: String, default: "" },
      message: { type: String, default: "" },
      scheduledAt: { type: Date, default: null }
    },
    coordinatorRemarks: { type: String, default: "", trim: true },
    submittedAt: { type: Date, default: Date.now },
    sharingHistory: { type: [sharingHistorySchema], default: [] }
  },
  { timestamps: true }
);

placementApplicationSchema.index({ opportunityId: 1, studentId: 1 }, { unique: true });

module.exports = mongoose.model("PlacementApplication", placementApplicationSchema);
