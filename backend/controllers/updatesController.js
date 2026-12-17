const EventUpdate = require("../models/EventUpdate");
const ContactMessage = require("../models/ContactMessage");
const { createNotification, removeNotificationsBySource } = require("../utils/notify");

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
        if (req.file) {
            const uploadedUrl = `/uploads/${req.file.filename}`;
            if (req.file.mimetype && req.file.mimetype.startsWith("video/")) {
                payload.video = uploadedUrl;
            } else {
                payload.img = uploadedUrl;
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
        await removeNotificationsBySource(req.params.id);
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

module.exports = {
    getUpdates,
    createUpdate,
    toggleEventRegistration,
    deleteUpdate,
    submitContactMessage,
    getContactMessages
};
