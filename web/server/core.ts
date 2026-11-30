// 서버(Cloudflare Pages Functions) 공통: 응답, 로그인 세션, 글 검사, 도배 방지
// functions/ 아래 API 파일들이 가져다 쓴다.

type D1Stmt = {
  bind(...values: unknown[]): D1Stmt;
  run(): Promise<{ meta: { last_row_id: number; changes: number } }>;
  all<T>(): Promise<{ results: T[] }>;
  first<T>(): Promise<T | null>;
};
export type D1 = { prepare(sql: string): D1Stmt; batch(stmts: D1Stmt[]): Promise<unknown[]> };

export type Env = {
  DB: D1;
  /** 카카오 REST API 키 (카카오 개발자 앱) */
  KAKAO_REST_KEY?: string;
  /** 카카오 Client Secret (켜 둔 경우만) */
  KAKAO_CLIENT_SECRET?: string;
  /** 로그인 쿠키 서명 키 */
  SESSION_SECRET?: string;
  /** 관리자 [지금 반영]: GitHub apply-admin 작업을 시작하는 토큰 (petprice 저장소, Actions 읽기·쓰기만) */
  GITHUB_TOKEN?: string;
  /** 매시간 수집 시작 신호(Cloudflare Worker mnbap-cron)와 작업 상태 조회용 비밀 값 (32자 이상) */
  CRON_SECRET?: string;
  /** 로컬 개발에서만: 카카오 없이 로그인 (.dev.vars 에 DEV_LOGIN=1) */
  DEV_LOGIN?: string;
};

export type User = { id: number; kakao_id: string; nickname: string; role: string; banned: number };
export type Ctx = {
  request: Request;
  env: Env;
  params: Record<string, string | string[]>;
  data: { user?: User | null };
  next: () => Promise<Response>;
};

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
export const fail = (error: string, status = 400) => json({ error }, status);

export async function readBody<T>(req: Request): Promise<T | null> {
  if (Number(req.headers.get("content-length") ?? 0) > 20_000) return null;
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

export const param = (ctx: Ctx, name: string) => {
  const v = ctx.params[name];
  return Array.isArray(v) ? v[0] : v;
};

// ---------- 세션 (서명한 쿠키, 30일) ----------

const SESSION_COOKIE = "pp_s";
const SESSION_DAYS = 30;
const enc = new TextEncoder();

const b64url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

async function sign(secret: string, msg: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}

export function getCookie(req: Request, name: string): string | null {
  const m = (req.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

export function setCookie(name: string, value: string, maxAgeSec: number) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSec}`;
}

export async function sessionCookie(env: Env, userId: number) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400;
  const body = `${userId}.${exp}`;
  return setCookie(SESSION_COOKIE, `${body}.${await sign(env.SESSION_SECRET!, body)}`, SESSION_DAYS * 86400);
}
export const clearSessionCookie = () => setCookie(SESSION_COOKIE, "", 0);

export async function loadUser(env: Env, req: Request): Promise<User | null> {
  const raw = getCookie(req, SESSION_COOKIE);
  if (!raw || !env.SESSION_SECRET) return null;
  const [id, exp, sig] = raw.split(".");
  if (!id || !exp || !sig || Number(exp) < Date.now() / 1000) return null;
  if ((await sign(env.SESSION_SECRET, `${id}.${exp}`)) !== sig) return null;
  return env.DB.prepare("SELECT id, kakao_id, nickname, role, banned FROM users WHERE id = ?").bind(Number(id)).first<User>();
}

/** 로그인이 필요한 요청: 사용자 또는 에러 응답 */
export function needUser(ctx: Ctx): User | Response {
  const u = ctx.data.user;
  if (!u) return fail("로그인이 필요해요", 401);
  if (u.banned) return fail("이용이 제한된 계정이에요", 403);
  return u;
}
export const isAdmin = (u: User | null | undefined) => u?.role === "admin";

// ---------- 공개 닉네임 ----------

const ADJ = ["포근한", "씩씩한", "느긋한", "다정한", "용감한", "졸린", "배고픈", "신난", "깔끔한", "수줍은", "활발한", "점잖은"];
const PET = ["말티즈", "푸들", "비숑", "시바", "포메", "치와와", "웰시", "코숏", "치즈냥", "턱시도", "삼색이", "러블"];
export function randomNickname() {
  const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  return `${pick(ADJ)} ${pick(PET)} ${100 + Math.floor(Math.random() * 900)}`;
}

// ---------- 글 검사 ----------

const BAD_WORDS = ["시발", "씨발", "씨팔", "ㅅㅂ", "병신", "ㅂㅅ", "개새끼", "개새", "좆", "존나", "미친놈", "미친년", "꺼져", "닥쳐", "느금", "니애미", "애미", "애비", "섹스", "야동"];
const SPAM = [/https?:\/\//i, /www\./i, /\b[a-z0-9-]+\.(com|net|kr|co|me|io|ly|gl|shop|xyz)\b/i, /01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/, /open\.kakao|오픈\s*채팅|오픈톡|카톡\s*아이디|텔레그램|텔레/i];

/** 문제가 있으면 안내 문구, 없으면 null */
export function checkText(text: string, label: string, min: number, max: number): string | null {
  const t = text.trim();
  if (t.length < min) return `${label}을(를) ${min}자 이상 써 주세요`;
  if (t.length > max) return `${label}은(는) ${max}자까지 쓸 수 있어요`;
  const flat = t.replace(/\s/g, "");
  if (BAD_WORDS.some((w) => flat.includes(w))) return "욕설이나 비하 표현은 쓸 수 없어요";
  if (SPAM.some((r) => r.test(t))) return "링크, 전화번호, 오픈채팅 안내는 쓸 수 없어요";
  return null;
}

export function checkNickname(n: string): string | null {
  const t = n.trim();
  if (t.length < 2 || t.length > 12) return "닉네임은 2~12자로 정해 주세요";
  if (!/^[가-힣a-zA-Z0-9 _]+$/.test(t)) return "닉네임은 한글·영문·숫자만 쓸 수 있어요";
  if (/관리자|운영자|멍냥밥|펫프라이스|admin/i.test(t)) return "쓸 수 없는 닉네임이에요";
  return checkText(t, "닉네임", 2, 12);
}

/** 최근 24시간 동안 이 사용자가 쓴 개수가 한도를 넘었는지 */
export async function overLimit(env: Env, table: "reviews" | "posts" | "comments" | "reports", userId: number, limit: number) {
  const col = table === "reviews" ? "updated_at" : "created_at";
  const r = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ? AND ${col} > datetime('now', '-1 day')`).bind(userId).first<{ n: number }>();
  return (r?.n ?? 0) >= limit;
}

export const ID_RE = /^\w{4,40}$/;
