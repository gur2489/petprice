"use client";

// 웹 푸시(가격 알림) 브라우저 쪽: 지원 여부, 알림 허용 받기, 구독을 서버에 저장, 이 기기 알림 끄기
// 서비스 워커: public/sw.js · 서버: functions/api/push.ts · 발송: tools/send_alerts.py

/** VAPID 공개 키 (비공개 키는 GitHub Secrets VAPID_PRIVATE_KEY) */
export const VAPID_PUBLIC_KEY = "BE0JzljZxCdrw1iemERWl72-9Bz4Wwh1oYeq9xghxHOib1scs8YBG1LKbH4l2Kz_0rCPrJYpCVdkc11fH5_wKEE";

export type PushSupport = "ok" | "ios-install" | "unsupported" | "denied";

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || !!(navigator as Navigator & { standalone?: boolean }).standalone;
/** 카카오톡·네이버 등 앱 안의 브라우저는 알림을 받을 수 없다 */
const inApp = () => /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//.test(navigator.userAgent);

/** 이 브라우저에서 알림을 받을 수 있는지 */
export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  // 아이폰·아이패드는 홈 화면에 추가한 앱으로 열었을 때만 웹 푸시를 받을 수 있다 (iOS 16.4 이상)
  if (isIOS() && !isStandalone()) return inApp() ? "unsupported" : "ios-install";
  if (inApp() || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return "ok";
}

function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const reg = (await navigator.serviceWorker.getRegistration("/")) ?? (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
  await navigator.serviceWorker.ready;
  return reg;
}

/** 지금 이 기기의 구독 (없으면 null) */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() !== "ok") return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

/**
 * 알림 허용을 받고 이 기기를 구독해 서버에 저장한다 (로그인 필요).
 * 버튼을 누른 직후에 불러야 한다 (브라우저가 사용자 동작 없이 허용 창을 띄우지 않는다).
 */
export async function enablePush(): Promise<{ ok: true } | { ok: false; reason: string }> {
  const s = pushSupport();
  if (s === "ios-install") return { ok: false, reason: "아이폰은 홈 화면에 추가한 뒤 그 앱에서 알림을 켤 수 있어요" };
  if (s === "unsupported") return { ok: false, reason: "이 브라우저에서는 알림을 받을 수 없어요. 크롬이나 사파리(홈 화면 앱)에서 열어 주세요" };
  if (s === "denied") return { ok: false, reason: "브라우저 설정에서 이 사이트 알림이 막혀 있어요. 설정에서 허용해 주세요" };
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return { ok: false, reason: "알림을 허용해야 가격 알림을 받을 수 있어요" };
  const reg = await registration();
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }));
  const r = await fetch("/api/push", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(sub.toJSON()),
  });
  if (!r.ok) {
    const d = (await r.json().catch(() => ({}))) as { error?: string };
    return { ok: false, reason: d.error ?? "알림 등록에 실패했어요. 잠시 후 다시 시도해 주세요" };
  }
  return { ok: true };
}

/** 이 기기 알림 끄기 (로그인 없이도 된다) */
export async function disablePush(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  await fetch("/api/push", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}
