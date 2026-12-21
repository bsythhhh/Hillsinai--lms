const mongoose = require("mongoose");

const aiMessageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
    blockedReason: { type: String, default: "" },
    draftQuestions: { type: [mongoose.Schema.Types.Mixed], default: [] },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const aiChatSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    role: { type: String, enum: ["student", "teacher"], required: true },
    title: { type: String, default: "New Chat", trim: true },
    subject: { type: String, default: "" },
    year: { type: String, default: "" },
    mode: { type: String, default: "general" },
    messages: { type: [aiMessageSchema], default: [] }
  },
  { timestamps: true }
);

aiChatSchema.index({ userId: 1, role: 1, updatedAt: -1 });

module.exports = mongoose.model("AiChat", aiChatSchema);
