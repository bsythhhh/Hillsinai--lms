const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["mcq", "text"], required: true },
    q: { type: String, required: true, trim: true },
    options: { type: [String], default: [] },
    answer: { type: Number, default: 0 }
  },
  { _id: false }
);

const quizSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    year: { type: String, enum: ["1st Year", "2nd Year", "3rd Year"], default: "1st Year" },
    teacher: { type: String, required: true, trim: true },
    teacherId: { type: String, default: "" },
    durationMins: { type: Number, default: 10, min: 1, max: 180 },
    startTime: { type: String, default: "" },
    endTime: { type: String, default: "" },
    resultsPublished: { type: Boolean, default: false },
    date: { type: String, required: true },
    questions: { type: [questionSchema], default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Quiz", quizSchema);
