const mongoose = require("mongoose");

const pushSubscriptionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, required: true },
    campusId: { type: String, default: "" },
    studentId: { type: String, default: "" },
    years: { type: [String], default: [] },
    subjects: { type: [String], default: [] },
    deviceId: { type: String, default: "" },
    deviceName: { type: String, default: "Web Browser" },
    platform: { type: String, default: "web" },
    userAgent: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    lastSeenAt: { type: Date, default: Date.now },
    deliverySuccessCount: { type: Number, default: 0 },
    deliveryErrorCount: { type: Number, default: 0 },
    lastError: { type: String, default: "" },
    lastAttemptAt: { type: Date, default: null },
    endpoint: { type: String, required: true, unique: true },
    subscription: { type: mongoose.Schema.Types.Mixed, required: true }
  },
  { timestamps: true }
);

pushSubscriptionSchema.index({ userId: 1, isActive: 1 });
pushSubscriptionSchema.index({ role: 1, isActive: 1 });

module.exports = mongoose.model("PushSubscription", pushSubscriptionSchema);
