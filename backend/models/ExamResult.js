const mongoose = require("mongoose");

function computeGrade(total) {
    if (total >= 90) return "A+";
    if (total >= 80) return "A";
    if (total >= 70) return "B+";
    if (total >= 60) return "B";
    if (total >= 50) return "C";
    return "D";
}

const examResultSchema = new mongoose.Schema(
    {
        studentId: { type: String, required: true },
        studentName: { type: String, required: true },
        dept: { type: String, default: "Work Integrated BCA" },
        year: { type: String, enum: ["1st Year", "2nd Year", "3rd Year"], required: true },
        subject: { type: String, required: true },
        internal: { type: Number, required: true, min: 0, max: 30 },
        semester: { type: Number, required: true, min: 0, max: 70 },
        total: { type: Number },
        grade: { type: String },
        published: { type: Boolean, default: true }
    },
    { timestamps: true }
);

examResultSchema.pre("save", function (next) {
    this.total = this.internal + this.semester;
    this.grade = computeGrade(this.total);
    next();
});

module.exports = mongoose.model("ExamResult", examResultSchema);
