// PC 배경 장식: 말랑한 색 덩어리 + 아래 겹친 언덕 물결 + 물결 위 강아지·고양이 + 띄엄띄엄 별·뼈다귀.
// 화면에 고정되어 있고 앱 화면 뒤에 깔린다. 휴대폰(640px 미만)에서는 숨긴다.
// 강아지·고양이 그림: 이라스토야(いらすとや) 일러스트 (CuteIcons.tsx 주석 참고).
import type { CSSProperties, ReactNode } from "react";

const BLOB = "M260 30C380 10 500 90 490 220C480 340 380 420 250 410C120 400 20 330 30 210C40 90 140 50 260 30Z";
const SPARK = "M50 0C55 35 65 45 100 50C65 55 55 65 50 100C45 65 35 55 0 50C35 45 45 35 50 0Z";
const STAR = "50,6 62,37 95,38 69,58 78,91 50,72 22,91 31,58 5,38 38,37";
const HEART = "M50 88C20 66 4 48 4 30C4 16 15 6 28 6C38 6 46 12 50 20C54 12 62 6 72 6C85 6 96 16 96 30C96 48 80 66 50 88Z";

/** 화면 가장자리나 가운데를 기준으로 붙이는 그림 한 조각 */
function Piece({ vb = "0 0 100 100", w, style, children }: { vb?: string; w: number; style: CSSProperties; children: ReactNode }) {
  const [, , vw, vh] = vb.split(" ").map(Number);
  return (
    <svg viewBox={vb} width={w} height={Math.round((w * vh) / vw)} className="absolute overflow-visible" style={style}>
      {children}
    </svg>
  );
}

const Spark = ({ c, w, style }: { c: string; w: number; style: CSSProperties }) => (
  <Piece w={w} style={style}>
    <path d={SPARK} fill={c} />
  </Piece>
);
const Star = ({ c, w, style }: { c: string; w: number; style: CSSProperties }) => (
  <Piece w={w} style={style}>
    <polygon points={STAR} fill={c} stroke={c} strokeWidth="8" strokeLinejoin="round" />
  </Piece>
);
const Dot = ({ c, r, style }: { c: string; r: number; style: CSSProperties }) => (
  <span className="absolute rounded-full" style={{ width: r * 2, height: r * 2, background: c, ...style }} />
);

// 화면 가운데(앱 화면과 왼쪽 글 사이 틈) 기준 위치
const mid = (dx: number) => `calc(50% - ${dx}px)`;
// 오른쪽 장식: 화면이 좁아도 앱 화면(가운데 정렬된 380+64+600px) 뒤로 숨지 않게 오른쪽 틈 안에 둔다
const R = (x: number, w: number) => `max(4px, min(${x}px, calc((100vw - 1044px) / 2 - ${w + 8}px)))`;

export function PageDecor() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 hidden overflow-hidden sm:block">
      {/* 말랑한 색 덩어리 */}
      <Piece vb="0 0 520 440" w={560} style={{ left: -170, top: -150 }}>
        <path d={BLOB} fill="var(--deco-peach)" />
      </Piece>
      <Piece vb="0 0 520 440" w={440} style={{ right: -150, top: 120, transform: "rotate(30deg)" }}>
        <path d={BLOB} fill="var(--deco-lilac)" />
      </Piece>
      <Piece vb="0 0 520 440" w={300} style={{ left: -120, top: 430, transform: "rotate(-20deg)" }}>
        <path d={BLOB} fill="var(--deco-mint)" />
      </Piece>

      {/* 아래 겹친 언덕 물결 */}
      <svg viewBox="0 0 1440 260" preserveAspectRatio="none" className="absolute bottom-0 left-0 h-[230px] w-full">
        <path d="M0 120 C200 40 420 60 620 120 S1100 30 1440 110 V260 H0Z" fill="var(--deco-hill-1)" />
        <path d="M0 170 C240 100 480 130 700 170 S1200 100 1440 150 V260 H0Z" fill="var(--deco-hill-2)" />
        <path d="M0 215 C260 165 520 190 760 215 S1220 170 1440 200 V260 H0Z" fill="var(--deco-hill-3)" />
      </svg>

      {/* 언덕 위 강아지(닥스훈트)·고양이(뒷모습), 강아지 옆 작은 하트 */}
      {/* eslint-disable-next-line @next/next/no-img-element -- 정적 사이트 장식 그림 */}
      <img src="/pets/dog-dachshund.webp" alt="" width={160} height={95} className="absolute" style={{ left: 64, bottom: 40 }} draggable={false} />
      <Piece w={24} style={{ left: 200, bottom: 116, transform: "rotate(10deg)" }}>
        <path d={HEART} fill="var(--deco-heart)" />
      </Piece>
      {/* eslint-disable-next-line @next/next/no-img-element -- 정적 사이트 장식 그림 */}
      <img src="/pets/cat-black-back.webp" alt="" width={108} height={120} className="absolute dark:[filter:drop-shadow(0_0_1.5px_rgb(255_236_220/0.6))]" style={{ right: R(56, 108), bottom: 38 }} draggable={false} />

      {/* 별·하트·뼈다귀 등 (같은 무늬 반복 없이 몇 개만) */}
      <div className="opacity-100 dark:opacity-75">
        <Spark c="var(--deco-yellow)" w={38} style={{ left: 118, top: 78 }} />
        <Spark c="var(--deco-orange)" w={22} style={{ left: 70, top: 140 }} />
        <Star c="var(--deco-blue)" w={30} style={{ left: mid(160), top: 70, transform: "rotate(14deg)" }} />
        <Piece w={34} style={{ left: 70, top: 330, transform: "rotate(-12deg)" }}>
          <path d={HEART} fill="var(--deco-pink)" />
        </Piece>
        <Piece w={70} style={{ left: 40, bottom: 300, transform: "rotate(-10deg)" }}>
          <path d="M6 50q11-26 22 0t22 0t22 0t22 0" stroke="var(--deco-lilac-ink)" strokeWidth="9" fill="none" strokeLinecap="round" />
        </Piece>
        <Spark c="var(--deco-mint-ink)" w={26} style={{ left: mid(124), top: 560 }} />
        <Spark c="var(--deco-yellow)" w={44} style={{ right: R(80, 44), top: 60 }} />
        <Piece vb="0 0 120 100" w={74} style={{ right: R(92, 80), top: 300, transform: "rotate(-24deg)", filter: "drop-shadow(0 3px 0 var(--deco-bone-shadow))" }}>
          <g fill="var(--deco-bone)">
            <rect x="20" y="40" width="80" height="20" rx="10" />
            <circle cx="20" cy="40" r="13" />
            <circle cx="20" cy="60" r="13" />
            <circle cx="100" cy="40" r="13" />
            <circle cx="100" cy="60" r="13" />
          </g>
        </Piece>
        <Star c="var(--deco-yellow)" w={28} style={{ right: R(150, 28), top: 470, transform: "rotate(-10deg)" }} />
        <Piece vb="0 0 110 100" w={66} style={{ right: R(60, 66), bottom: 280, transform: "rotate(12deg)" }}>
          <path d="M8 50 Q40 14 82 46 L104 28 Q98 50 104 72 L82 54 Q40 86 8 50Z" fill="var(--deco-blue)" />
          <circle cx="30" cy="46" r="4.5" fill="#fff" />
          <circle cx="31" cy="46" r="2" fill="#2b2320" />
        </Piece>
        <Dot c="var(--deco-orange)" r={5} style={{ left: 155, top: 245, opacity: 0.55 }} />
        <Dot c="var(--deco-orange)" r={6} style={{ right: R(134, 12), top: 224, opacity: 0.55 }} />
        <Dot c="var(--deco-orange)" r={4} style={{ left: mid(110), top: 296, opacity: 0.55 }} />
        <Dot c="var(--deco-blue)" r={4} style={{ left: 36, top: 246, opacity: 0.5 }} />
        <Dot c="var(--deco-blue)" r={5} style={{ right: 45, top: 415, opacity: 0.5 }} />
        <Dot c="var(--deco-blue)" r={6} style={{ left: 144, top: 464, opacity: 0.5 }} />
        <Dot c="var(--deco-yellow)" r={6} style={{ right: R(154, 12), bottom: 200 }} />
        <Dot c="var(--deco-yellow)" r={5} style={{ left: 225, top: 35 }} />
      </div>
    </div>
  );
}
