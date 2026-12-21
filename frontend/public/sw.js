const CACHE_NAME = "hillsinai-static-v2";
const PRECACHE_URLS = [
  "/offline.html",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
  "/images/logo.png"
];

const SAFE_STATIC_PREFIXES = ["/icons/", "/images/", "/sounds/", "/gimg/", "/assets/"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => {})
      .finally(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .finally(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Never cache cross-origin requests (Render API, Cloudinary, CDNs) or API/upload routes
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/uploads/")) return;
  if (url.pathname === "/sw.js") return;

  // Navigation requests: network-first, fall back to offline.html when offline
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match("/offline.html")) || Response.error();
      })
    );
    return;
  }

  // Only cache safe static assets (never private user/dashboard/quiz data)
  const isSafeStatic =
    SAFE_STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix)) ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/offline.html";

  if (!isSafeStatic) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.status === 200 && response.type === "basic") {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
        }
        return response;
      });
    })
  );
});

self.addEventListener("push", (event) => {
  let data = {
    title: "Hillsinai Smart Campus",
    body: "You have a new campus notification.",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    url: "/portal",
    linkTab: "overview"
  };

  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch {
      data.body = event.data.text();
    }
  }

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(data.title, {
        body: data.body,
        icon: data.icon || "/icons/icon-192.png",
        badge: data.badge || "/icons/icon-192.png",
        tag: data.tag || `hs-${data.linkTab || "general"}`,
        renotify: Boolean(data.renotify),
        requireInteraction: Boolean(data.requireInteraction),
        vibrate: data.vibrate || [200, 100, 200],
        timestamp: data.timestamp || Date.now(),
        data: { url: data.url || "/portal", linkTab: data.linkTab || "overview" }
      }),
      clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
        windowClients.forEach((client) => {
          try {
            client.postMessage({ type: "PUSH_RECEIVED", data });
          } catch {
            // ignore
          }
        });
      })
    ])
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const payload = event.notification.data || {};
  const targetUrl = payload.url || "/portal";
  const linkTab = payload.linkTab || "overview";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ("focus" in client) {
          try {
            const clientPath = new URL(client.url).pathname;
            if (clientPath.startsWith("/portal")) {
              client.postMessage({ type: "NAVIGATE_TAB", tab: linkTab, url: targetUrl });
              return client.focus();
            }
            if ("navigate" in client) {
              return client.navigate(targetUrl).then((c) => (c ? c.focus() : client.focus()));
            }
          } catch {
            // fallback below
          }
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
