const mongoose = require("mongoose");

const teachingLogSchema = new mongoose.Schema(
    {
        teacherId: { type: String, required: true },
        teacherName: { type: String, required: true },
        subject: { type: String, required: true },
        year: { type: String, default: "1st Year" },
        date: { type: String, required: true },
        slot: { type: String, required: true },
        topic: { type: String, required: true, trim: true },
        details: { type: String, required: true, trim: true },
        status: {
            type: String,
            enum: ["Submitted", "Submitted to Admin", "Reviewed by Coordinator", "Reviewed by Admin"],
            default: "Submitted to Admin"
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("TeachingLog", teachingLogSchema);
