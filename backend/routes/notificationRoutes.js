const express = require("express");
const {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  vapidPublicKey,
  subscribePush,
  unsubscribePush,
  getMyDevices,
  removeMyDevice,
  streamNotifications,
  sendTeacherAlert,
  sendAnnouncement,
  sendTestPush
} = require("../controllers/notificationController");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/notifications", protect, getNotifications);
router.get("/notifications/stream", streamNotifications);
router.get("/notifications/devices", protect, getMyDevices);
router.delete("/notifications/devices/:id", protect, removeMyDevice);
router.post("/notifications/announce", protect, authorize("admin", "coordinator", "teacher"), sendAnnouncement);
router.post("/notifications/test-push", protect, sendTestPush);
router.post("/notifications/alert-teacher", protect, authorize("coordinator", "admin"), sendTeacherAlert);
router.get("/notifications/vapid-public-key", protect, vapidPublicKey);
router.post("/notifications/subscribe", protect, subscribePush);
router.post("/notifications/unsubscribe", protect, unsubscribePush);
router.patch("/notifications/read-all", protect, markAllNotificationsRead);
router.patch("/notifications/:id/read", protect, markNotificationRead);

module.exports = router;
