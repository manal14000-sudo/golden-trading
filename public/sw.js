self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

async function setPushBadge() {
  try {
    if (
      self.registration &&
      "setAppBadge" in self.registration
    ) {
      await self.registration.setAppBadge(1);
    }
  } catch (error) {
    console.error(
      "SERVICE WORKER BADGE ERROR:",
      error
    );
  }
}

self.addEventListener("push", (event) => {
  let data = {};

  try {
    data = event.data
      ? event.data.json()
      : {};
  } catch {
    data = {
      title: "التداول الذهبي",
      body: event.data
        ? event.data.text()
        : "لديك تنبيه جديد",
    };
  }

  const title =
    data.title || "التداول الذهبي";

  const options = {
    body:
      data.body ||
      data.message ||
      "لديك تنبيه جديد",

    icon:
      data.icon || "/icon-192.png",

    badge:
      data.badge || "/icon-192.png",

    data: {
      url:
        data.url || "/dashboard",
    },
  };

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(
        title,
        options
      ),

      setPushBadge(),
    ])
  );
});

self.addEventListener(
  "notificationclick",
  (event) => {
    event.notification.close();

    const targetUrl =
      event.notification.data?.url ||
      "/dashboard";

    event.waitUntil(
      self.clients
        .matchAll({
          type: "window",
          includeUncontrolled: true,
        })
        .then((clients) => {
          for (const client of clients) {
            if ("focus" in client) {
              client.navigate(targetUrl);
              return client.focus();
            }
          }

          if (self.clients.openWindow) {
            return self.clients.openWindow(
              targetUrl
            );
          }
        })
    );
  }
);
