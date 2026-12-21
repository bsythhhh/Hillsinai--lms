const mongoose = require("mongoose");

const cardProgressSchema = new mongoose.Schema(
  {
    cardId: { type: String, required: true },
    status: { type: String, enum: ["known", "practice"], required: true }
  },
  { _id: false }
);

const flashcardProgressSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    studentId: { type: String, required: true },
    deckId: { type: mongoose.Schema.Types.ObjectId, ref: "FlashcardDeck", required: true },
    cardStatuses: { type: [cardProgressSchema], default: [] },
    knownCount: { type: Number, default: 0 },
    practiceCount: { type: Number, default: 0 },
    lastStudiedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

flashcardProgressSchema.index({ studentId: 1, deckId: 1 }, { unique: true });

module.exports = mongoose.model("FlashcardProgress", flashcardProgressSchema);
