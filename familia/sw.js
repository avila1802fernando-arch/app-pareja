/* Service worker del Recreo: con él, el teléfono ofrece instalar la app, y muestra las notificaciones («¡Te toca!»).
   No guarda copias de nada: la app siempre se baja al día. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let d = { title: "Recreo", body: "Te esperan para jugar" };
  try { d = Object.assign(d, event.data.json()); } catch (e) {}
  event.waitUntil(self.registration.showNotification(d.title, {
    body: d.body, icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", tag: d.tag || "recreo", renotify: true,
    vibrate: d.vibrate || [200, 90, 200], data: { url: d.url || "/" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((l) => {
    for (const c of l) if ("focus" in c) { c.postMessage({ url }); return c.focus(); } // ya está abierta: abre el juego ahí mismo
    return self.clients.openWindow(url);
  }));
});
