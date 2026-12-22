const mongoose = require("mongoose");

const testCaseSchema = new mongoose.Schema(
  {
    input: { type: String, default: "" },
    expectedOutput: { type: String, required: true },
    isHidden: { type: Boolean, default: false }
  },
  { _id: false }
);

const codingSubmissionSchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true },
    studentName: { type: String, required: true },
    language: { type: String, enum: ["python", "javascript", "web"], required: true },
    code: { type: String, default: "" },
    htmlCode: { type: String, default: "" },
    cssCode: { type: String, default: "" },
    jsCode: { type: String, default: "" },
    resultStatus: {
      type: String,
      enum: ["Accepted", "Wrong Answer", "Correct Code", "Wrong Code", "Compilation Error", "Runtime Error", "Time Limit Exceeded", "Pending Review"],
      default: "Pending Review"
    },
    passedCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
    totalCases: { type: Number, default: 0 },
    executionTimeMs: { type: Number, default: 0 },
    stdout: { type: String, default: "" },
    stderr: { type: String, default: "" },
    autoMarks: { type: Number, default: 0 },
    marks: { type: Number, default: null },
    feedback: { type: String, default: "", trim: true },
    submittedAt: { type: Date, default: Date.now },
    reviewedAt: { type: Date, default: null }
  },
  { _id: false }
);

const codingAssignmentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    year: { type: String, enum: ["1st Year", "2nd Year", "3rd Year"], required: true },
    language: { type: String, enum: ["python", "javascript", "web"], default: "python" },
    difficulty: { type: String, enum: ["Easy", "Medium", "Hard"], default: "Easy" },
    instructions: { type: String, required: true, trim: true },
    sampleInput: { type: String, default: "" },
    sampleOutput: { type: String, default: "" },
    starterCode: { type: String, default: "" },
    starterHtml: { type: String, default: "" },
    starterCss: { type: String, default: "" },
    starterJs: { type: String, default: "" },
    testCases: { type: [testCaseSchema], default: [] },
    maxMarks: { type: Number, default: 20, min: 1, max: 500 },
    deadline: { type: String, required: true },
    status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    teacherCampusId: { type: String, default: "" },
    teacherName: { type: String, required: true },
    submissions: { type: [codingSubmissionSchema], default: [] },
    publishedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

codingAssignmentSchema.index({ teacherId: 1, subject: 1, year: 1 });
codingAssignmentSchema.index({ status: 1, year: 1 });

module.exports = mongoose.model("CodingAssignment", codingAssignmentSchema);
