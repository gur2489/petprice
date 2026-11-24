"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, BOARD_LABEL, COMMUNITY_ON, timeAgo, useMe, type Board } from "@/lib/community";
import { loadCompareIndex, type CompareRow } from "@/components/CompareBoard";
import { KakaoButton } from "@/components/community/Bits";
import { EmptyState } from "@/components/ui";
import { DogFace } from "@/components/CuteIcons";

type Item = { id: number; board: Board; title: string; excerpt: string; product_id: string | null; comment_count: number; created_at: string; nickname: string };

const TONE: Record<Board, string> = { talk: "bg-brand-soft text-brand", qna: "bg-sky-soft text-sky", show: "bg-mint-soft text-mint" };

export function BoardChip({ board }: { board: Board }) {
  return <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold ${TONE[board]}`}>{BOARD_LABEL[board]}</span>;
}

export function Soon() {
  return (
    <div className="px-5 py-16 text-center">
      <p className="text-lg font-extrabold">커뮤니티를 준비하고 있어요</p>
      <p className="mt-1 text-sm text-muted">곧 사료 고민을 나누고 질문할 수 있는 공간이 열려요.</p>
    </div>
  );
}

export function CommunityClient() {
  const { me } = useMe();
  const [board, setBoard] = useState<Board | "all">("all");
  const [items, setItems] = useState<Item[] | null>(null);
  const [more, setMore] = useState(false);
  const [index, setIndex] = useState<Record<string, CompareRow>>({});
  const [error, setError] = useState("");

  const load = useCallback(
    async (b: Board | "all", before?: number) => {
      try {
        const q = new URLSearchParams();
        if (b !== "all") q.set("board", b);
        if (before) q.set("before", String(before));
        const r = await api<{ posts: Item[]; more: boolean }>(`/api/posts?${q}`);
        setItems((cur) => (before && cur ? [...cur, ...r.posts] : r.posts));
        setMore(r.more);
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [],
  );

  useEffect(() => {
    if (!COMMUNITY_ON) return;
    const b = new URLSearchParams(location.search).get("board") as Board | null;
    const start = b && b in BOARD_LABEL ? b : "all";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 주소의 게시판을 처음 한 번만 반영
    setBoard(start);
    load(start);
    loadCompareIndex().then(setIndex);
  }, [load]);

  if (!COMMUNITY_ON) return <Soon />;

  return (
    <div className="px-5 py-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-black tracking-tight">커뮤니티</h1>
          <p className="text-sm text-muted">사료 고민, 질문, 우리 아이 자랑을 나눠요</p>
        </div>
        {me ? (
          <Link href={`/community/write/${board !== "all" ? `?board=${board}` : ""}`} className="shrink-0 rounded-full bg-brand px-4 py-2.5 text-sm font-extrabold text-white">
            ✎ 글쓰기
          </Link>
        ) : null}
      </div>

      {!me && <KakaoButton className="mt-4" label="카카오 로그인하고 글쓰기" next="/community/write/" />}

      <div className="-mx-5 mt-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]" role="tablist">
        {(["all", "talk", "qna", "show"] as const).map((b) => (
          <button
            key={b}
            role="tab"
            aria-selected={board === b}
            onClick={() => {
              setBoard(b);
              setItems(null);
              load(b);
              history.replaceState(null, "", b === "all" ? "/community/" : `/community/?board=${b}`);
            }}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${board === b ? "bg-ink text-bg" : "bg-surface-2 text-muted"}`}
          >
            {b === "all" ? "전체" : BOARD_LABEL[b]}
          </button>
        ))}
      </div>

      {error && <p className="mt-6 text-center text-sm text-muted">{error}</p>}
      {items === null && !error && <p className="py-12 text-center text-sm text-muted">불러오는 중…</p>}
      {items?.length === 0 && (
        <div className="mt-6">
          <EmptyState
            art={<DogFace className="h-16 w-16" />}
            title="아직 글이 없어요"
            actions={me ? [{ href: `/community/write/${board !== "all" ? `?board=${board}` : ""}`, label: "✎ 첫 글 쓰기" }] : undefined}
          >
            사료 고민, 질문, 우리 아이 자랑 무엇이든 좋아요. 첫 글을 남겨 주세요!
          </EmptyState>
        </div>
      )}

      <ul className="mt-3 divide-y divide-line">
        {items?.map((p) => (
          <li key={p.id}>
            <Link href={`/community/post/?id=${p.id}`} className="block py-4">
              <p className="flex items-center gap-1.5">
                <BoardChip board={p.board} />
                <b className="truncate text-[15px]">{p.title}</b>
              </p>
              <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-muted">{p.excerpt}</p>
              {p.product_id && index[p.product_id] && (
                <p className="mt-1.5 inline-block max-w-full truncate rounded-md bg-surface-2 px-2 py-0.5 text-[11px] font-semibold">
                  <span className="text-muted">사료</span> {index[p.product_id].name}
                </p>
              )}
              <p className="mt-1.5 text-xs text-muted">
                {p.nickname} · {timeAgo(p.created_at)} · 댓글 {p.comment_count}
              </p>
            </Link>
          </li>
        ))}
      </ul>
      {more && items && (
        <button type="button" onClick={() => load(board, items[items.length - 1].id)} className="mt-2 w-full rounded-2xl border border-line py-3 text-sm font-bold">
          더 보기
        </button>
      )}
    </div>
  );
}
