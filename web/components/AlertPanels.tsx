"use client";

// 가격 알림 관리 화면(/alerts/)과 찜 화면의 "모두 알림 받기"
import { useEffect, useState } from "react";
import Link from "next/link";
import { COMMUNITY_ON, loginHref, useMe } from "@/lib/community";
import { consentNotice, removeAlert, saveAlertsBulk, useMyAlerts, type MyAlert } from "@/lib/alerts-client";
import { currentSubscription, disablePush, enablePush, pushSupport, type PushSupport } from "@/lib/push";
import { loadCompareIndex, type CompareRow } from "./CompareBoard";
import { ProductImg } from "./ProductImg";
import { won } from "@/lib/format";
import { IosInstallSteps } from "./IosInstallSteps";
import { IosInstallButton } from "./IosInstallGuide";

const CONSENT = "(필수) 가격 알림(광고성 정보) 수신에 동의해요. 이 기기로 웹 푸시를 보내며, 밤 9시~아침 8시에는 보내지 않아요.";

function useSupport() {
  const [s, setS] = useState<PushSupport | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- 브라우저에서만 알 수 있는 값
  useEffect(() => setS(pushSupport()), []);
  return s;
}

function SupportNote({ support }: { support: PushSupport | null }) {
  if (support === "ios-install")
    return (
      <div className="space-y-1.5 rounded-2xl bg-surface-2 p-3.5 text-[13px] leading-relaxed">
        <p className="font-extrabold">아이폰은 홈 화면에 추가한 앱에서 알림을 켤 수 있어요</p>
        <IosInstallButton className="mt-1" />
        <IosInstallSteps forPush />
      </div>
    );
  if (support === "unsupported")
    return <p className="rounded-2xl bg-surface-2 p-3.5 text-[13px] leading-relaxed">이 브라우저에서는 알림을 받을 수 없어요. 크롬(안드로이드)이나 사파리(아이폰 홈 화면 앱)로 열어 주세요.</p>;
  if (support === "denied") return <p className="rounded-2xl bg-brand-soft p-3.5 text-[13px] leading-relaxed text-brand">브라우저 설정에서 이 사이트 알림이 막혀 있어요. 사이트 설정에서 알림을 허용해 주세요.</p>;
  return null;
}

/** 찜 화면 위: 찜한 상품 모두 "평소보다 싸지면" 알림 받기 */
export function BulkAlertPanel({ ids }: { ids: string[] }) {
  const { me, loaded } = useMe();
  const support = useSupport();
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!COMMUNITY_ON || !loaded || !ids.length) return null;
  if (!me)
    return (
      <div className="rounded-2xl bg-surface-2 p-4 text-[13px] leading-relaxed">
        <a href={loginHref()} className="font-bold text-brand underline">
          카카오 로그인
        </a>
        하면 찜이 계정에 저장되고, 찜한 상품이 싸졌을 때 알림을 받을 수 있어요.
      </div>
    );
  const go = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const p = await enablePush();
      if (!p.ok) return setMsg({ ok: false, text: p.reason });
      const r = await saveAlertsBulk(ids);
      const parts = [`${r.added}개 새로 신청`, r.already ? `${r.already}개는 이미 받는 중` : "", r.full ? `${r.full}개는 한도(100개) 때문에 빠짐` : ""].filter(Boolean);
      setMsg({ ok: true, text: `${parts.join(", ")}. ${consentNotice()}` });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "잠시 후 다시 시도해 주세요" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2.5 rounded-2xl bg-brand-soft p-4">
      <p className="text-[15px] font-extrabold">찜한 {ids.length}개, 싸지면 알려 드릴까요?</p>
      {support === "ok" ? (
        <>
          <label className="flex items-start gap-2 text-[12px] leading-relaxed">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--brand)]" />
            {CONSENT}
          </label>
          <button onClick={go} disabled={!agree || busy} className="w-full rounded-xl bg-brand py-3 text-sm font-bold text-white disabled:opacity-40">
            {busy ? "신청하는 중…" : "모두 '평소보다 싸지면' 알림 받기"}
          </button>
        </>
      ) : (
        <SupportNote support={support} />
      )}
      {msg && <p className={`text-[12px] leading-relaxed ${msg.ok ? "text-ink" : "text-brand"}`}>{msg.text}</p>}
      <Link href="/alerts/" className="block text-[12px] font-bold text-muted underline">
        내 가격 알림 관리
      </Link>
    </div>
  );
}

function condText(a: MyAlert) {
  return [a.low ? "평소보다 싸지면" : "", a.target ? `${won(a.target)} 이하가 되면` : ""].filter(Boolean).join(" · ");
}

/** /alerts/ 가격 알림 관리 */
export function AlertsManager() {
  const { me, loaded: meLoaded } = useMe();
  const { alerts, loaded, devices } = useMyAlerts(!!me);
  const support = useSupport();
  const [index, setIndex] = useState<Record<string, CompareRow> | null>(null);
  const [subscribed, setSubscribed] = useState<boolean | null>(null);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (alerts.length) loadCompareIndex().then(setIndex);
  }, [alerts.length]);
  useEffect(() => {
    if (support === "ok") currentSubscription().then((s) => setSubscribed(!!s));
  }, [support]);

  if (!COMMUNITY_ON) return <p className="py-10 text-center text-sm text-muted">가격 알림을 준비하고 있어요.</p>;
  if (!meLoaded) return <p className="py-10 text-center text-sm text-muted">불러오는 중…</p>;

  const device = (
    <section className="space-y-2.5 rounded-2xl bg-surface p-4 ring-1 ring-line">
      <div className="flex items-center gap-2">
        <h2 className="text-[15px] font-extrabold">이 기기 알림</h2>
        {support === "ok" && subscribed !== null && (
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${subscribed ? "bg-mint-soft text-mint" : "bg-surface-2 text-muted"}`}>{subscribed ? "켜짐" : "꺼짐"}</span>
        )}
      </div>
      {support !== "ok" ? (
        <SupportNote support={support} />
      ) : subscribed ? (
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await disablePush();
            setSubscribed(false);
            setBusy(false);
            setMsg("이 기기 알림을 껐어요. 신청한 상품 목록은 남아 있어 다른 기기나 나중에 다시 켤 수 있어요.");
          }}
          className="w-full rounded-xl border border-line py-3 text-sm font-bold"
        >
          이 기기 알림 끄기
        </button>
      ) : me ? (
        <>
          <label className="flex items-start gap-2 text-[12px] leading-relaxed">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--brand)]" />
            {CONSENT}
          </label>
          <button
            disabled={!agree || busy}
            onClick={async () => {
              setBusy(true);
              const r = await enablePush();
              setBusy(false);
              if (r.ok) {
                setSubscribed(true);
                setMsg(consentNotice());
              } else setMsg(r.reason);
            }}
            className="w-full rounded-xl bg-brand py-3 text-sm font-bold text-white disabled:opacity-40"
          >
            이 기기로 알림 받기
          </button>
        </>
      ) : (
        <p className="text-[13px] text-muted">알림을 켜려면 로그인해 주세요.</p>
      )}
      {msg && <p className="text-[12px] leading-relaxed">{msg}</p>}
    </section>
  );

  if (!me)
    return (
      <div className="space-y-4">
        <div className="rounded-2xl bg-surface-2 p-5 text-center text-sm leading-relaxed">
          가격 알림은 카카오 로그인 후 쓸 수 있어요.
          <a href={loginHref()} className="mt-3 block rounded-2xl bg-[#FEE500] py-3 font-bold text-[#191919]">
            카카오로 로그인
          </a>
        </div>
        {device}
      </div>
    );

  return (
    <div className="space-y-4">
      {device}
      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-[15px] font-extrabold">신청한 상품 {alerts.length}개</h2>
          {alerts.length > 0 && (
            <button
              onClick={async () => {
                if (!confirm("모든 가격 알림을 끌까요?")) return;
                await removeAlert("all");
              }}
              className="text-xs font-bold text-muted underline"
            >
              모두 끄기
            </button>
          )}
        </div>
        {!loaded ? (
          <p className="py-8 text-center text-sm text-muted">불러오는 중…</p>
        ) : !alerts.length ? (
          <p className="rounded-2xl bg-surface-2 p-5 text-center text-sm text-muted">
            아직 신청한 가격 알림이 없어요. 상품 페이지 아래 🔔 <b>가격 알림</b>을 눌러 신청하세요.
          </p>
        ) : (
          <ul className="divide-y divide-line rounded-2xl bg-surface ring-1 ring-line">
            {alerts.map((a) => {
              const r = index?.[a.productId];
              return (
                <li key={a.productId} className="flex items-center gap-3 p-3">
                  <Link href={`/p/${a.productId}/`} className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white ring-1 ring-line">{r?.image && <ProductImg src={r.image} size="sm" className="h-full w-full" />}</div>
                    <div className="min-w-0">
                      <p className="line-clamp-1 text-[13px] font-bold">{r?.name ?? a.name ?? (index ? "상품 보기" : "…")}</p>
                      <p className="text-[12px] text-brand">{condText(a)}</p>
                      {a.lastSentAt && (
                        <p className="text-[11px] text-muted">
                          마지막 알림 {a.lastSentAt.slice(5, 10).replace("-", "월 ")}일{a.lastSentPrice ? ` · ${won(a.lastSentPrice)}` : ""}
                        </p>
                      )}
                    </div>
                  </Link>
                  <button onClick={() => removeAlert(a.productId)} className="shrink-0 rounded-full px-3 py-1.5 text-xs font-bold text-muted ring-1 ring-line">
                    끄기
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {devices === 0 && alerts.length > 0 && <p className="mt-2 text-[12px] text-brand">알림을 받을 기기가 없어요. 위에서 이 기기 알림을 켜 주세요.</p>}
      </section>
      <section className="space-y-1 rounded-2xl bg-surface-2 p-4 text-[12px] leading-relaxed text-muted">
        <p>· 하루 두 번(낮 12시, 저녁 7시쯤) 쿠팡 가격 기록을 보고 알려 드려요. 밤 9시~아침 8시에는 보내지 않아요.</p>
        <p>· &lsquo;평소보다 싸지면&rsquo;은 가격 기록이 7일 넘게 쌓이고 평균보다 3% 넘게 쌀 때예요. 판매자가 바뀐 직후의 가격 차이는 할인으로 보지 않아요.</p>
        <p>· 같은 상품은 7일에 한 번까지만 알려 드리고, 그 사이 더 내려가면 다시 알려 드려요.</p>
        <p>· 알림을 누르면 멍냥밥 상품 페이지로 가요. 쿠팡 가격은 수시로 바뀌어 알림 때와 다를 수 있어요.</p>
      </section>
    </div>
  );
}
