"use client";

// 처음엔 몇 개만 보이고 "더 보기"를 누를 때마다 STEP 개씩 더 펼친다 (2026-12-02: 브랜드 페이지가 분류마다 전부 펼쳐져 스크롤이 너무 길었다).
// 나머지 상품도 처음부터 화면 코드에 들어 있어(숨김) 검색엔진은 그대로 읽는다.
// 다 펼친 뒤 "접기"를 누르면 그 분류 제목으로 돌아간다 (아래에서 접으면 화면이 엉뚱한 곳에 남지 않게).
import { useRef, useState } from "react";

const STEP = 20;

export function MoreItems({ items }: { items: { key: string; node: React.ReactNode }[] }) {
  const [shown, setShown] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const left = items.length - shown;
  return (
    <div ref={ref}>
      <ul className="divide-y divide-line border-t border-line" hidden={shown === 0}>
        {items.map((it, i) => (
          <li key={it.key} hidden={i >= shown}>
            {it.node}
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => {
          if (left > 0) {
            setShown(Math.min(items.length, shown + STEP));
            return;
          }
          setShown(0);
          ref.current?.closest("section")?.scrollIntoView({ block: "start" });
        }}
        aria-expanded={left === 0}
        className="mt-2 w-full rounded-2xl bg-surface-2 py-3 text-[14px] font-bold text-ink"
      >
        {left > 0 ? `더 보기 (${left}개 남음)` : "접기"}
      </button>
    </div>
  );
}
