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

const recentPushCache = new Map();
const DEDUP_WINDOW_MS = 15000;

function isDuplicatePush(key) {
  const now = Date.now();
  for (const [k, ts] of recentPushCache.entries()) {
    if (now - ts > DEDUP_WINDOW_MS) recentPushCache.delete(k);
  }
  const prev = recentPushCache.get(key);
  if (prev && now - prev < DEDUP_WINDOW_MS) return true;
  recentPushCache.set(key, now);
  return false;
}

const PUSH_OPTIONS = {
  TTL: 86400,
  urgency: "high"
};

async function sendWithRetry(subscription, payload) {
  try {
    return await webpush.sendNotification(subscription, payload, PUSH_OPTIONS);
  } catch (err) {
    const code = err?.statusCode;
    if (code === 404 || code === 410 || (code >= 400 && code < 500 && code !== 429)) {
      throw err;
    }
    // Retry once on transient 429/5xx/network errors
    await new Promise((r) => setTimeout(r, 250));
    return await webpush.sendNotification(subscription, payload, PUSH_OPTIONS);
  }
}

async function deliverToSubscriptions(subs, payloadObj) {
  const payload = JSON.stringify({
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    vibrate: [200, 100, 200],
    timestamp: Date.now(),
    ...payloadObj
  });
  let delivered = 0;
  let failed = 0;
  let removed = 0;

  await Promise.all(
    subs.map(async (subDoc) => {
      try {
        await sendWithRetry(subDoc.subscription, payload);
        delivered += 1;
        await PushSubscription.updateOne(
          { _id: subDoc._id },
          {
            $inc: { deliverySuccessCount: 1 },
            $set: { lastAttemptAt: new Date(), lastError: "" }
          }
        ).catch(() => {});
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) {
          removed += 1;
          await PushSubscription.deleteOne({ _id: subDoc._id }).catch(() => {});
        } else {
          failed += 1;
          const errMsg = String(err.statusCode || err.message || "Push delivery error").slice(0, 240);
          console.warn("Web push send error:", errMsg);
          await PushSubscription.updateOne(
            { _id: subDoc._id },
            {
              $inc: { deliveryErrorCount: 1 },
              $set: { lastAttemptAt: new Date(), lastError: errMsg }
            }
          ).catch(() => {});
        }
      }
    })
  );

  return { delivered, failed, removed, totalSubscriptions: subs.length };
}

async function sendPushToTargets({
  title,
  message,
  category = "update",
  sourceId = "",
  targetRoles = ["student"],
  targetYear = "all",
  targetSubject = "",
  targetTeacherId = "",
  targetStudentId = "",
  linkTab = "overview"
}) {
  try {
    const dedupKey = `${title}|${message}|${targetRoles.join(",")}|${targetYear}|${targetSubject}|${targetTeacherId}|${targetStudentId}`;
    if (isDuplicatePush(dedupKey)) return { delivered: 0, failed: 0, removed: 0, deduplicated: true };

    const query = { role: { $in: targetRoles }, isActive: { $ne: false } };
    const subs = await PushSubscription.find(query).lean();
    if (!subs.length) return { delivered: 0, failed: 0, removed: 0, totalSubscriptions: 0 };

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

    if (!matching.length) return { delivered: 0, failed: 0, removed: 0, totalSubscriptions: 0 };

    const tag = `hs-${category || "update"}-${sourceId || linkTab || "general"}`;
    return await deliverToSubscriptions(matching, {
      title,
      body: message,
      tag,
      requireInteraction: category === "announcement" || category === "holiday",
      url: `/portal?tab=${encodeURIComponent(linkTab || "overview")}`,
      linkTab: linkTab || "overview"
    });
  } catch (err) {
    console.warn("Web push delivery skipped:", err.message);
    return { delivered: 0, failed: 0, removed: 0, error: err.message };
  }
}

async function sendPushToUser({ userId, title, message, linkTab = "overview" }) {
  const subs = await PushSubscription.find({ userId, isActive: { $ne: false } }).lean();
  if (!subs.length) {
    return { delivered: 0, failed: 0, removed: 0, totalSubscriptions: 0 };
  }
  return deliverToSubscriptions(subs, {
    title,
    body: message,
    tag: `hs-test-${userId}`,
    url: `/portal?tab=${encodeURIComponent(linkTab || "overview")}`,
    linkTab: linkTab || "overview"
  });
}

module.exports = { getVapidPublicKey, sendPushToTargets, sendPushToUser };
