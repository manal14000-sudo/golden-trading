self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

async function setPushBadge(badgeCount) {
  try {
    const count = Number(badgeCount);

    if (
      self.navigator &&
      "setAppBadge" in self.navigator
    ) {
      if (
        Number.isFinite(count) &&
        count > 0
      ) {
        await self.navigator.setAppBadge(
          count
        );
      } else if (
        "clearAppBadge" in self.navigator
      ) {
        await self.navigator.clearAppBadge();
      }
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
      badgeCount: 1,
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

  // تنبيه سداد: يبقى ظاهرًا حتى يُضغط، باهتزاز طويل مميز
  if (data.urgent) {
    options.requireInteraction = true;
    options.renotify = true;
    options.tag = "gt-payment-" + Date.now();
    options.vibrate = [500, 150, 500, 150, 900];
  }

  const badgeCount =
    Number.isFinite(
      Number(data.badgeCount)
    )
      ? Number(data.badgeCount)
      : 1;

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(
        title,
        options
      ),

      setPushBadge(badgeCount),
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
