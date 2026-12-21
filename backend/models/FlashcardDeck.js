const mongoose = require("mongoose");

const flashcardItemSchema = new mongoose.Schema({
  question: { type: String, required: true, trim: true },
  answer: { type: String, required: true, trim: true },
  difficulty: {
    type: String,
    enum: ["Easy", "Medium", "Hard"],
    default: "Medium"
  }
});

const flashcardDeckSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    topic: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    targetYears: {
      type: [String],
      default: ["1st Year"]
    },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    teacherCampusId: { type: String, default: "" },
    teacherName: { type: String, default: "" },
    status: {
      type: String,
      enum: ["draft", "published"],
      default: "draft",
      index: true
    },
    sourceType: {
      type: String,
      enum: ["manual", "ai-topic", "ai-notes"],
      default: "manual"
    },
    difficulty: {
      type: String,
      enum: ["Easy", "Medium", "Hard", "Mixed"],
      default: "Mixed"
    },
    cards: { type: [flashcardItemSchema], default: [] },
    publishedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

flashcardDeckSchema.index({ teacherId: 1, status: 1, updatedAt: -1 });
flashcardDeckSchema.index({ status: 1, targetYears: 1 });

module.exports = mongoose.model("FlashcardDeck", flashcardDeckSchema);
