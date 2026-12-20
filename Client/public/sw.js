/* WorkHive's service worker. It does one thing: show push notifications, even when no WorkHive
   tab is open, and open the right page when one is clicked. It caches nothing. */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: "WorkHive", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "WorkHive";
  const show = self.registration.showNotification(title, {
    body: data.body || "",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: data.id || data.tag || "workhive",
    data: { link: data.link || "/Dashboard" },
  });
  // an open WorkHive tab refreshes its bell straight away
  const tell = self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => list.forEach((c) => c.postMessage({ type: "workhive-notification" })));
  event.waitUntil(Promise.all([show, tell]));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.link) || "/Dashboard", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => new URL(c.url).origin === self.location.origin);
      if (open) return open.focus().then((c) => c && c.navigate(url));
      return self.clients.openWindow(url);
    }),
  );
});
