const mongoose = require("mongoose");

const staffAttendanceSchema = new mongoose.Schema(
  {
    date: { type: String, required: true },
    staffId: { type: String, required: true },
    forenoon: { type: String, enum: ["Present", "Absent", "On Leave"], default: "Present" },
    afternoon: { type: String, enum: ["Present", "Absent", "On Leave"], default: "Present" },
    status: { type: String, enum: ["Present", "Half Day", "Absent", "On Leave"], default: "Present" },
    attendanceValue: { type: Number, default: 1 },
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

staffAttendanceSchema.index({ date: 1, staffId: 1 }, { unique: true });

module.exports = mongoose.model("StaffAttendance", staffAttendanceSchema);
