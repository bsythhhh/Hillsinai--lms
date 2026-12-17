const mongoose = require("mongoose");

const liveClassSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    year: { type: String, enum: ["1st Year", "2nd Year", "3rd Year"], required: true },
    subject: { type: String, required: true, trim: true },
    date: { type: String, required: true },
    time: { type: String, required: true, trim: true },
    meetLink: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    teacher: { type: String, required: true },
    teacherId: { type: String, default: "" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("LiveClass", liveClassSchema);
