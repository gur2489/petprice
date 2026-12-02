// 멍냥밥 서비스 워커: 가격 알림(웹 푸시) 표시만 한다. 페이지 저장(오프라인 캐시)은 하지 않는다.
// 알림 내용은 tools/send_alerts.py 가 보낸다: { title, body, url, tag, image? }
// 알림을 누르면 우리 사이트 상품 페이지로 간다 (쿠팡 링크는 넣지 않는다).

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { body: e.data ? e.data.text() : "" };
  }
  const title = d.title || "멍냥밥 가격 알림";
  e.waitUntil(
    self.registration.showNotification(title, {
      body: d.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      image: d.image || undefined,
      tag: d.tag || undefined,
      renotify: !!d.tag,
      data: { url: d.url || "/" },
      // 알림에서 바로 끌 수 있게 (안드로이드·PC 크롬. 아이폰은 버튼을 보여 주지 않는다)
      actions: [
        { action: "open", title: "보기" },
        { action: "off", title: "이 기기 알림 끄기" },
      ],
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  if (e.action === "off") {
    e.waitUntil(
      self.registration.pushManager.getSubscription().then(async (sub) => {
        if (!sub) return;
        await fetch("/api/push", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
        await sub.unsubscribe().catch(() => {});
      }),
    );
    return;
  }
  const url = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url === url && "focus" in c) return c.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
