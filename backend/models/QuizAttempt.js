const mongoose = require("mongoose");

const quizAttemptSchema = new mongoose.Schema(
  {
    quizId: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true },
    studentId: { type: String, required: true },
    studentName: { type: String, required: true },
    year: { type: String, default: "1st Year" },
    startedAt: { type: Date, default: Date.now },
    submittedAt: { type: Date },
    mcqScore: { type: Number, default: 0 },
    mcqTotal: { type: Number, default: 0 },
    answers: { type: [mongoose.Schema.Types.Mixed], default: [] },
    textAnswers: { type: [mongoose.Schema.Types.Mixed], default: [] },
    questionOrder: { type: [Number], default: [] },
    optionOrders: { type: [[Number]], default: [] },
    malpracticeCount: { type: Number, default: 0 },
    malpracticeLogs: {
      type: [
        {
          reason: { type: String, required: true },
          count: { type: Number, default: 1 },
          time: { type: String, default: "" }
        }
      ],
      default: []
    },
    forcedExit: { type: Boolean, default: false },
    resultStatus: {
      type: String,
      enum: ["In Progress", "Evaluated", "Malpractice"],
      default: "In Progress"
    },
    date: { type: String, default: "" }
  },
  { timestamps: true }
);

quizAttemptSchema.index({ quizId: 1, studentId: 1 }, { unique: true });

module.exports = mongoose.model("QuizAttempt", quizAttemptSchema);
