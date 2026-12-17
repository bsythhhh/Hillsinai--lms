const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema(
    {
        date: { type: String, required: true }, // YYYY-MM-DD
        slotId: { type: String, required: true }, // slot1..slot4
        time: { type: String, default: "" },
        subject: { type: String, required: true },
        faculty: { type: String, default: "" },
        studentId: { type: String, required: true },
        year: { type: String, enum: ["1st Year", "2nd Year", "3rd Year"], required: true },
        status: { type: String, enum: ["Present", "Absent"], required: true },
        markedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
    },
    { timestamps: true }
);

attendanceSchema.index({ date: 1, slotId: 1, studentId: 1 }, { unique: true });

module.exports = mongoose.model("Attendance", attendanceSchema);
