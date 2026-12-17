const LiveClass = require("../models/LiveClass");
const { canTeacherAccessSubject, canTeacherAccessYear } = require("../utils/teacherScope");
const { createNotification, removeNotificationsBySource } = require("../utils/notify");

const getLiveClasses = async (req, res, next) => {
  try {
    const { year } = req.query;
    const query = {};
    if (req.user.role === "student") {
      const years = Array.isArray(req.user.years) && req.user.years.length ? req.user.years : ["1st Year"];
      query.year = { $in: years };
    } else if (year && year !== "all") {
      query.year = year;
    }

    let list = await LiveClass.find(query).sort({ date: -1, createdAt: -1 });
    if (req.user.role === "teacher") {
      list = list.filter(
        (lc) => canTeacherAccessSubject(req.user, lc.subject) && canTeacherAccessYear(req.user, lc.year)
      );
    }
    res.json({ success: true, count: list.length, data: list });
  } catch (error) {
    next(error);
  }
};

const createLiveClass = async (req, res, next) => {
  try {
    const { title, year, subject, date, time, meetLink, description } = req.body;
    if (req.user.role === "teacher") {
      if (!canTeacherAccessSubject(req.user, subject) || !canTeacherAccessYear(req.user, year)) {
        return res.status(403).json({
          success: false,
          message: "You can only schedule live classes for your assigned subjects and years."
        });
      }
    }

    const cleanLink = /^https?:\/\//i.test(meetLink.trim())
      ? meetLink.trim()
      : `https://${meetLink.trim()}`;

    const item = await LiveClass.create({
      title,
      year,
      subject,
      date,
      time,
      meetLink: cleanLink,
      description: description || "",
      teacher: req.user.name,
      teacherId: req.user.campusId || ""
    });

    await createNotification({
      title: `Live Class: ${title}`,
      message: `${req.user.name} scheduled a ${subject} Google Meet (${year}) on ${date} at ${time}.`,
      category: "live-class",
      targetRoles: ["student"],
      targetYear: year,
      sourceId: item._id,
      expiresAt: date,
      linkTab: "live-classes",
      createdByName: req.user.name
    });

    res.status(201).json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};

const deleteLiveClass = async (req, res, next) => {
  try {
    const item = await LiveClass.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: "Live class not found" });
    await removeNotificationsBySource(req.params.id);
    res.json({ success: true, message: "Live class removed" });
  } catch (error) {
    next(error);
  }
};

module.exports = { getLiveClasses, createLiveClass, deleteLiveClass };
