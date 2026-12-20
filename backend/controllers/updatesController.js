const EventUpdate = require("../models/EventUpdate");
const ContactMessage = require("../models/ContactMessage");
const GalleryPhoto = require("../models/GalleryPhoto");
const { createNotification, removeNotificationsBySource } = require("../utils/notify");
const { uploadBufferToPersistentStorage, deleteStoredMediaByUrl } = require("../utils/mediaStorage");

const getUpdates = async (req, res, next) => {
    try {
        const { type } = req.query;
        const query = type && type !== "all" ? { type } : {};
        const updates = await EventUpdate.find(query).sort({ createdAt: -1 });
        res.json({ success: true, count: updates.length, data: updates });
    } catch (error) {
        next(error);
    }
};

const createUpdate = async (req, res, next) => {
    try {
        const payload = { ...req.body };
        const filesToProcess = [];
        if (req.file) filesToProcess.push(req.file);
        if (req.files && typeof req.files === "object") {
            ["photo", "videoFile", "media"].forEach((key) => {
                if (Array.isArray(req.files[key])) {
                    req.files[key].forEach((f) => filesToProcess.push(f));
                }
            });
        }

        for (const file of filesToProcess) {
            const uploaded = await uploadBufferToPersistentStorage(file);
            if (!uploaded?.url) continue;
            if (file.mimetype && file.mimetype.startsWith("video/")) {
                payload.video = uploaded.url;
            } else {
                payload.img = uploaded.url;
            }
        }

        const update = await EventUpdate.create(payload);
        await createNotification({
            title: `${update.type}: ${update.title}`,
            message: `${update.desc} (${update.date} · ${update.venue})`,
            category: "update",
            targetRoles: ["student", "teacher"],
            targetYear: "all",
            sourceId: update._id,
            expiresAt: update.date,
            linkTab: "events",
            createdByName: req.user?.name || "Campus Media"
        });
        res.status(201).json({ success: true, data: update });
    } catch (error) {
        next(error);
    }
};

const toggleEventRegistration = async (req, res, next) => {
    try {
        const event = await EventUpdate.findById(req.params.id);
        if (!event) return res.status(404).json({ success: false, message: "Event not found" });

        const studentId = req.user.studentId || String(req.user._id);
        const idx = event.registeredStudentIds.indexOf(studentId);
        if (idx === -1) {
            event.registeredStudentIds.push(studentId);
        } else {
            event.registeredStudentIds.splice(idx, 1);
        }
        await event.save();
        res.json({ success: true, data: event });
    } catch (error) {
        next(error);
    }
};

const deleteUpdate = async (req, res, next) => {
    try {
        const item = await EventUpdate.findByIdAndDelete(req.params.id);
        if (!item) return res.status(404).json({ success: false, message: "Update not found" });
        await Promise.all([
            removeNotificationsBySource(req.params.id),
            deleteStoredMediaByUrl(item.img),
            deleteStoredMediaByUrl(item.video)
        ]);
        res.json({ success: true, message: "Update removed" });
    } catch (error) {
        next(error);
    }
};

const submitContactMessage = async (req, res, next) => {
    try {
        const msg = await ContactMessage.create(req.body);
        res.status(201).json({ success: true, message: "Thank you! Your message has been received.", data: msg });
    } catch (error) {
        next(error);
    }
};

const getContactMessages = async (req, res, next) => {
    try {
        const messages = await ContactMessage.find().sort({ createdAt: -1 });
        res.json({ success: true, data: messages });
    } catch (error) {
        next(error);
    }
};

const getGalleryPhotos = async (_req, res, next) => {
    try {
        const photos = await GalleryPhoto.find().sort({ createdAt: -1 }).lean();
        res.json({ success: true, count: photos.length, data: photos });
    } catch (error) {
        next(error);
    }
};

const createGalleryPhoto = async (req, res, next) => {
    try {
        let imgUrl = String(req.body.img || "").trim();
        if (req.file) {
            const uploaded = await uploadBufferToPersistentStorage(req.file);
            if (uploaded?.url) imgUrl = uploaded.url;
        }
        if (!imgUrl) {
            return res.status(400).json({ success: false, message: "Please select a photo to upload or provide an image URL" });
        }
        const title = String(req.body.title || "Campus Moment").trim();
        const photo = await GalleryPhoto.create({
            title,
            alt: String(req.body.alt || title).trim(),
            img: imgUrl,
            uploadedBy: req.user?.name || "Campus Media",
            uploadedRole: req.user?.role || "media"
        });
        res.status(201).json({ success: true, data: photo });
    } catch (error) {
        next(error);
    }
};

const deleteGalleryPhoto = async (req, res, next) => {
    try {
        const photo = await GalleryPhoto.findByIdAndDelete(req.params.id);
        if (!photo) return res.status(404).json({ success: false, message: "Gallery photo not found" });
        await deleteStoredMediaByUrl(photo.img);
        res.json({ success: true, message: "Gallery photo removed" });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getUpdates,
    createUpdate,
    toggleEventRegistration,
    deleteUpdate,
    submitContactMessage,
    getContactMessages,
    getGalleryPhotos,
    createGalleryPhoto,
    deleteGalleryPhoto
};
