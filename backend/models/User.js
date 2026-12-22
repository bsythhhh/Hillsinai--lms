const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    campusId: { type: String, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    role: {
      type: String,
      enum: ["admin", "coordinator", "sro", "finance", "media", "teacher", "faculty", "student", "issuer"],
      default: "student"
    },
    dept: { type: String, default: "Work Integrated BCA" },
    subjects: { type: [String], default: [] },
    years: { type: [String], default: ["1st Year"] },
    designation: { type: String, default: "" },
    phone: { type: String, default: "" },
    staffStatus: { type: String, enum: ["Present", "Absent", "On Leave"], default: "Present" },
    studentId: { type: String, trim: true },
    mustChangePassword: { type: Boolean, default: false }
  },
  { timestamps: true }
);

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.matchPassword = function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model("User", userSchema);
