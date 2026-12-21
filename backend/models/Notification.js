const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["update", "announcement", "fee", "assignment", "live-class", "quiz", "exam", "material"],
      default: "update"
    },
    targetRoles: { type: [String], default: ["student", "teacher"] },
    targetYear: { type: String, default: "all" },
    targetSubject: { type: String, default: "" },
    targetTeacherId: { type: String, default: "" },
    targetStudentId: { type: String, default: "" },
    sourceId: { type: String, default: "" },
    expiresAt: { type: String, default: "" },
    linkTab: { type: String, default: "overview" },
    createdByName: { type: String, default: "Hillsinai Campus" },
    readBy: { type: [String], default: [] }
  },
  { timestamps: true }
);

notificationSchema.index({ targetRoles: 1, createdAt: -1 });
notificationSchema.index({ expiresAt: 1 });

module.exports = mongoose.model("Notification", notificationSchema);
