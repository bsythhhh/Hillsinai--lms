const mongoose = require("mongoose");

const moduleSubmissionSchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true },
    studentName: { type: String, required: true },
    answerPdfUrl: { type: String, required: true },
    answerPdfName: { type: String, required: true },
    answerPdfSize: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["Submitted", "Late Submitted", "Reviewed", "Marks Published"],
      default: "Submitted"
    },
    isLate: { type: Boolean, default: false },
    submittedAt: { type: Date, default: Date.now },
    marks: { type: Number, default: null },
    feedback: { type: String, default: "", trim: true },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: String, default: "" }
  },
  { _id: false }
);

const moduleTestSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    year: { type: String, enum: ["1st Year", "2nd Year", "3rd Year"], required: true },
    dept: { type: String, default: "Work Integrated BCA" },
    instructions: { type: String, default: "", trim: true },
    testDate: { type: String, required: true },
    deadline: { type: String, required: true },
    totalMarks: { type: Number, required: true, min: 1, max: 1000 },
    allowLateSubmission: { type: Boolean, default: true },
    allowResubmission: { type: Boolean, default: false },
    marksPublished: { type: Boolean, default: false },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    teacherCampusId: { type: String, default: "" },
    teacherName: { type: String, required: true },
    status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
    questionPaperUrl: { type: String, default: "" },
    questionPaperName: { type: String, default: "" },
    questionPaperSize: { type: Number, default: 0 },
    submissions: { type: [moduleSubmissionSchema], default: [] },
    publishedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

moduleTestSchema.index({ teacherId: 1, subject: 1, year: 1 });
moduleTestSchema.index({ status: 1, year: 1, subject: 1 });

module.exports = mongoose.model("ModuleTest", moduleTestSchema);
