const Notification = require("../models/Notification");
const { sendPushToTargets } = require("./webPush");
const { broadcastSseNotification, broadcastSseNotificationRemoved } = require("./realtimeHub");

async function createNotification({
  title,
  message,
  category = "update",
  targetRoles = ["student"],
  targetYear = "all",
  targetSubject = "",
  targetTeacherId = "",
  targetStudentId = "",
  sourceId = "",
  expiresAt = "",
  linkTab = "overview",
  createdByName = "Hillsinai Campus"
}) {
  try {
    const doc = await Notification.create({
      title,
      message,
      category,
      targetRoles,
      targetYear,
      targetSubject,
      targetTeacherId,
      targetStudentId,
      sourceId: sourceId ? String(sourceId) : "",
      expiresAt: expiresAt ? String(expiresAt) : "",
      linkTab,
      createdByName
    });
    broadcastSseNotification(doc);
    sendPushToTargets({ title, message, category, sourceId, targetRoles, targetYear, targetSubject, targetTeacherId, targetStudentId, linkTab });
    return doc;
  } catch (err) {
    console.warn("Notification create skipped:", err.message);
    return null;
  }
}

async function removeNotificationsBySource(sourceId) {
  if (!sourceId) return;
  try {
    await Notification.deleteMany({ sourceId: String(sourceId) });
    broadcastSseNotificationRemoved(String(sourceId));
  } catch (err) {
    console.warn("Notification cleanup skipped:", err.message);
  }
}

module.exports = { createNotification, removeNotificationsBySource };
