"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, COMMUNITY_ON, timeAgo, useMe, type Board } from "@/lib/community";
import { loadCompareIndex, type CompareRow } from "@/components/CompareBoard";
import { sizedImage } from "@/lib/image";
import { LoginNeeded, ReportButton } from "@/components/community/Bits";
import { BoardChip, Soon } from "../CommunityClient";

type Post = { id: number; board: Board; title: string; body: string; product_id: string | null; comment_count: number; hidden: number; created_at: string; updated_at: string; nickname: string; mine: boolean };
type Comment = { id: number; body: string; hidden: number; created_at: string; nickname: string; mine: boolean };

export function PostClient() {
  const { me } = useMe();
  const router = useRouter();
  const [id, setId] = useState(0);
  const [data, setData] = useState<{ post: Post; comments: Comment[] } | null>(null);
  const [product, setProduct] = useState<CompareRow | null>(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const admin = me?.role === "admin";

  const load = useCallback((pid: number) => {
    api<{ post: Post; comments: Comment[] }>(`/api/posts/${pid}`)
      .then((d) => {
        setData(d);
        if (d.post.product_id) loadCompareIndex().then((idx) => setProduct(idx[d.post.product_id!] ?? null));
      })
      .catch((e) => setError((e as Error).message));
  }, []);

  useEffect(() => {
    if (!COMMUNITY_ON) return;
    const pid = Number(new URLSearchParams(location.search).get("id"));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 주소의 글 번호를 처음 한 번만 반영
    setId(pid);
    if (pid) load(pid);
    else setError("글을 찾을 수 없어요");
  }, [load]);

  if (!COMMUNITY_ON) return <Soon />;
  if (error)
    return (
      <div className="px-5 py-16 text-center">
        <p className="font-bold">{error}</p>
        <Link href="/community/" className="mt-4 inline-block rounded-full bg-brand px-4 py-2 text-sm font-bold text-white">
          커뮤니티로
        </Link>
      </div>
    );
  if (!data) return <p className="py-16 text-center text-sm text-muted">불러오는 중…</p>;
  const { post, comments } = data;

  const hide = async (type: "post" | "comment", tid: number, hidden: boolean) => {
    await api("/api/admin/hide", { method: "POST", body: { type, id: tid, hidden } }).catch((e) => alert((e as Error).message));
    load(id);
  };

  return (
    <article className="pb-6">
      <div className="px-5 pt-5">
        <Link href={`/community/?board=${post.board}`} className="-mx-1 inline-block px-1 py-1.5 text-[13px] font-semibold text-muted">
          커뮤니티 ›
        </Link>
        <h1 className="mt-1 flex items-start gap-2 text-[21px] leading-snug font-black tracking-tight">
          <span className="mt-1.5">
            <BoardChip board={post.board} />
          </span>
          {post.title}
        </h1>
        <p className="mt-2 text-xs text-muted">
          {post.nickname} · {timeAgo(post.created_at)}
          {post.updated_at !== post.created_at && " · 고침"}
          {post.hidden ? " · 숨겨진 글" : ""}
        </p>

        {product && post.product_id && (
          <Link href={`/p/${post.product_id}/`} className="mt-4 flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
              {product.image && (
                // eslint-disable-next-line @next/next/no-img-element -- 정적 사이트라 원본 썸네일을 그대로 쓴다
                <img src={sizedImage(product.image, "xs")} alt="" className="h-full w-full object-contain mix-blend-multiply dark:mix-blend-normal" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-muted">이 글의 사료</p>
              <p className="truncate text-sm font-bold">{product.name}</p>
            </div>
            <span className="ml-auto text-muted">›</span>
          </Link>
        )}

        <p className="mt-5 whitespace-pre-wrap text-[16px] leading-[1.75]">{post.body}</p>

        <div className="mt-6 flex items-center gap-3 border-b border-line pb-4 text-xs">
          {post.mine && (
            <>
              <Link href={`/community/write/?edit=${post.id}`} className="text-muted hover:text-ink">
                고치기
              </Link>
              <button
                type="button"
                className="text-muted hover:text-ink"
                onClick={async () => {
                  if (!confirm("글을 지울까요? 댓글도 함께 지워져요.")) return;
                  await api(`/api/posts/${post.id}`, { method: "DELETE" });
                  router.push("/community/");
                }}
              >
                지우기
              </button>
            </>
          )}
          {!post.mine && me && <ReportButton type="post" id={post.id} />}
          {admin && (
            <button type="button" className="font-bold text-low" onClick={() => hide("post", post.id, !post.hidden)}>
              {post.hidden ? "다시 보이기" : "숨기기(관리자)"}
            </button>
          )}
        </div>
      </div>

      <section className="px-5 pt-5">
        <h2 className="text-[17px] font-extrabold">
          댓글 <span className="text-brand tabular">{comments.filter((c) => !c.hidden).length}</span>
        </h2>
        <ul className="mt-2 divide-y divide-line">
          {comments.map((c) => (
            <li key={c.id} className={`py-3.5 ${c.hidden ? "opacity-50" : ""}`}>
              <p className="flex items-center gap-2 text-xs">
                <b className="text-[13px]">{c.nickname}</b>
                <span className="text-muted">{timeAgo(c.created_at)}</span>
                <span className="ml-auto flex gap-3">
                  {c.mine ? (
                    <button
                      type="button"
                      className="text-muted hover:text-ink"
                      onClick={async () => {
                        if (!confirm("댓글을 지울까요?")) return;
                        await api(`/api/comments/${c.id}`, { method: "DELETE" });
                        load(id);
                      }}
                    >
                      지우기
                    </button>
                  ) : (
                    me && <ReportButton type="comment" id={c.id} />
                  )}
                  {admin && (
                    <button type="button" className="font-bold text-low" onClick={() => hide("comment", c.id, !c.hidden)}>
                      {c.hidden ? "보이기" : "숨기기"}
                    </button>
                  )}
                </span>
              </p>
              <p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed">{c.body}</p>
            </li>
          ))}
        </ul>
        {comments.length === 0 && <p className="py-4 text-sm text-muted">첫 댓글을 남겨 주세요.</p>}

        {me ? (
          <div className="mt-3 flex gap-2">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 500))}
              rows={2}
              placeholder="댓글을 남겨 주세요"
              className="min-w-0 flex-1 rounded-2xl bg-surface-2 px-4 py-3 text-[15px] outline-none focus:ring-2 focus:ring-brand"
            />
            <button
              type="button"
              disabled={busy || !text.trim()}
              onClick={async () => {
                setBusy(true);
                try {
                  await api(`/api/posts/${post.id}/comments`, { method: "POST", body: { body: text } });
                  setText("");
                  load(id);
                } catch (e) {
                  alert((e as Error).message);
                }
                setBusy(false);
              }}
              className="shrink-0 rounded-2xl bg-brand px-4 font-extrabold text-white disabled:opacity-40"
            >
              등록
            </button>
          </div>
        ) : (
          <div className="mt-3">
            <LoginNeeded what="댓글을 쓰려면" />
          </div>
        )}
      </section>
    </article>
  );
}
