const mongoose = require("mongoose");

const leaveReasonSchema = new mongoose.Schema(
    {
        studentId: { type: String, required: true },
        studentName: { type: String, required: true },
        year: { type: String, enum: ["1st Year", "2nd Year", "3rd Year"], required: true },
        date: { type: String, required: true },
        slotId: { type: String, required: true }, // slot1..slot4 or full-day
        slotLabel: { type: String, required: true },
        subject: { type: String, default: "All Subjects" },
        reason: { type: String, required: true, trim: true },
        status: { type: String, enum: ["Pending", "Approved"], default: "Pending" }
    },
    { timestamps: true }
);

module.exports = mongoose.model("LeaveReason", leaveReasonSchema);
