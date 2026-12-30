const mongoose = require("mongoose");

const feeSchema = new mongoose.Schema(
  {
    receiptId: { type: String, required: true, unique: true },
    studentId: { type: String, required: true },
    studentName: { type: String, required: true },
    year: { type: String, enum: ["1st Year", "2nd Year", "3rd Year"], default: "1st Year" },
    feeType: { type: String, enum: ["Semester", "Hostel"], default: "Semester" },
    month: { type: String, default: "", trim: true },
    semester: { type: String, default: "1st Semester" },
    dept: { type: String, default: "Work Integrated BCA" },
    amount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    date: { type: String, required: true },
    status: { type: String, enum: ["Paid", "Partial", "Pending"], default: "Pending" }
  },
  { timestamps: true }
);

feeSchema.pre("save", function syncStatus(next) {
  if (this.isModified("status") && this.status === "Paid" && !this.paidAmount) {
    this.paidAmount = this.amount;
  }
  const paid = Math.min(this.amount, Math.max(0, Number(this.paidAmount || 0)));
  this.paidAmount = paid;
  if (paid >= this.amount && this.amount > 0) {
    this.status = "Paid";
  } else if (paid > 0) {
    this.status = "Partial";
  } else {
    this.status = "Pending";
  }
  next();
});

module.exports = mongoose.model("Fee", feeSchema);
