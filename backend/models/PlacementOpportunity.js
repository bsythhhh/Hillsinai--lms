const mongoose = require("mongoose");

const placementOpportunitySchema = new mongoose.Schema(
  {
    academicYear: { type: String, required: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    companyLogoUrl: { type: String, default: "", trim: true },
    opportunityType: {
      type: String,
      enum: ["Internship", "Placement", "Internship & Placement"],
      default: "Internship"
    },
    title: { type: String, required: true, trim: true },
    jobRole: { type: String, required: true, trim: true },
    companyDescription: { type: String, default: "", trim: true },
    jobDescription: { type: String, required: true, trim: true },
    eligibilityCriteria: { type: String, default: "", trim: true },
    requiredSkills: { type: [String], default: [] },
    eligibleDepartment: { type: String, default: "All", trim: true },
    eligibleYears: { type: [String], default: ["1st Year", "2nd Year", "3rd Year"] },
    salaryOrStipend: { type: String, default: "", trim: true },
    location: { type: String, default: "", trim: true },
    applicationDeadline: { type: String, required: true },
    interviewDate: { type: String, default: "", trim: true },
    interviewTime: { type: String, default: "", trim: true },
    interviewVenue: { type: String, default: "", trim: true },
    contactInfo: { type: String, default: "", trim: true },
    additionalInstructions: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["Draft", "Published", "Closed"],
      default: "Draft",
      index: true
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    createdByName: { type: String, default: "Academic Coordinator" },
    publishedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model("PlacementOpportunity", placementOpportunitySchema);
