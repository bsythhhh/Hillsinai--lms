const { canTeacherAccessSubject, canTeacherAccessYear } = require("./teacherScope");

// Active SSE connections keyed by connectionId -> { user, deviceId, res, heartbeat }
const sseClients = new Map();
let nextConnId = 1;

function addSseClient({ user, deviceId = "", res }) {
  const id = nextConnId++;
  const heartbeat = setInterval(() => {
    try {
      res.write(`: ping ${Date.now()}\n\n`);
    } catch {
      removeSseClient(id);
    }
  }, 25000);

  sseClients.set(id, { user, deviceId, res, heartbeat });
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, deviceId, connectedAt: Date.now() })}\n\n`);
  return id;
}

function removeSseClient(id) {
  const entry = sseClients.get(id);
  if (!entry) return;
  clearInterval(entry.heartbeat);
  sseClients.delete(id);
}

function matchesNotificationTarget(user, notif) {
  const roles = Array.isArray(notif.targetRoles) ? notif.targetRoles : [];
  if (!roles.includes(user.role)) return false;

  if (user.role === "teacher") {
    if (notif.targetTeacherId) return notif.targetTeacherId === user.campusId;
    if (notif.targetSubject && !canTeacherAccessSubject(user, notif.targetSubject)) return false;
    if (notif.targetYear && notif.targetYear !== "all" && !canTeacherAccessYear(user, notif.targetYear)) return false;
    return true;
  }

  if (user.role === "student") {
    const sid = user.studentId || user.campusId || "";
    if (notif.targetStudentId && notif.targetStudentId !== sid) return false;
    if (notif.targetYear && notif.targetYear !== "all") {
      const years = Array.isArray(user.years) && user.years.length ? user.years : ["1st Year"];
      if (!years.includes(notif.targetYear)) return false;
    }
  }
  return true;
}

function broadcastSseNotification(notifDoc) {
  if (!notifDoc) return 0;
  const payload = typeof notifDoc.toObject === "function" ? notifDoc.toObject() : notifDoc;
  let sent = 0;
  for (const [id, client] of sseClients.entries()) {
    if (!matchesNotificationTarget(client.user, payload)) continue;
    try {
      client.res.write(`event: notification\ndata: ${JSON.stringify({ ...payload, isRead: false })}\n\n`);
      sent += 1;
    } catch {
      removeSseClient(id);
    }
  }
  return sent;
}

function broadcastSseNotificationRemoved(sourceId) {
  if (!sourceId) return 0;
  const payload = JSON.stringify({ sourceId: String(sourceId) });
  let sent = 0;
  for (const [id, client] of sseClients.entries()) {
    try {
      client.res.write(`event: notification_removed\ndata: ${payload}\n\n`);
      sent += 1;
    } catch {
      removeSseClient(id);
    }
  }
  return sent;
}

function getSseClientCount() {
  return sseClients.size;
}

module.exports = {
  addSseClient,
  removeSseClient,
  broadcastSseNotification,
  broadcastSseNotificationRemoved,
  getSseClientCount
};
