"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, COMMUNITY_ON, timeAgo, useMe } from "@/lib/community";

type Item = { type: "review" | "post" | "comment"; id: number; reports: number; reasons: string; last: string; text: string | null; hidden: number | null; link: string | number | null };
const TYPE = { review: "후기", post: "글", comment: "댓글" };

/** 관리자: 신고된 글 처리 */
export function AdminClient() {
  const { me, loaded } = useMe();
  const [items, setItems] = useState<Item[] | null>(null);
  const load = useCallback(() => {
    api<{ items: Item[] }>("/api/admin/reports")
      .then((r) => setItems(r.items))
      .catch(() => setItems([]));
  }, []);
  useEffect(() => {
    if (COMMUNITY_ON && me?.role === "admin") load();
  }, [me, load]);

  if (!COMMUNITY_ON || (loaded && me?.role !== "admin")) return <p className="px-5 py-16 text-center text-sm text-muted">관리자만 볼 수 있어요.</p>;
  return (
    <div className="px-5 py-6">
      <h1 className="text-[24px] font-black">신고 관리</h1>
      <p className="text-sm text-muted">3명이 신고하면 자동으로 숨겨져요. 확인 후 다시 보이거나 숨겨 두세요.</p>
      <ul className="mt-4 divide-y divide-line">
        {items?.map((it) => {
          const href = it.type === "review" ? `/p/${it.link}/` : `/community/post/?id=${it.link}`;
          return (
            <li key={`${it.type}${it.id}`} className="py-3.5">
              <p className="flex items-center gap-2 text-xs">
                <b>{TYPE[it.type]}</b>
                <span className="text-low">신고 {it.reports}회</span>
                <span className="text-muted">{it.reasons}</span>
                <span className="ml-auto text-muted">{timeAgo(it.last)}</span>
              </p>
              <p className="mt-1 line-clamp-3 text-sm">{it.text ?? "(지워진 글)"}</p>
              <p className="mt-1.5 flex gap-3 text-xs">
                {it.link !== null && (
                  <Link href={href} className="font-bold text-sky">
                    보러 가기
                  </Link>
                )}
                {it.hidden !== null && (
                  <button
                    type="button"
                    className="font-bold text-low"
                    onClick={async () => {
                      await api("/api/admin/hide", { method: "POST", body: { type: it.type, id: it.id, hidden: !it.hidden } });
                      load();
                    }}
                  >
                    {it.hidden ? "다시 보이기" : "숨기기"}
                  </button>
                )}
              </p>
            </li>
          );
        })}
      </ul>
      {items?.length === 0 && <p className="py-10 text-center text-sm text-muted">신고된 글이 없어요.</p>}
    </div>
  );
}
