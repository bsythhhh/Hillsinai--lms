const mongoose = require("mongoose");

const performanceReviewSchema = new mongoose.Schema(
  {
    reviewType: { type: String, enum: ["student", "teacher"], required: true },
    targetId: { type: String, required: true },
    targetName: { type: String, required: true },
    year: { type: String, default: "" },
    subject: { type: String, default: "" },
    rating: { type: String, enum: ["Excellent", "Good", "Average", "Bad"], required: true },
    reason: { type: String, required: true, trim: true },
    reviewerId: { type: String, required: true },
    reviewerName: { type: String, required: true },
    reviewerRole: { type: String, enum: ["teacher", "coordinator"], required: true },
    month: { type: String, default: () => new Date().toISOString().slice(0, 7) }
  },
  { timestamps: true }
);

module.exports = mongoose.model("PerformanceReview", performanceReviewSchema);
