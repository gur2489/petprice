export const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;

export function shortDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${y.slice(2)}.${m}.${d}`;
}

export const SITE_NAME = "펫프라이스";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://petprice.pages.dev").replace(/\/$/, "");

/** 공개 문의 메일 (정해지면 이 값만 바꾸거나 NEXT_PUBLIC_CONTACT_EMAIL 로 넣는다) */
export const CONTACT_EMAIL: string | null = process.env.NEXT_PUBLIC_CONTACT_EMAIL || null;
