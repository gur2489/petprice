import type { Metadata } from "next";
import Link from "next/link";
import { COLLECTIONS, collectionItems, type Collection } from "@/lib/collections";
import { DogFace, CatFace } from "@/components/CuteIcons";

export const metadata: Metadata = {
  title: "조건별 사료 순위",
  description: "단백질 높은 사료, 탄수화물 낮은 사료, 그레인프리, 닭 없는 사료 등 조건별로 강아지·고양이 사료를 수분 제외 기준으로 모았어요.",
  alternates: { canonical: "/best/" },
};

const TONES = ["bg-brand-soft", "bg-lilac-soft", "bg-sky-soft", "bg-mint-soft", "bg-butter-soft"];

function Group({ title, icon, list }: { title: string; icon: React.ReactNode; list: Collection[] }) {
  return (
    <section>
      <h2 className="flex items-center gap-2 text-[19px] font-extrabold">
        {icon}
        {title}
      </h2>
      <ul className="mt-3 grid grid-cols-2 gap-2">
        {list.map((c, i) => {
          const n = collectionItems(c).length;
          return (
            <li key={c.slug}>
              <Link href={`/best/${c.slug}/`} className={`flex h-full flex-col justify-between rounded-2xl p-4 ${TONES[i % TONES.length]}`}>
                <b className="text-[15px] leading-snug">{c.title.replace(/ \(.+\)$/, "")}</b>
                <span className="mt-2 text-xs font-semibold text-muted">{n ? `${n}개 ›` : "준비 중"}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function BestIndex() {
  return (
    <div className="min-h-full space-y-8 px-5 py-6">
      <div>
        <h1 className="text-[26px] font-black tracking-tight">조건별 사료 순위</h1>
        <p className="mt-1 text-sm text-muted">찾는 조건을 고르면 수분을 뺀 같은 기준으로 순위를 보여 드려요.</p>
      </div>
      <Group title="강아지" icon={<DogFace className="h-7 w-7" />} list={COLLECTIONS.filter((c) => c.species === "dog")} />
      <Group title="고양이" icon={<CatFace className="h-7 w-7" />} list={COLLECTIONS.filter((c) => c.species === "cat")} />
    </div>
  );
}
