const mongoose = require("mongoose");

const holidaySchema = new mongoose.Schema(
  {
    date: { type: String, required: true, unique: true },
    reason: { type: String, required: true, trim: true },
    type: { type: String, enum: ["Sudden Leave", "Holiday", "Working Override", "Special Class"], default: "Sudden Leave" },
    publishedBy: { type: String, default: "Campus Office" },
    publishedRole: { type: String, default: "coordinator" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Holiday", holidaySchema);
