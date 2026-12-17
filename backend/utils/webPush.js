const fs = require("fs");
const path = require("path");
const webpush = require("web-push");
const PushSubscription = require("../models/PushSubscription");
const { canTeacherAccessSubject, canTeacherAccessYear } = require("./teacherScope");

const VAPID_FILE = path.join(__dirname, "..", ".vapid.json");

function loadOrCreateVapidKeys() {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return {
      publicKey: process.env.VAPID_PUBLIC_KEY,
      privateKey: process.env.VAPID_PRIVATE_KEY
    };
  }
  if (fs.existsSync(VAPID_FILE)) {
    try {
      const saved = JSON.parse(fs.readFileSync(VAPID_FILE, "utf8"));
      if (saved.publicKey && saved.privateKey) return saved;
    } catch {
      // regenerate below
    }
  }
  const keys = webpush.generateVAPIDKeys();
  try {
    fs.writeFileSync(VAPID_FILE, JSON.stringify(keys, null, 2));
  } catch {
    // ignore write error
  }
  return keys;
}

const vapidKeys = loadOrCreateVapidKeys();
webpush.setVapidDetails(
  process.env.VAPID_SUBJECT || "mailto:admin@hillsinai.com",
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

function getVapidPublicKey() {
  return vapidKeys.publicKey;
}

async function sendPushToTargets({
  title,
  message,
  targetRoles = ["student"],
  targetYear = "all",
  targetSubject = "",
  targetTeacherId = "",
  targetStudentId = "",
  linkTab = "overview"
}) {
  try {
    const query = { role: { $in: targetRoles } };
    const subs = await PushSubscription.find(query);
    if (!subs.length) return;

    const matching = subs.filter((s) => {
      if (s.role === "teacher") {
        if (targetTeacherId) return s.campusId === targetTeacherId;
        if (targetSubject && !canTeacherAccessSubject(s, targetSubject)) return false;
        if (targetYear && targetYear !== "all" && !canTeacherAccessYear(s, targetYear)) return false;
        return true;
      }
      if (s.role !== "student") return true;
      if (targetStudentId && s.studentId !== targetStudentId) return false;
      if (targetYear && targetYear !== "all") {
        const yrs = Array.isArray(s.years) ? s.years : [];
        if (yrs.length && !yrs.includes(targetYear)) return false;
      }
      return true;
    });

    const payload = JSON.stringify({
      title,
      body: message,
      icon: "/images/logo.png",
      badge: "/images/logo.png",
      url: `/portal?tab=${encodeURIComponent(linkTab || "overview")}`
    });

    await Promise.all(
      matching.map(async (subDoc) => {
        try {
          await webpush.sendNotification(subDoc.subscription, payload);
        } catch (err) {
          if (err.statusCode === 404 || err.statusCode === 410) {
            await PushSubscription.deleteOne({ _id: subDoc._id }).catch(() => {});
          }
        }
      })
    );
  } catch (err) {
    console.warn("Web push delivery skipped:", err.message);
  }
}

module.exports = { getVapidPublicKey, sendPushToTargets };
