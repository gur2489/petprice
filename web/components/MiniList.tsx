"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { sizedImage } from "@/lib/image";
import { CompareToggle, SaveToggle } from "./CompareButton";
import { loadCompareIndex, type CompareRow } from "./CompareBoard";

/** 찜·최근 본 상품처럼 브라우저에 저장된 ID 목록을 상품 줄로 보여 준다 */
export function MiniList({ ids, empty }: { ids: string[]; empty: React.ReactNode }) {
  const [index, setIndex] = useState<Record<string, CompareRow> | null>(null);
  useEffect(() => {
    if (ids.length) loadCompareIndex().then(setIndex);
  }, [ids.length]);

  if (!ids.length) return <>{empty}</>;
  if (!index) return <p className="py-10 text-center text-sm text-muted">불러오는 중…</p>;
  // 사이트에서 내려간 상품은 건너뛴다
  const rows = ids.map((id) => [id, index[id]] as const).filter(([, r]) => r);

  return (
    <ul className="divide-y divide-line rounded-2xl bg-surface ring-1 ring-line md:grid md:grid-cols-2 md:divide-y-0">
      {rows.map(([id, r]) => (
        <li key={id} className="relative md:border-b md:border-line">
          <Link href={`/p/${id}/`} className="flex gap-3 p-3 pr-12">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-white ring-1 ring-line">
              {r.image && (
                // eslint-disable-next-line @next/next/no-img-element -- 정적 사이트라 원본 썸네일을 그대로 쓴다
                <img src={sizedImage(r.image, "sm")} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-contain" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold">{r.brand ?? "브랜드 미상"}</p>
              <p className="line-clamp-2 text-xs text-muted">{r.name}</p>
              <p className="mt-1 text-xs font-semibold tabular">
                {r.dm.protein !== undefined ? (
                  <>
                    <span className="text-brand">단백질 {Math.round(r.dm.protein)}%</span>
                    {r.dm.fat !== undefined && ` · 지방 ${Math.round(r.dm.fat)}%`}
                  </>
                ) : (
                  <span className="text-muted">성분표 준비 중</span>
                )}
                {r.price && <span className="ml-1.5 font-black">{r.price.toLocaleString("ko-KR")}원</span>}
              </p>
            </div>
          </Link>
          <SaveToggle id={id} className="absolute right-2 top-2" />
          {Object.keys(r.dm).length > 0 && <CompareToggle id={id} className="absolute bottom-3 right-3" />}
        </li>
      ))}
    </ul>
  );
}
