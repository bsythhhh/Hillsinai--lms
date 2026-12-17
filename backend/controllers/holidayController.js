const Holiday = require("../models/Holiday");
const { createNotification, removeNotificationsBySource } = require("../utils/notify");

const getHolidays = async (_req, res, next) => {
  try {
    const list = await Holiday.find({}).sort({ date: -1 });
    res.json({ success: true, count: list.length, data: list });
  } catch (error) {
    next(error);
  }
};

const createHoliday = async (req, res, next) => {
  try {
    const { date, reason, type } = req.body;
    const holiday = await Holiday.findOneAndUpdate(
      { date },
      {
        date,
        reason,
        type: type || "Sudden Leave",
        publishedBy: req.user.name,
        publishedRole: req.user.role
      },
      { upsert: true, new: true, runValidators: true }
    );

    await removeNotificationsBySource(holiday._id);
    const now = new Date();
    const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    if (date >= today) {
      const isWorking = holiday.type === "Working Override" || holiday.type === "Special Class";
      const isSpecial = holiday.type === "Special Class";
      await createNotification({
        title: isSpecial
          ? `Special Class / Working Day (${date})`
          : isWorking
          ? `Working Day Declared (${date})`
          : `College Leave Declared (${date})`,
        message: isWorking
          ? `${req.user.name} (${req.user.role}) converted ${date} into a ${isSpecial ? "Special Class Working Day" : "Working Day"}. Reason: ${reason}`
          : `${req.user.name} (${req.user.role}) declared ${holiday.type} on ${date}. Reason: ${reason}`,
        category: "update",
        targetRoles: ["student", "teacher", "coordinator", "admin", "sro", "finance", "media", "faculty"],
        targetYear: "all",
        sourceId: holiday._id,
        expiresAt: date,
        linkTab: "calendar",
        createdByName: req.user.name
      });
    }

    res.status(201).json({ success: true, data: holiday });
  } catch (error) {
    next(error);
  }
};

const deleteHoliday = async (req, res, next) => {
  try {
    const item = await Holiday.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: "Holiday record not found" });
    await removeNotificationsBySource(req.params.id);
    const now = new Date();
    const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    if (item.date >= today && item.type !== "Working Override" && item.type !== "Special Class") {
      await createNotification({
        title: `Working Day Restored (${item.date})`,
        message: `${req.user.name} (${req.user.role}) cancelled the leave on ${item.date}. Classes will run as a normal working day.`,
        category: "update",
        targetRoles: ["student", "teacher", "coordinator", "admin", "sro", "finance", "media", "faculty"],
        targetYear: "all",
        expiresAt: item.date,
        linkTab: "calendar",
        createdByName: req.user.name
      });
    }
    res.json({ success: true, message: "Leave/holiday removed" });
  } catch (error) {
    next(error);
  }
};

module.exports = { getHolidays, createHoliday, deleteHoliday };
