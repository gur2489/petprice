"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, COMMUNITY_ON, setMe, useMe } from "@/lib/community";
import { KakaoButton } from "./Bits";

/** 마이펫 위쪽 계정 칸: 로그인, 닉네임 바꾸기, 로그아웃, 탈퇴 */
export function AccountBox() {
  const { me, loaded } = useMe();
  const [editing, setEditing] = useState(false);
  const [nick, setNick] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const e = new URLSearchParams(location.search).get("login_error");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 로그인 실패 안내를 주소에서 한 번만 읽는다
    if (e) setMsg(e);
  }, []);

  if (!COMMUNITY_ON || !loaded) return null;

  if (!me)
    return (
      <div className="mt-5 rounded-3xl bg-[#FFF9D6] p-5 dark:bg-butter-soft">
        <p className="font-extrabold">로그인하면 후기와 커뮤니티를 쓸 수 있어요</p>
        <p className="mt-0.5 text-[13px] text-muted">카카오 회원번호만 쓰고, 이름·이메일은 받지 않아요. 공개되는 건 사이트 닉네임뿐이에요.</p>
        {msg && <p className="mt-2 text-sm font-semibold text-low">{msg}</p>}
        <KakaoButton className="mt-3" />
      </div>
    );

  return (
    <div className="mt-5 rounded-3xl bg-surface-2 p-4">
      {editing ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const r = await api<{ nickname: string }>("/api/me", { method: "PATCH", body: { nickname: nick } });
              setMe({ ...me, nickname: r.nickname });
              setEditing(false);
              setMsg("");
            } catch (err) {
              setMsg((err as Error).message);
            }
          }}
          className="flex gap-2"
        >
          <input
            value={nick}
            onChange={(e) => setNick(e.target.value.slice(0, 12))}
            autoFocus
            className="min-w-0 flex-1 rounded-xl bg-surface px-3 py-2.5 text-[15px] outline-none focus:ring-2 focus:ring-brand"
          />
          <button className="shrink-0 rounded-xl bg-brand px-4 font-bold text-white">저장</button>
          <button type="button" onClick={() => setEditing(false)} className="shrink-0 px-2 text-sm text-muted">
            취소
          </button>
        </form>
      ) : (
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FEE500] text-[11px] font-black text-black/80">K</span>
          <p className="min-w-0 flex-1 truncate text-[15px]">
            <b>{me.nickname}</b> 님
          </p>
          <button
            type="button"
            onClick={() => {
              setNick(me.nickname);
              setEditing(true);
            }}
            className="rounded-full bg-surface px-3 py-1.5 text-xs font-bold"
          >
            닉네임 바꾸기
          </button>
          <button
            type="button"
            onClick={async () => {
              await api("/api/auth/logout", { method: "POST" }).catch(() => null);
              setMe(null);
            }}
            className="rounded-full px-2 py-1.5 text-xs font-semibold text-muted"
          >
            로그아웃
          </button>
        </div>
      )}
      {msg && <p className="mt-2 text-sm font-semibold text-low">{msg}</p>}
      <div className="mt-2 flex items-center gap-3 text-xs text-muted">
        <Link href="/community/" className="font-bold text-ink">
          커뮤니티 가기 ›
        </Link>
        {me.role === "admin" && (
          <Link href="/community/admin/" className="font-bold text-low">
            신고 관리
          </Link>
        )}
        <button
          type="button"
          className="ml-auto underline"
          onClick={async () => {
            if (!confirm("탈퇴하면 내가 쓴 후기·글·댓글이 모두 지워지고 되돌릴 수 없어요. 탈퇴할까요?")) return;
            try {
              await api("/api/me", { method: "DELETE" });
              setMe(null);
              alert("탈퇴했어요. 그동안 고마웠어요.");
            } catch (err) {
              alert((err as Error).message);
            }
          }}
        >
          회원 탈퇴
        </button>
      </div>
    </div>
  );
}
