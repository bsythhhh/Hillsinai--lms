const mongoose = require("mongoose");

const materialSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["Study Material", "Notes", "Recorded Class"],
      default: "Study Material"
    },
    year: { type: String, enum: ["1st Year", "2nd Year", "3rd Year"], default: "1st Year" },
    subject: { type: String, required: true, trim: true },
    teacher: { type: String, required: true, trim: true },
    teacherId: { type: String, default: "" },
    date: { type: String, required: true },
    link: { type: String, default: "" },
    fileName: { type: String, default: "" },
    fileMime: { type: String, default: "" },
    filePath: { type: String, default: "" },
    fileUrl: { type: String, default: "" },
    fileSize: { type: Number, default: 0 },
    desc: { type: String, required: true, trim: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Material", materialSchema);
