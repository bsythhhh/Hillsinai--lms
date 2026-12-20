const mongoose = require("mongoose");

const galleryPhotoSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    alt: { type: String, default: "", trim: true },
    img: { type: String, required: true, trim: true },
    uploadedBy: { type: String, default: "Campus Media" },
    uploadedRole: { type: String, default: "media" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("GalleryPhoto", galleryPhotoSchema);
