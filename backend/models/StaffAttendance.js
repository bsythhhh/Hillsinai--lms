const mongoose = require("mongoose");

const staffAttendanceSchema = new mongoose.Schema(
  {
    date: { type: String, required: true },
    staffId: { type: String, required: true },
    status: { type: String, enum: ["Present", "Absent", "On Leave"], default: "Present" },
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

staffAttendanceSchema.index({ date: 1, staffId: 1 }, { unique: true });

module.exports = mongoose.model("StaffAttendance", staffAttendanceSchema);
