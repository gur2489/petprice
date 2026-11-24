import Link from "next/link";

/** 페이지 공통 구획: (작은 꼬리표) + 제목(두 줄 가능) + 설명 + 전체보기 */
export function Section({
  title,
  sub,
  eyebrow,
  more,
  children,
  className = "",
}: {
  title: React.ReactNode;
  sub?: React.ReactNode;
  eyebrow?: string;
  more?: { href: string; label?: string };
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={className}>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && <span className="mb-1.5 inline-block rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-extrabold text-brand">{eyebrow}</span>}
          <h2 className="text-[19px] leading-snug font-extrabold tracking-tight">{title}</h2>
          {sub && <p className="mt-0.5 text-[13px] text-muted">{sub}</p>}
        </div>
        {more && (
          <Link href={more.href} className="-my-2 -mr-2 shrink-0 px-2 py-2 text-[13px] text-muted hover:text-ink">
            {more.label ?? "전체보기"}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/** 강조 글자 (제목 안에서 브랜드색) */
export function Em({ children, tone = "text-brand" }: { children: React.ReactNode; tone?: string }) {
  return <span className={tone}>{children}</span>;
}

/** 구획 사이 굵은 회색 띠 */
export function Band() {
  return <div className="h-2.5 bg-surface-2" aria-hidden />;
}

/** 흰 카드 (회색 바탕 위에서만 쓴다) */
export function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-3xl bg-surface shadow-card ${className}`}>{children}</div>;
}

/** 상세 페이지 구획: 위에 굵은 회색 띠로 나눈다 */
export function PanelSection({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="border-t-[10px] border-surface-2 px-5 py-7">
      <h2 className="text-[19px] font-extrabold tracking-tight">{title}</h2>
      {sub && <p className="mt-0.5 text-[13px] leading-snug text-muted">{sub}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/**
 * 비어 있을 때 화면: 귀여운 그림 + 한 줄 설명 + 다음에 할 일 버튼.
 * 그림은 /public/pets 의 동물 그림을 쓴다.
 */
export function EmptyState({
  art,
  title,
  children,
  actions,
}: {
  art: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  actions?: { href: string; label: string; primary?: boolean }[];
}) {
  return (
    <div className="flex flex-col items-center rounded-3xl bg-surface-2 px-6 py-8 text-center">
      <span className="flex h-24 w-24 items-center justify-center rounded-full bg-chip">{art}</span>
      <p className="mt-4 text-[17px] font-extrabold">{title}</p>
      {children && <p className="mt-1 text-[14px] leading-relaxed text-muted">{children}</p>}
      {actions && (
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {actions.map((a) => (
            <Link
              key={a.href}
              href={a.href}
              className={`rounded-full px-4 py-2.5 text-sm font-extrabold ${a.primary !== false ? "bg-brand text-white" : "bg-chip text-ink ring-1 ring-line"}`}
            >
              {a.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
