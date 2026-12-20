const mongoose = require("mongoose");

const meetingSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    audience: { type: String, enum: ["all", "teacher", "student"], default: "all" },
    year: { type: String, enum: ["all", "1st Year", "2nd Year", "3rd Year"], default: "all" },
    date: { type: String, required: true },
    time: { type: String, required: true, trim: true },
    mode: { type: String, enum: ["In-Person", "Online"], default: "In-Person" },
    venue: { type: String, default: "", trim: true },
    meetLink: { type: String, default: "", trim: true },
    agenda: { type: String, required: true, trim: true },
    publishedBy: { type: String, default: "Campus Office" },
    publishedRole: { type: String, default: "coordinator" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Meeting", meetingSchema);
