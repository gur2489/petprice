import Link from "next/link";
import { getCategoryProducts, type CategoryKey } from "@/lib/data";

type Tile = { key: string; label: string; href: string | null; icon: React.ReactNode };

const ICON = "h-[30px] w-[30px]";
const bowl = (
  <svg viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M3 11h18a9 9 0 0 1-18 0z" />
    <path d="M8 8c0-1.5 1-2.5 2-2.5M12 8c0-2 1.2-3 2.5-3" />
  </svg>
);
const bone = (
  <svg viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M7 9.5a2.5 2.5 0 1 1 2.5-2.5l5 5a2.5 2.5 0 1 1 2.5 2.5 2.5 2.5 0 1 1-2.5 2.5l-5-5A2.5 2.5 0 1 1 7 9.5z" />
  </svg>
);
const pill = (
  <svg viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-35 12 12)" />
    <path d="M9.7 8.7l4.6 6.6" />
  </svg>
);
const ball = (
  <svg viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
    <circle cx="12" cy="12" r="8" />
    <path d="M4.5 9.5c5 1.5 10 1.5 15 0M4.5 14.5c5-1.5 10-1.5 15 0" />
  </svg>
);

/** 상품이 하나라도 있는 분류만 주소를 연결한다 (간식·용품은 상품이 들어오면 자동으로 열린다) */
const link = (key: string) => (getCategoryProducts(key as CategoryKey).length ? `/c/${key}/` : null);

/** 강아지·고양이 화면 위쪽: 사료·간식·영양제·용품 타일 (시안 A) */
function tiles(species: "dog" | "cat"): Tile[] {
  return [
    { key: `${species}-food`, label: "사료", href: `/c/${species}-food/`, icon: bowl },
    { key: `${species}-treat`, label: "간식", href: link(`${species}-treat`), icon: bone },
    { key: `${species}-supplement`, label: "영양제", href: `/c/${species}-supplement/`, icon: pill },
    { key: `${species}-goods`, label: "용품", href: link(`${species}-goods`), icon: ball },
  ];
}

export function SpeciesTiles({ category, count }: { category: CategoryKey; count: number }) {
  const species = category.startsWith("dog") ? "dog" : "cat";
  const name = species === "dog" ? "강아지" : "고양이";
  const current = tiles(species).find((t) => t.key === category);
  return (
    <div className="px-5 pb-3 pt-5">
      <h1 className="text-[24px] font-black tracking-tight">
        {name}
        <span className="sr-only"> {current?.label}</span>
      </h1>
      <p className="text-[13px] text-muted">
        {current?.label} {count.toLocaleString()}개 상품
      </p>
      <nav aria-label={`${name} 카테고리`} className="mt-3.5 grid grid-cols-4 gap-2">
        {tiles(species).map((t) => {
          const on = t.key === category;
          const cls = `flex flex-col items-center gap-1.5 rounded-[18px] border-2 pb-2.5 pt-3 text-[14px] ${
            on ? "border-brand bg-brand-soft font-black text-ink" : "border-transparent bg-surface-2 font-bold text-ink"
          }`;
          return t.href ? (
            <Link key={t.key} href={t.href} aria-current={on ? "page" : undefined} className={cls}>
              <span className={on ? "text-brand" : "text-muted"}>{t.icon}</span>
              {t.label}
            </Link>
          ) : (
            <span key={t.key} className={`${cls} opacity-55`} aria-disabled="true" title="곧 추가돼요">
              <span className="text-muted">{t.icon}</span>
              <span className="leading-none">
                {t.label}
                <span className="mt-1 block text-[10px] font-semibold text-muted">준비 중</span>
              </span>
            </span>
          );
        })}
      </nav>
    </div>
  );
}
