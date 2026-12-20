const mongoose = require("mongoose");

const submissionSchema = new mongoose.Schema(
    {
        studentId: { type: String, required: true },
        studentName: { type: String, default: "" },
        file: { type: String, required: true },
        fileUrl: { type: String, default: "" },
        pdfData: { type: String, default: "" },
        fileLink: { type: String, default: "" },
        note: { type: String, default: "" },
        grade: { type: String, default: "" },
        feedback: { type: String, default: "" },
        evaluatedAt: { type: String, default: "" },
        submittedAt: { type: String, required: true }
    },
    { _id: false }
);

const assignmentSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        dept: { type: String, default: "Work Integrated BCA" },
        year: { type: String, enum: ["1st Year", "2nd Year", "3rd Year"], required: true },
        subject: { type: String, required: true },
        dueDate: { type: String, required: true },
        teacher: { type: String, required: true },
        description: { type: String, required: true },
        attachmentUrl: { type: String, default: "" },
        attachmentName: { type: String, default: "" },
        attachmentType: { type: String, default: "" },
        submissions: { type: [submissionSchema], default: [] }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Assignment", assignmentSchema);
