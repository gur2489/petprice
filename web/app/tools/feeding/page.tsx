import type { Metadata } from "next";
import Link from "next/link";
import { FeedingClient } from "./FeedingClient";

export const metadata: Metadata = {
  title: "강아지·고양이 사료 급여량 계산기",
  description: "몸무게, 나이, 중성화, 체형, 활동량과 사료 칼로리로 우리 아이 하루 사료 급여량(g)을 계산해요. 한 번에 줄 양까지 바로 알려 드려요.",
  alternates: { canonical: "/tools/feeding/" },
};

export default function FeedingPage() {
  return (
    <div className="min-h-full px-5 py-6">
      <h1 className="text-[26px] font-black tracking-tight">사료 급여량 계산기</h1>
      <p className="mt-1 text-sm text-muted">몸무게와 사료 칼로리로 하루에 몇 g 줄지 계산해요.</p>

      <div className="mt-4">
        <FeedingClient />
      </div>

      {/* 계산 방법 (검색으로 들어온 사람을 위한 설명) */}
      <section className="mt-10 space-y-3 text-[14px] leading-relaxed">
        <h2 className="text-[19px] font-extrabold">이렇게 계산해요</h2>
        <p>
          먼저 쉬고 있을 때 필요한 열량(RER)을 구해요. <b>RER = 70 × 몸무게(kg)<sup>0.75</sup></b> 예요. 여기에 나이와 생활에 맞는 계수를 곱해 하루 필요 열량(MER)을 정해요.
        </p>
        <div className="overflow-hidden rounded-2xl ring-1 ring-line">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-surface-2 text-muted">
              <tr>
                <th className="px-3 py-2 font-bold">상태</th>
                <th className="px-3 py-2 font-bold">강아지</th>
                <th className="px-3 py-2 font-bold">고양이</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line tabular">
              {[
                ["어린 아이 (4개월 미만)", "× 3.0", "× 2.5"],
                ["어린 아이 (4~12개월)", "× 2.0", "× 2.5"],
                ["성견·성묘 (중성화)", "× 1.6", "× 1.2"],
                ["성견·성묘 (중성화 안 함)", "× 1.8", "× 1.4"],
                ["시니어", "× 1.4", "× 1.1"],
                ["체중 감량이 필요할 때", "× 1.2 이하", "× 1.0 이하"],
              ].map(([a, b, c]) => (
                <tr key={a}>
                  <td className="px-3 py-2">{a}</td>
                  <td className="px-3 py-2">{b}</td>
                  <td className="px-3 py-2">{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          마지막으로 <b>하루 급여량(g) = 하루 필요 열량 ÷ 사료 칼로리(kcal/kg) × 1000</b> 으로 바꿔요. 같은 아이라도 칼로리가 높은 사료는 적게, 낮은 사료는 많이 줘야 해요.
        </p>
        <p className="rounded-2xl bg-surface-2 p-4 text-[13px] text-muted">
          계산값은 시작점이에요. 아이마다 대사량이 달라서 실제로는 ±20% 정도 차이가 날 수 있어요. 질병이 있거나 처방식을 먹는다면 수의사 안내를 따르세요.
        </p>
        <p>
          <Link href="/guide/feeding-amount/" className="font-bold text-brand">
            급여량 계산 가이드 자세히 보기 ›
          </Link>
        </p>
      </section>
    </div>
  );
}
