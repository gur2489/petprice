"use client";

// PC 왼쪽 패널 검색창 아래 빠른 조건 (고단백·저지방·저탄수·그레인프리).
// 예전에는 강아지 순위로만 연결돼 고양이는 볼 방법이 없었다 (2026-12-02 사용자 지적) → 강아지/고양이를 고르고 누른다.
// 고른 동물은 홈 화면 강아지/고양이 메뉴와 같이 기억한다 (lib/species-pref).
import Link from "next/link";
import { useSpecies } from "@/lib/species-pref";

const QUICK = [
  { slug: "high-protein", label: "고단백" },
  { slug: "low-fat", label: "저지방" },
  { slug: "low-carb", label: "저탄수" },
  { slug: "grain-free", label: "그레인프리" },
];

export function QuickConditions() {
  const [species, setSpecies] = useSpecies();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="mr-1 flex rounded-full bg-chip/80 p-1" role="tablist" aria-label="동물 고르기">
        {(
          [
            ["dog", "강아지"],
            ["cat", "고양이"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={species === k}
            onClick={() => setSpecies(k)}
            className={`rounded-full px-3.5 py-1.5 text-[14px] font-bold ${species === k ? "bg-ink text-bg" : "text-muted hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {QUICK.map((q) => (
        <Link
          key={q.slug}
          href={`/best/${species}-${q.slug}/`}
          className="rounded-full bg-brand-soft px-4 py-2 text-[15px] font-semibold text-brand hover:bg-brand hover:text-white"
        >
          {q.label}
        </Link>
      ))}
    </div>
  );
}
