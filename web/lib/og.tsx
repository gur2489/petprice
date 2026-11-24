// 공유 미리보기 이미지 (카카오톡·링크 미리보기, 1200×630). 빌드할 때 상품마다 만든다.
// 상품 사진은 넣지 않는다 (권리가 브랜드·판매자에게 있음). 성분 숫자와 막대만 그린다.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Product } from "./data";
import { shortName } from "./similar";

export const OG_SIZE = { width: 1200, height: 630 };

let fonts: Promise<{ name: string; data: Buffer; weight: 700 | 900; style: "normal" }[]> | null = null;
/** Pretendard (SIL OFL) 굵기 두 개 */
export function ogFonts() {
  fonts ??= Promise.all(
    (
      [
        ["Bold", 700],
        ["Black", 900],
      ] as const
    ).map(async ([w, weight]) => ({
      name: "Pretendard",
      data: await readFile(join(process.cwd(), "assets/fonts", `Pretendard-${w}.otf`)),
      weight,
      style: "normal" as const,
    })),
  );
  return fonts;
}

const C = { brand: "#ff6b3d", ink: "#22201e", muted: "#8b847e", track: "#f0ece8", s1: "#f26b3a", s2: "#1a9e8f", bg: "#fffaf6" };
const NUT = [
  ["protein", "단백질"],
  ["fat", "지방"],
  ["carbs", "탄수화물"],
] as const;
const fmt = (v: number | undefined) => (v === undefined ? "-" : `${Math.round(v * 10) / 10}%`);

function Mark({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <path d="M3.5 15.2h25a1.2 1.2 0 0 1 1.2 1.3C29 23.3 23.4 28 16 28S3 23.3 2.3 16.5a1.2 1.2 0 0 1 1.2-1.3Z" fill="#fff" />
      <circle cx="10" cy="6.6" r="1.7" fill="#fff" />
      <circle cx="13.8" cy="4.6" r="1.7" fill="#fff" />
      <circle cx="18.2" cy="4.6" r="1.7" fill="#fff" />
      <circle cx="22" cy="6.6" r="1.7" fill="#fff" />
      <ellipse cx="16" cy="10.4" rx="4.2" ry="3.2" fill="#fff" />
      <circle cx="11" cy="20.5" r="1.6" fill={C.brand} />
      <circle cx="16" cy="21.8" r="1.6" fill={C.brand} />
      <circle cx="21" cy="20.5" r="1.6" fill={C.brand} />
    </svg>
  );
}

function Frame({ children, tag }: { children: React.ReactNode; tag: string }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.bg, padding: "56px 72px", fontFamily: "Pretendard", color: C.ink }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 60, height: 60, borderRadius: 16, background: C.brand, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Mark />
        </div>
        <span style={{ fontSize: 34, fontWeight: 900, color: C.brand }}>멍냥밥</span>
        <span style={{ marginLeft: "auto", fontSize: 24, fontWeight: 700, color: C.muted, background: "#fff", borderRadius: 999, padding: "8px 20px", border: "2px solid #efe7e0" }}>{tag}</span>
      </div>
      {children}
      <div style={{ marginTop: "auto", display: "flex", fontSize: 22, fontWeight: 700, color: C.muted }}>
        수분 제외 기준 · 성분표로 정리한 참고 정보 · mnbap.com
      </div>
    </div>
  );
}

/** 상품 한 개 */
export function ProductOg({ p }: { p: Product }) {
  const dm = p.ing?.dryMatter ?? {};
  const name = p.name.length > 34 ? `${p.name.slice(0, 33)}…` : p.name;
  return (
    <Frame tag="사료 성분 한눈에">
      <div style={{ display: "flex", flexDirection: "column", marginTop: 40 }}>
        <span style={{ fontSize: 30, fontWeight: 700, color: C.muted }}>{p.brand ?? ""}</span>
        <span style={{ fontSize: 50, fontWeight: 900, lineHeight: 1.2, marginTop: 6, maxWidth: 1050, wordBreak: "keep-all" }}>{name}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: 36 }}>
        {NUT.map(([k, label]) => {
          const v = dm[k];
          return (
            <div key={k} style={{ display: "flex", alignItems: "center", gap: 24 }}>
              <span style={{ width: 150, fontSize: 30, fontWeight: 700 }}>{label}</span>
              <div style={{ display: "flex", flex: 1, height: 30, borderRadius: 15, background: C.track }}>
                <div style={{ width: `${Math.min(100, (v ?? 0) * 1.6)}%`, height: 30, borderRadius: 15, background: k === "protein" ? C.brand : "#c9c2bb" }} />
              </div>
              <span style={{ width: 150, textAlign: "right", fontSize: 40, fontWeight: 900, color: k === "protein" ? C.brand : C.ink }}>{fmt(v)}</span>
            </div>
          );
        })}
      </div>
    </Frame>
  );
}

/** A vs B */
export function VsOg({ a, b }: { a: Product; b: Product }) {
  const short = (p: Product) => {
    const n = shortName(p);
    return n.length > 24 ? `${n.slice(0, 23)}…` : n;
  };
  return (
    <Frame tag="1:1 성분 비교">
      <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 34 }}>
        {[a, b].map((p, i) => (
          <div key={p.id} style={{ display: "flex", flexDirection: "column", flex: 1, borderLeft: `10px solid ${i ? C.s2 : C.s1}`, paddingLeft: 18 }}>
            <span style={{ fontSize: 24, fontWeight: 700, color: C.muted }}>{p.brand ?? ""}</span>
            <span style={{ fontSize: 34, fontWeight: 900, lineHeight: 1.2, wordBreak: "keep-all" }}>{short(p)}</span>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 34 }}>
        {NUT.map(([k, label]) => {
          const va = a.ing?.dryMatter[k];
          const vb = b.ing?.dryMatter[k];
          return (
            <div key={k} style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <span style={{ width: 120, textAlign: "right", fontSize: 36, fontWeight: 900, color: C.s1 }}>{fmt(va)}</span>
              <div style={{ display: "flex", flex: 1, justifyContent: "flex-end", height: 26, borderRadius: 13, background: C.track }}>
                <div style={{ width: `${Math.min(100, (va ?? 0) * 1.6)}%`, height: 26, borderRadius: 13, background: C.s1 }} />
              </div>
              <span style={{ width: 130, textAlign: "center", fontSize: 26, fontWeight: 700, color: C.muted }}>{label}</span>
              <div style={{ display: "flex", flex: 1, height: 26, borderRadius: 13, background: C.track }}>
                <div style={{ width: `${Math.min(100, (vb ?? 0) * 1.6)}%`, height: 26, borderRadius: 13, background: C.s2 }} />
              </div>
              <span style={{ width: 120, fontSize: 36, fontWeight: 900, color: C.s2 }}>{fmt(vb)}</span>
            </div>
          );
        })}
      </div>
    </Frame>
  );
}

/** 상품이 없을 때 쓰는 기본 이미지 문구 */
export function PlainOg({ title, sub }: { title: string; sub: string }) {
  return (
    <Frame tag="사료 성분 비교">
      <div style={{ display: "flex", flexDirection: "column", marginTop: 70 }}>
        <span style={{ fontSize: 64, fontWeight: 900, lineHeight: 1.2 }}>{title}</span>
        <span style={{ fontSize: 32, fontWeight: 700, color: C.muted, marginTop: 18 }}>{sub}</span>
      </div>
    </Frame>
  );
}
