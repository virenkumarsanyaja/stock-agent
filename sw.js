// Keeps the launch screen and icon on the phone so the app opens instantly; the stock app itself always loads live.
const CACHE = "stock-agent-v4";
const FILES = ["./", "index.html", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "manifest.webmanifest"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) { return; }
  // network first so updates show up, cache as the offline fallback
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request)));
});

// iPhone notifications sent by the GitHub alert jobs (stockagent/webpush.py): show them, and open the app on tap.
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = {body: e.data ? e.data.text() : ""}; }
  const jobs = [self.registration.showNotification(d.title || "Stock Agent", {
    body: d.body || "", icon: "icon-192.png", badge: "icon-192.png", data: {url: d.url || "./"}, tag: d.tag || undefined
  })];
  if (typeof d.badge === "number" && self.navigator && self.navigator.setAppBadge) {
    jobs.push(d.badge > 0 ? self.navigator.setAppBadge(d.badge) : self.navigator.clearAppBadge());
  }
  e.waitUntil(Promise.all(jobs).catch(() => {}));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({type: "window", includeUncontrolled: true}).then(ws => {
    for (const w of ws) { if ("focus" in w) { return w.focus(); } }
    return clients.openWindow((e.notification.data && e.notification.data.url) || "./");
  }));
});
