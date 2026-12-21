const Notification = require("../models/Notification");
const PushSubscription = require("../models/PushSubscription");
const { getVapidPublicKey, sendPushToUser } = require("../utils/webPush");
const { createNotification } = require("../utils/notify");
const { canTeacherAccessSubject, canTeacherAccessYear } = require("../utils/teacherScope");

function getLocalTodayDate() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function buildVisibilityQuery(user) {
  const role = user.role;
  const query = { targetRoles: role };

  if (role === "student") {
    const sid = user.studentId || user.campusId || "";
    const years = Array.isArray(user.years) && user.years.length ? user.years : ["1st Year"];
    query.$and = [
      { $or: [{ targetYear: "all" }, { targetYear: { $in: years } }] },
      { $or: [{ targetStudentId: "" }, { targetStudentId: sid }] }
    ];
  }
  return query;
}

let lastExpiredCleanupMs = 0;

function cleanupExpiredNotificationsAsync(today) {
  const now = Date.now();
  if (now - lastExpiredCleanupMs < 10 * 60 * 1000) return;
  lastExpiredCleanupMs = now;
  Notification.deleteMany({ expiresAt: { $ne: "", $lt: today } }).catch(() => {});
}

const getNotifications = async (req, res, next) => {
  try {
    const userId = String(req.user._id);
    const today = getLocalTodayDate();
    cleanupExpiredNotificationsAsync(today);

    const baseQuery = buildVisibilityQuery(req.user);
    const expiryFilter = { $or: [{ expiresAt: "" }, { expiresAt: { $gte: today } }] };
    const finalQuery = baseQuery.$and
      ? { ...baseQuery, $and: [...baseQuery.$and, expiryFilter] }
      : { ...baseQuery, ...expiryFilter };

    let list = await Notification.find(finalQuery)
      .sort({ createdAt: -1 })
      .limit(40)
      .lean();

    if (req.user.role === "teacher") {
      list = list.filter((n) => {
        if (n.targetTeacherId) return n.targetTeacherId === req.user.campusId;
        if (n.targetSubject && !canTeacherAccessSubject(req.user, n.targetSubject)) return false;
        if (n.targetYear && n.targetYear !== "all" && !canTeacherAccessYear(req.user, n.targetYear)) return false;
        return true;
      });
    }

    const data = list.map((n) => ({
      ...n,
      isRead: Array.isArray(n.readBy) && n.readBy.includes(userId)
    }));
    const unreadCount = data.filter((n) => !n.isRead).length;

    res.json({ success: true, unreadCount, data });
  } catch (error) {
    next(error);
  }
};

const markNotificationRead = async (req, res, next) => {
  try {
    const userId = String(req.user._id);
    const notif = await Notification.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { readBy: userId } },
      { new: true }
    );
    if (!notif) return res.status(404).json({ success: false, message: "Notification not found" });
    res.json({ success: true, data: notif });
  } catch (error) {
    next(error);
  }
};

const markAllNotificationsRead = async (req, res, next) => {
  try {
    const userId = String(req.user._id);
    const today = getLocalTodayDate();
    await Notification.deleteMany({ expiresAt: { $ne: "", $lt: today } });
    await Notification.updateMany(buildVisibilityQuery(req.user), {
      $addToSet: { readBy: userId }
    });
    res.json({ success: true, message: "All notifications marked read" });
  } catch (error) {
    next(error);
  }
};

const vapidPublicKey = (_req, res) => {
  res.json({ success: true, publicKey: getVapidPublicKey() });
};

const subscribePush = async (req, res, next) => {
  try {
    const { subscription } = req.body;
    if (!subscription || !subscription.endpoint) {
      return res.status(400).json({ success: false, message: "Valid push subscription is required" });
    }
    await PushSubscription.findOneAndUpdate(
      { endpoint: subscription.endpoint },
      {
        userId: req.user._id,
        role: req.user.role,
        campusId: req.user.campusId || "",
        studentId: req.user.studentId || req.user.campusId || "",
        years: Array.isArray(req.user.years) ? req.user.years : [],
        subjects: Array.isArray(req.user.subjects) ? req.user.subjects : [],
        endpoint: subscription.endpoint,
        subscription
      },
      { upsert: true, new: true }
    );
    res.status(201).json({ success: true, message: "Push notifications enabled" });
  } catch (error) {
    next(error);
  }
};

const unsubscribePush = async (req, res, next) => {
  try {
    const { endpoint } = req.body;
    if (endpoint) {
      await PushSubscription.deleteOne({ endpoint });
    }
    res.json({ success: true, message: "Unsubscribed from push notifications" });
  } catch (error) {
    next(error);
  }
};

const sendTeacherAlert = async (req, res, next) => {
  try {
    const items = Array.isArray(req.body.alerts) && req.body.alerts.length ? req.body.alerts : [req.body];
    const today = getLocalTodayDate();
    let sentCount = 0;

    for (const item of items) {
      const { teacherId, subject = "", year = "all", alertType = "daily-log", date = "", slotTime = "", month = "", message } = item || {};
      if (!teacherId) continue;

      const isPerformance = alertType === "performance";
      const isAttendance = alertType === "attendance";
      const title = isAttendance
        ? `Reminder: Mark Attendance${subject ? ` (${subject})` : ""}`
        : isPerformance
        ? `Monthly Performance Due${subject ? ` (${subject})` : ""}`
        : `Reminder: Submit Daily Teaching Log${subject ? ` (${subject})` : ""}`;
      const body =
        message ||
        (isAttendance
          ? `${req.user.name} (${req.user.role}) requested you to mark attendance for ${year && year !== "all" ? `${year} · ` : ""}${subject || "your class"}${slotTime ? ` (${slotTime})` : ""}${date ? ` on ${date}` : ""}.`
          : isPerformance
          ? `${req.user.name} (${req.user.role}) reminded you to submit ${year && year !== "all" ? `${year} ` : ""}student performance${subject ? ` for ${subject}` : ""}${month ? ` (${month})` : ""} before the end of the month.`
          : `${req.user.name} (${req.user.role}) requested you to submit your Daily Teaching Log${subject ? ` for ${subject}` : ""}${year && year !== "all" ? ` (${year})` : ""}.`);

      await createNotification({
        title,
        message: body,
        category: "update",
        targetRoles: ["teacher"],
        targetTeacherId: teacherId,
        targetYear: year || "all",
        targetSubject: subject || "",
        expiresAt: date || today,
        linkTab: isAttendance ? "attendance" : isPerformance ? "performance" : "teaching-log",
        createdByName: req.user.name
      });
      sentCount += 1;
    }

    if (!sentCount) {
      return res.status(400).json({ success: false, message: "At least one valid teacherId is required" });
    }
    res.status(201).json({ success: true, sentCount, message: `Alert notification sent to ${sentCount} teacher(s)` });
  } catch (error) {
    next(error);
  }
};

const sendAnnouncement = async (req, res, next) => {
  try {
    const { title, message, audience = "students", year = "all", subject = "", linkTab = "overview" } = req.body || {};
    const cleanTitle = String(title || "").trim();
    const cleanMessage = String(message || "").trim();
    if (!cleanTitle || !cleanMessage) {
      return res.status(400).json({ success: false, message: "Title and message are required" });
    }

    let targetRoles = ["student"];
    let targetYear = year || "all";
    let targetSubject = String(subject || "").trim();

    if (req.user.role === "teacher") {
      targetRoles = ["student"];
      if (targetYear !== "all" && !canTeacherAccessYear(req.user, targetYear)) {
        return res.status(403).json({ success: false, message: "You can only notify your assigned years." });
      }
      if (targetSubject && !canTeacherAccessSubject(req.user, targetSubject)) {
        return res.status(403).json({ success: false, message: "You can only notify your assigned subjects." });
      }
      if (targetYear === "all" && Array.isArray(req.user.years) && req.user.years.length === 1) {
        targetYear = req.user.years[0];
      }
    } else {
      if (audience === "all") targetRoles = ["student", "teacher"];
      else if (audience === "teachers") targetRoles = ["teacher"];
      else if (audience === "students") targetRoles = ["student"];
    }

    const doc = await createNotification({
      title: cleanTitle,
      message: cleanMessage,
      category: "announcement",
      targetRoles,
      targetYear,
      targetSubject,
      linkTab: linkTab || "overview",
      createdByName: req.user.name
    });

    res.status(201).json({ success: true, data: doc, message: "Announcement & push notification sent" });
  } catch (error) {
    next(error);
  }
};

const sendTestPush = async (req, res, next) => {
  try {
    const result = await sendPushToUser({
      userId: req.user._id,
      title: "Hillsinai LMS Push Active",
      message: `Hello ${req.user.name}, real-time push notifications are working on this device!`,
      linkTab: "overview"
    });
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  vapidPublicKey,
  subscribePush,
  unsubscribePush,
  sendTeacherAlert,
  sendAnnouncement,
  sendTestPush
};
