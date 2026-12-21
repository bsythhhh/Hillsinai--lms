const fs = require("fs");
const path = require("path");
const multer = require("multer");

const uploadDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}-${safeName}`);
  }
});

const allowedMimes = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "video/mp4",
  "video/webm",
  "video/ogg",
  "video/quicktime",
  "video/x-matroska",
  "image/jpeg",
  "image/png",
  "image/webp"
]);

const uploadMaterial = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (allowedMimes.has(file.mimetype) || file.mimetype.startsWith("video/") || file.mimetype.startsWith("image/")) {
      return cb(null, true);
    }
    const err = new Error("Unsupported file type. Upload PDF, DOC, PPT, image, or video.");
    err.statusCode = 400;
    return cb(err);
  }
});

const uploadMediaMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (
      allowedMimes.has(file.mimetype) ||
      file.mimetype.startsWith("video/") ||
      file.mimetype.startsWith("image/")
    ) {
      return cb(null, true);
    }
    const err = new Error("Unsupported media type. Upload an image or video file.");
    err.statusCode = 400;
    return cb(err);
  }
});

const uploadPdfMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const isPdfMime = file.mimetype === "application/pdf";
    const isPdfExt = /\.pdf$/i.test(file.originalname || "");
    if (isPdfMime || isPdfExt) {
      return cb(null, true);
    }
    const err = new Error("Only PDF files (.pdf) are allowed.");
    err.statusCode = 400;
    return cb(err);
  }
});

module.exports = { uploadMaterial, uploadMediaMemory, uploadPdfMemory, uploadDir };
