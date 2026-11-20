export const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;

export function shortDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${y.slice(2)}.${m}.${d}`;
}

export const SITE_NAME = "펫프라이스";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://petprice.pages.dev").replace(/\/$/, "");
