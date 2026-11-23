"use client";

// 후기·커뮤니티 화면 공통: 서버 호출, 로그인 상태, 시간 표시
import { useEffect, useSyncExternalStore } from "react";

/** 서버(카카오 로그인·DB)가 준비되면 배포 환경변수로 켠다 */
export const COMMUNITY_ON = process.env.NEXT_PUBLIC_COMMUNITY === "1";

export const BOARD_LABEL = { talk: "사료 고민", qna: "질문", show: "자랑" } as const;
export type Board = keyof typeof BOARD_LABEL;
export const REPORT_REASONS = ["욕설·비하", "광고·도배", "거짓 정보", "개인정보 노출", "기타"];

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const r = await fetch(path, {
    method: init.method ?? "GET",
    credentials: "same-origin",
    headers: init.body !== undefined ? { "content-type": "application/json" } : undefined,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const data = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new ApiError(data.error ?? "잠시 후 다시 시도해 주세요", r.status);
  return data;
}

// ---------- 로그인 상태 (한 번만 불러와 여러 화면이 같이 쓴다) ----------

export type Me = { id: number; nickname: string; role: string };
type MeState = { loaded: boolean; me: Me | null };
let state: MeState = { loaded: false, me: null };
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function refreshMe() {
  loading = api<{ user: Me | null }>("/api/me")
    .then((r) => {
      state = { loaded: true, me: r.user };
    })
    .catch(() => {
      state = { loaded: true, me: null };
    })
    .finally(emit);
  return loading;
}

export function setMe(me: Me | null) {
  state = { loaded: true, me };
  emit();
}

const SERVER: MeState = { loaded: false, me: null };
export function useMe(): MeState {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => SERVER,
  );
  useEffect(() => {
    if (COMMUNITY_ON && !state.loaded && !loading) refreshMe();
  }, []);
  return s;
}

/** 카카오 로그인 후 지금 화면으로 돌아오는 주소 */
export function loginHref(next?: string) {
  const back = next ?? (typeof location !== "undefined" ? location.pathname + location.search : "/");
  return `/api/auth/kakao/login?next=${encodeURIComponent(back)}`;
}

/** D1 시간("2026-11-23 10:00:00", UTC)을 "3분 전", "어제", "11월 2일"로 */
export function timeAgo(utc: string): string {
  const t = Date.parse(utc.replace(" ", "T") + "Z");
  const s = (Date.now() - t) / 1000;
  if (s < 60) return "방금";
  if (s < 3600) return `${Math.floor(s / 60)}분 전`;
  if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  if (s < 172800) return "어제";
  const d = new Date(t);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return `${sameYear ? "" : `${d.getFullYear()}년 `}${d.getMonth() + 1}월 ${d.getDate()}일`;
}

export function petLabel(species: string | null, months: number | null, size: string | null): string[] {
  const out: string[] = [];
  if (species) out.push(species === "dog" ? "강아지" : "고양이");
  if (months !== null && months !== undefined) out.push(months < 12 ? `${months}개월` : `${Math.floor(months / 12)}살`);
  if (size && species === "dog") out.push({ small: "소형견", medium: "중형견", large: "대형견" }[size] ?? "");
  return out.filter(Boolean);
}
