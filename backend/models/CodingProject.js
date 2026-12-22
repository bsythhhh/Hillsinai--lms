const mongoose = require("mongoose");

const codingProjectSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    studentId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    language: {
      type: String,
      enum: ["web", "javascript", "python"],
      default: "python"
    },
    htmlCode: { type: String, default: "" },
    cssCode: { type: String, default: "" },
    jsCode: { type: String, default: "" },
    pythonCode: { type: String, default: "" },
    lastOutput: { type: String, default: "" },
    lastError: { type: String, default: "" },
    lastRunAt: { type: Date, default: null }
  },
  { timestamps: true }
);

codingProjectSchema.index({ userId: 1, updatedAt: -1 });

module.exports = mongoose.model("CodingProject", codingProjectSchema);
