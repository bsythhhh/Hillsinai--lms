const Meeting = require("../models/Meeting");
const { createNotification, removeNotificationsBySource } = require("../utils/notify");

const getMeetings = async (req, res, next) => {
  try {
    const query = {};
    if (req.user.role === "student") {
      const studentYear = req.user.years?.[0] || "1st Year";
      query.audience = { $in: ["all", "student"] };
      query.year = { $in: ["all", studentYear] };
    } else if (req.user.role === "teacher") {
      const teacherYears = Array.isArray(req.user.years) && req.user.years.length ? req.user.years : ["1st Year", "2nd Year", "3rd Year"];
      query.audience = { $in: ["all", "teacher"] };
      query.year = { $in: ["all", ...teacherYears] };
    }

    const list = await Meeting.find(query).sort({ date: -1, createdAt: -1 }).lean();
    res.json({ success: true, count: list.length, data: list });
  } catch (error) {
    next(error);
  }
};

const createMeeting = async (req, res, next) => {
  try {
    const { title, audience, year, date, time, mode, venue, meetLink, agenda } = req.body;
    const meeting = await Meeting.create({
      title,
      audience: audience || "all",
      year: year || "all",
      date,
      time,
      mode: mode || "In-Person",
      venue: venue || "",
      meetLink: meetLink || "",
      agenda,
      publishedBy: req.user.name,
      publishedRole: req.user.role
    });

    const targetRoles =
      meeting.audience === "teacher"
        ? ["teacher"]
        : meeting.audience === "student"
        ? ["student"]
        : ["teacher", "student"];

    const locationText =
      meeting.mode === "Online"
        ? meeting.meetLink
          ? `Online (${meeting.meetLink})`
          : "Online Meeting"
        : meeting.venue || "Campus Hall";

    await createNotification({
      title: `Meeting Scheduled: ${meeting.title}`,
      message: `${req.user.name} (${req.user.role}) scheduled a meeting on ${meeting.date} at ${meeting.time} (${locationText}). Agenda: ${meeting.agenda}`,
      category: "update",
      targetRoles,
      targetYear: meeting.year || "all",
      sourceId: meeting._id,
      expiresAt: meeting.date,
      linkTab: "meetings",
      createdByName: req.user.name
    });

    res.status(201).json({ success: true, data: meeting });
  } catch (error) {
    next(error);
  }
};

const deleteMeeting = async (req, res, next) => {
  try {
    const item = await Meeting.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: "Meeting not found" });
    await removeNotificationsBySource(req.params.id);
    res.json({ success: true, message: "Meeting removed" });
  } catch (error) {
    next(error);
  }
};

module.exports = { getMeetings, createMeeting, deleteMeeting };
