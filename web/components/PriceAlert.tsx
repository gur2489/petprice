"use client";

// 상품 페이지 🔔 가격 알림: 평소보다 싸지면 / 목표 가격 이하가 되면 웹 푸시로 알려 준다.
// - 카카오 로그인 필요 (알림을 계정에 저장해야 기기를 바꿔도 남는다)
// - 아이폰은 홈 화면에 추가한 앱에서만 알림을 받을 수 있다
// - 알림에는 우리 사이트 상품 페이지 링크만 넣는다 (쿠팡 링크 없음). 밤 9시~아침 8시에는 보내지 않는다
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { COMMUNITY_ON, loginHref, useMe } from "@/lib/community";
import { consentNotice, removeAlert, saveAlert, useMyAlerts } from "@/lib/alerts-client";
import { enablePush, pushSupport, type PushSupport } from "@/lib/push";
import { won } from "@/lib/format";
import { IosInstallSteps } from "./IosInstallSteps";
import { IosInstallButton } from "./IosInstallGuide";

const Bell = ({ on }: { on?: boolean }) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9" />
    <path d="M10 19a2 2 0 0 0 4 0" />
  </svg>
);

export function PriceAlertButton({ productId, name, price }: { productId: string; name: string; price: number | null }) {
  const { me, loaded } = useMe();
  const { alerts } = useMyAlerts(!!me);
  const mine = alerts.find((a) => a.productId === productId);
  const [open, setOpen] = useState(false);
  if (!COMMUNITY_ON) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={mine ? "가격 알림 받는 중 (바꾸기)" : "가격 알림 받기"}
        className={`flex h-12 shrink-0 flex-col items-center justify-center rounded-2xl px-3 text-[11px] font-bold ${mine ? "bg-brand-soft text-brand" : "bg-surface-2 text-ink"}`}
      >
        <Bell on={!!mine} />
        {mine ? "알림 중" : "가격 알림"}
      </button>
      {/* 구매 바(sticky, z-10) 안에 그리면 아래 메뉴(z-20)에 가려져서 body 에 바로 그린다 */}
      {open && createPortal(<AlertSheet productId={productId} name={name} price={price} loggedIn={!!me} meLoaded={loaded} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function AlertSheet({ productId, name, price, loggedIn, meLoaded, onClose }: { productId: string; name: string; price: number | null; loggedIn: boolean; meLoaded: boolean; onClose: () => void }) {
  const { alerts, loaded } = useMyAlerts(loggedIn);
  const mine = alerts.find((a) => a.productId === productId);
  const [low, setLow] = useState(true);
  const [useTarget, setUseTarget] = useState(false);
  const [target, setTarget] = useState(price ? String(Math.floor((price * 0.9) / 100) * 100) : "");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [support, setSupport] = useState<PushSupport | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 브라우저에서만 알 수 있는 값
    setSupport(pushSupport());
  }, []);
  useEffect(() => {
    if (!mine) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 이미 신청한 조건으로 채운다
    setLow(mine.low);
    setUseTarget(mine.target !== null);
    if (mine.target) setTarget(String(mine.target));
    setAgree(true);
  }, [mine]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const targetNum = Number(target.replace(/[^\d]/g, ""));
  const canSave = agree && (low || (useTarget && targetNum >= 100)) && support === "ok" && !busy;

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const p = await enablePush();
      if (!p.ok) {
        setMsg({ ok: false, text: p.reason });
        return;
      }
      await saveAlert(productId, low, useTarget ? targetNum : null, name);
      setMsg({ ok: true, text: mine ? "알림 조건을 바꿨어요." : consentNotice() });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "잠시 후 다시 시도해 주세요" });
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      await removeAlert(productId);
      setMsg({ ok: true, text: "이 상품 가격 알림을 껐어요." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "잠시 후 다시 시도해 주세요" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="가격 알림"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-surface px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 sm:max-w-[440px] sm:rounded-3xl"
      >
        <div className="flex items-center">
          <h2 className="text-[18px] font-black">가격 알림</h2>
          <button onClick={onClose} aria-label="닫기" className="ml-auto flex h-10 w-10 items-center justify-center rounded-full text-lg hover:bg-surface-2">
            ✕
          </button>
        </div>
        <p className="line-clamp-2 text-[13px] text-muted">{name}</p>
        {price && <p className="mt-1 text-[15px] font-extrabold">지금 {won(price)}</p>}

        {!meLoaded ? (
          <p className="py-8 text-center text-sm text-muted">불러오는 중…</p>
        ) : !loggedIn ? (
          <div className="mt-4 space-y-3">
            <p className="text-sm leading-relaxed">가격이 내려가면 이 기기로 알림을 보내 드려요. 알림을 계정에 저장해야 해서 카카오 로그인이 필요해요.</p>
            <a href={loginHref()} className="block rounded-2xl bg-[#FEE500] py-3.5 text-center text-[15px] font-bold text-[#191919]">
              카카오로 로그인하고 알림 받기
            </a>
          </div>
        ) : support === "ios-install" ? (
          <div className="mt-4 space-y-2 rounded-2xl bg-surface-2 p-4 text-sm leading-relaxed">
            <p className="font-extrabold">아이폰은 홈 화면 앱에서 알림을 켤 수 있어요</p>
            <IosInstallButton className="mt-1" />
            <IosInstallSteps forPush />
          </div>
        ) : support === "unsupported" ? (
          <p className="mt-4 rounded-2xl bg-surface-2 p-4 text-sm leading-relaxed">
            이 브라우저에서는 알림을 받을 수 없어요. 카카오톡·네이버 앱 안에서 열었다면 <b>크롬</b>(안드로이드)이나 <b>사파리</b>(아이폰)로 열어 주세요.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            <label className="flex items-start gap-3 rounded-2xl bg-surface-2 p-3.5">
              <input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} className="mt-1 h-5 w-5 accent-[var(--brand)]" />
              <span>
                <b className="text-[15px]">평소보다 싸지면</b>
                <span className="block text-xs text-muted">가격 기록이 7일 넘게 쌓이고, 평균보다 3% 넘게 쌀 때</span>
              </span>
            </label>
            <label className="flex items-start gap-3 rounded-2xl bg-surface-2 p-3.5">
              <input type="checkbox" checked={useTarget} onChange={(e) => setUseTarget(e.target.checked)} className="mt-1 h-5 w-5 accent-[var(--brand)]" />
              <span className="min-w-0 flex-1">
                <b className="text-[15px]">이 가격 이하가 되면</b>
                <span className="mt-1.5 flex items-center gap-1.5">
                  <input
                    inputMode="numeric"
                    value={target ? Number(target.replace(/[^\d]/g, "") || 0).toLocaleString("ko-KR") : ""}
                    onChange={(e) => {
                      setTarget(e.target.value.replace(/[^\d]/g, ""));
                      setUseTarget(true);
                    }}
                    className="w-32 rounded-xl border border-line bg-surface px-3 py-2 text-right text-[15px] font-bold tabular"
                    aria-label="목표 가격"
                  />
                  원
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2.5 px-1 text-[13px] leading-relaxed">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--brand)]" />
              <span>
                <b>(필수) 가격 알림(광고성 정보) 수신에 동의해요.</b> 이 기기로 웹 푸시를 보내며, 밤 9시~아침 8시에는 보내지 않아요. 알림 관리나 알림의 [이 기기 알림 끄기]에서 언제든 끌 수 있어요.
              </span>
            </label>
            <button onClick={save} disabled={!canSave} className="w-full rounded-2xl bg-brand py-3.5 text-[15px] font-bold text-white disabled:opacity-40">
              {busy ? "저장하는 중…" : mine ? "알림 조건 바꾸기" : "알림 받기"}
            </button>
            {mine && (
              <button onClick={remove} disabled={busy} className="w-full rounded-2xl border border-line py-3 text-sm font-bold text-muted">
                이 상품 알림 끄기
              </button>
            )}
          </div>
        )}

        {support === "denied" && loggedIn && (
          <p className="mt-3 text-[13px] text-brand">브라우저 설정에서 이 사이트 알림이 막혀 있어요. 주소창의 자물쇠(사이트 설정)에서 알림을 허용해 주세요.</p>
        )}
        {msg && <p className={`mt-3 rounded-xl px-3 py-2.5 text-[13px] leading-relaxed ${msg.ok ? "bg-mint-soft text-ink" : "bg-brand-soft text-brand"}`}>{msg.text}</p>}
        {loggedIn && loaded && (
          <Link href="/alerts/" className="mt-3 block text-center text-[13px] font-bold text-muted underline">
            내 가격 알림 모두 보기
          </Link>
        )}
      </div>
    </div>
  );
}
