const mongoose = require("mongoose");

const substitutionSchema = new mongoose.Schema(
  {
    date: { type: String, required: true },
    year: { type: String, enum: ["1st Year", "2nd Year", "3rd Year"], required: true },
    slotId: { type: String, required: true },
    time: { type: String, required: true },
    subject: { type: String, required: true },
    absentTeacherId: { type: String, required: true },
    absentTeacherName: { type: String, required: true },
    substituteTeacherId: { type: String, required: true },
    substituteTeacherName: { type: String, required: true }
  },
  { timestamps: true }
);

substitutionSchema.index({ date: 1, year: 1, slotId: 1 }, { unique: true });

module.exports = mongoose.model("Substitution", substitutionSchema);
