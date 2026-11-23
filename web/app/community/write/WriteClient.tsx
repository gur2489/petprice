"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, BOARD_LABEL, COMMUNITY_ON, useMe, type Board } from "@/lib/community";
import { loadCompareIndex, type CompareRow } from "@/components/CompareBoard";
import { LoginNeeded, Pick } from "@/components/community/Bits";
import { Soon } from "../CommunityClient";

export function WriteClient() {
  const { me, loaded } = useMe();
  const router = useRouter();
  const [board, setBoard] = useState<Board | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [productId, setProductId] = useState<string | null>(null);
  const [product, setProduct] = useState<CompareRow | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!COMMUNITY_ON) return;
    const q = new URLSearchParams(location.search);
    const b = q.get("board") as Board | null;
    const pid = q.get("product");
    const edit = Number(q.get("edit"));
    /* eslint-disable react-hooks/set-state-in-effect -- 주소의 값으로 처음 한 번만 채운다 */
    if (b && b in BOARD_LABEL) setBoard(b);
    if (pid && /^\w+$/.test(pid)) {
      setProductId(pid);
      loadCompareIndex().then((idx) => setProduct(idx[pid] ?? null));
    }
    if (edit) {
      setEditId(edit);
      api<{ post: { board: Board; title: string; body: string; mine: boolean } }>(`/api/posts/${edit}`).then(({ post }) => {
        setBoard(post.board);
        setTitle(post.title);
        setBody(post.body);
      });
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  if (!COMMUNITY_ON) return <Soon />;

  const submit = async () => {
    if (!board) return setErr("게시판을 골라 주세요");
    setBusy(true);
    setErr("");
    try {
      if (editId) {
        await api(`/api/posts/${editId}`, { method: "PUT", body: { title, body } });
        router.push(`/community/post/?id=${editId}`);
      } else {
        const r = await api<{ id: number }>("/api/posts", { method: "POST", body: { board, title, body, productId } });
        router.push(`/community/post/?id=${r.id}`);
      }
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="px-5 py-6">
      <Link href="/community/" className="-mx-1 inline-block px-1 py-1.5 text-[13px] font-semibold text-muted">
        커뮤니티 ›
      </Link>
      <h1 className="mt-1 text-[24px] font-black tracking-tight">{editId ? "글 고치기" : "글쓰기"}</h1>

      {loaded && !me ? (
        <div className="mt-5">
          <LoginNeeded what="글을 쓰려면" />
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {!editId && (
            <div>
              <p className="mb-2 text-[15px] font-extrabold">게시판</p>
              <Pick value={board} onChange={setBoard} options={(Object.keys(BOARD_LABEL) as Board[]).map((k) => [k, BOARD_LABEL[k]])} />
            </div>
          )}
          {product && (
            <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
              <span className="text-xs font-bold text-muted">이 사료 이야기</span>
              <b className="min-w-0 truncate text-sm">{product.name}</b>
              <button type="button" onClick={() => (setProductId(null), setProduct(null))} className="ml-auto text-xs text-muted" aria-label="사료 연결 빼기">
                ✕
              </button>
            </div>
          )}
          <div>
            <p className="mb-2 text-[15px] font-extrabold">제목</p>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, 60))}
              placeholder="예: 3살 말티즈, 닭 알레르기 사료 추천해 주세요"
              className="w-full rounded-2xl bg-surface-2 px-4 py-3 text-[15px] outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <div>
            <p className="mb-2 flex items-baseline justify-between text-[15px] font-extrabold">
              내용 <span className="text-xs font-normal text-muted tabular">{body.length}/3000</span>
            </p>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value.slice(0, 3000))}
              rows={10}
              placeholder="아이 나이·몸무게, 지금 먹는 사료, 고민을 적어 주시면 더 좋은 답을 받을 수 있어요."
              className="w-full rounded-2xl bg-surface-2 px-4 py-3 text-[15px] leading-relaxed outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
          <p className="rounded-2xl bg-butter-soft px-4 py-3 text-[13px] leading-relaxed">
            전화번호·주소 같은 개인정보, 링크, 광고, 욕설은 쓸 수 없어요. 아픈 증상은 꼭 수의사와 상담하세요.{" "}
            <Link href="/terms/" className="font-bold underline">
              운영 정책
            </Link>
          </p>
          {err && <p className="text-sm font-semibold text-low">{err}</p>}
          <button type="button" disabled={busy} onClick={submit} className="w-full rounded-2xl bg-brand py-4 text-[16px] font-extrabold text-white disabled:opacity-50">
            {editId ? "고치기" : "올리기"}
          </button>
        </div>
      )}
    </div>
  );
}
