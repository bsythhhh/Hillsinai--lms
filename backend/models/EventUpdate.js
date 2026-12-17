const mongoose = require("mongoose");

const eventUpdateSchema = new mongoose.Schema(
    {
        type: { type: String, enum: ["College Event", "Sports Event", "Circular"], required: true },
        title: { type: String, required: true, trim: true },
        date: { type: String, required: true },
        venue: { type: String, required: true, trim: true },
        img: { type: String, default: "/images/campus1.jpeg" },
        video: { type: String, default: "" },
        desc: { type: String, required: true, trim: true },
        registeredStudentIds: { type: [String], default: [] }
    },
    { timestamps: true }
);

module.exports = mongoose.model("EventUpdate", eventUpdateSchema);
