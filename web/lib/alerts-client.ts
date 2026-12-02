"use client";

// 내 가격 알림 목록 (상품 페이지 🔔 버튼과 알림 관리 화면이 같이 쓴다). 서버: functions/api/alerts.ts
import { useSyncExternalStore } from "react";
import { api } from "./community";

export type MyAlert = { productId: string; name: string | null; low: boolean; target: number | null; createdAt: string; lastSentAt: string | null; lastSentPrice: number | null };
type State = { loaded: boolean; alerts: MyAlert[]; devices: number };

let state: State = { loaded: false, alerts: [], devices: 0 };
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const EMPTY: State = { loaded: false, alerts: [], devices: 0 };

export function reloadAlerts(): Promise<void> {
  loading = api<{ alerts: MyAlert[]; devices: number }>("/api/alerts")
    .then((r) => {
      state = { loaded: true, alerts: r.alerts, devices: r.devices };
    })
    .catch(() => {
      state = { ...state, loaded: true };
    })
    .finally(emit);
  return loading;
}

/** 로그인했을 때만 불러온다 (enabled) */
export function useMyAlerts(enabled: boolean): State {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => EMPTY,
  );
  if (enabled && !state.loaded && !loading && typeof window !== "undefined") reloadAlerts();
  return s;
}

export async function saveAlert(productId: string, low: boolean, target: number | null, name?: string) {
  await api("/api/alerts", { method: "POST", body: { productId, low, target, name } });
  await reloadAlerts();
}

export async function saveAlertsBulk(productIds: string[]): Promise<{ added: number; already: number; full: number }> {
  const r = await api<{ added: number; already: number; full: number }>("/api/alerts", { method: "POST", body: { productIds, low: true } });
  await reloadAlerts();
  return r;
}

export async function removeAlert(productId: string | "all") {
  await api(productId === "all" ? "/api/alerts?all=1" : `/api/alerts?productId=${encodeURIComponent(productId)}`, { method: "DELETE" });
  await reloadAlerts();
}

/** 알림 수신 동의 처리 결과 안내 (정보통신망법: 수신 동의 처리 결과를 알려야 한다) */
export function consentNotice(): string {
  const d = new Date();
  return `멍냥밥 가격 알림 수신 동의가 ${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일에 처리됐어요. 알림 관리에서 언제든 끌 수 있어요.`;
}
