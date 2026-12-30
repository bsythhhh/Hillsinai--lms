const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema(
    {
        studentId: { type: String, required: true, unique: true, trim: true },
        universityId: { type: String, default: "", trim: true },
        name: { type: String, required: true, trim: true },
        dept: { type: String, default: "Work Integrated BCA" },
        year: { type: String, enum: ["1st Year", "2nd Year", "3rd Year"], required: true },
        gender: { type: String, enum: ["Male", "Female"], required: true },
        phone: { type: String, required: true, trim: true },
        email: { type: String, required: true, lowercase: true, trim: true },
        photoUrl: { type: String, default: "", trim: true },
        bloodGroup: { type: String, default: "", trim: true },
        inHostel: { type: Boolean, default: false },
        hostelRoom: { type: String, default: "", trim: true }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Student", studentSchema);
