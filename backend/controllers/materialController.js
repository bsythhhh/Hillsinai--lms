const fs = require("fs");
const path = require("path");
const Material = require("../models/Material");
const { createNotification, removeNotificationsBySource } = require("../utils/notify");
const { canTeacherAccessSubject, canTeacherAccessYear } = require("../utils/teacherScope");
const { uploadBufferToPersistentStorage, streamGridFsMedia, deleteStoredMediaByUrl } = require("../utils/mediaStorage");

const sanitizeMaterialLink = (url) => {
  const s = String(url || "").trim();
  return /^https?:\/\/(www\.)?example\.com/i.test(s) ? "" : s;
};

const getMaterials = async (req, res, next) => {
  try {
    const { type, year, subject } = req.query;
    const query = {};
    if (type && type !== "all") query.type = type;
    if (year && year !== "all") query.year = year;
    if (subject && subject !== "all") query.subject = subject;
    if (req.user.role === "student") {
      query.year = req.user.years?.[0] || "1st Year";
    }

    let list = await Material.find(query).sort({ createdAt: -1 }).lean();
    if (req.user.role === "teacher") {
      list = list.filter(
        (m) => canTeacherAccessSubject(req.user, m.subject) && canTeacherAccessYear(req.user, m.year)
      );
    }
    list = list.map((m) => ({ ...m, link: sanitizeMaterialLink(m.link) }));
    res.json({ success: true, count: list.length, data: list });
  } catch (error) {
    next(error);
  }
};

const createMaterial = async (req, res, next) => {
  try {
    const { title, type, year, subject, desc, link } = req.body;
    if (req.user.role === "teacher") {
      if (!canTeacherAccessSubject(req.user, subject) || !canTeacherAccessYear(req.user, year || "1st Year")) {
        return res.status(403).json({
          success: false,
          message: "You can only publish materials for your assigned subjects and years."
        });
      }
    }
    const file = req.file;
    let uploadedUrl = "";
    if (file) {
      const uploaded = await uploadBufferToPersistentStorage(file);
      if (uploaded?.url) uploadedUrl = uploaded.url;
    }
    const item = await Material.create({
      title,
      type: type || "Study Material",
      year: year || "1st Year",
      subject,
      teacher: req.user.name,
      teacherId: req.user.campusId || "",
      date: new Date().toISOString().slice(0, 10),
      link: sanitizeMaterialLink(link),
      fileName: file ? file.originalname : "",
      fileMime: file ? file.mimetype : "",
      filePath: file ? file.originalname : "",
      fileUrl: uploadedUrl,
      fileSize: file ? file.size : 0,
      desc
    });
    await createNotification({
      title: `New ${item.type}: ${item.title}`,
      message: `${req.user.name} uploaded ${item.type} for ${item.subject} (${item.year}).`,
      category: "material",
      targetRoles: ["student"],
      targetYear: item.year,
      sourceId: item._id,
      linkTab: "materials",
      createdByName: req.user.name
    });
    res.status(201).json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};

const downloadMaterial = async (req, res, next) => {
  try {
    const item = await Material.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: "Material not found" });

    if (item.fileUrl) {
      const gridMatch = String(item.fileUrl).match(/\/api\/media\/([a-f0-9]{24})/i);
      if (gridMatch) {
        res.setHeader("Content-Disposition", `inline; filename="${item.fileName || "material"}"`);
        req.params.id = gridMatch[1];
        return streamGridFsMedia(req, res, next);
      }
      if (/^https?:\/\//i.test(item.fileUrl)) {
        return res.redirect(item.fileUrl);
      }
    }

    if (!item.filePath) {
      return res.status(404).json({ success: false, message: "No uploaded file attached to this material" });
    }

    const fullPath = path.join(__dirname, "..", "uploads", item.filePath);
    if (!fs.existsSync(fullPath)) {
      const safeFallback = sanitizeMaterialLink(item.link);
      if (safeFallback) {
        return res.redirect(/^https?:\/\//i.test(safeFallback) ? safeFallback : `https://${safeFallback}`);
      }
      return res.status(404).json({ success: false, message: "Uploaded file not found on server. Please re-upload this material." });
    }

    const stat = fs.statSync(fullPath);
    const range = req.headers.range;
    const mime = item.fileMime || "application/octet-stream";

    if (range && mime.startsWith("video/")) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${stat.size}`,
        "Accept-Ranges": "bytes",
        "Content-Length": chunkSize,
        "Content-Type": mime
      });
      return fs.createReadStream(fullPath, { start, end }).pipe(res);
    }

    res.setHeader("Content-Type", mime);
    res.setHeader("Content-Disposition", `inline; filename="${item.fileName || item.filePath}"`);
    return fs.createReadStream(fullPath).pipe(res);
  } catch (error) {
    next(error);
  }
};

const deleteMaterial = async (req, res, next) => {
  try {
    const item = await Material.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: "Material not found" });
    await Promise.all([
      removeNotificationsBySource(req.params.id),
      deleteStoredMediaByUrl(item.fileUrl)
    ]);

    if (item.filePath) {
      const fullPath = path.join(__dirname, "..", "uploads", item.filePath);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    }
    res.json({ success: true, message: "Material removed" });
  } catch (error) {
    next(error);
  }
};

module.exports = { getMaterials, createMaterial, downloadMaterial, deleteMaterial };
