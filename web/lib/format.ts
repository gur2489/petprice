export const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
/** 단위 가격: 10원 미만이면 소수 한 자리까지 (영양제 1g당 가격) */
export const wonUnit = (n: number) => `${(n < 10 ? Math.round(n * 10) / 10 : Math.round(n)).toLocaleString("ko-KR")}원`;

export function shortDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${y.slice(2)}.${m}.${d}`;
}

export const SITE_NAME = "멍냥밥";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://mnbap.com").replace(/\/$/, "");

/** 공개 문의 메일 (정해지면 이 값만 바꾸거나 NEXT_PUBLIC_CONTACT_EMAIL 로 넣는다) */
export const CONTACT_EMAIL: string | null = process.env.NEXT_PUBLIC_CONTACT_EMAIL || null;
