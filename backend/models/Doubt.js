const mongoose = require("mongoose");

const doubtSchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true },
    studentName: { type: String, required: true },
    year: { type: String, enum: ["1st Year", "2nd Year", "3rd Year"], required: true },
    subject: { type: String, required: true, trim: true },
    question: { type: String, required: true, trim: true },
    answer: { type: String, default: "" },
    answeredBy: { type: String, default: "" },
    answeredAt: { type: String, default: "" },
    status: { type: String, enum: ["Pending", "Answered"], default: "Pending" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Doubt", doubtSchema);
