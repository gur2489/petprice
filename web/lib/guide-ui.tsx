// 가이드 글에서 쓰는 공통 모양 (문단, 소제목, 상자, 표)

export const P = ({ children }: { children: React.ReactNode }) => <p className="leading-relaxed">{children}</p>;
export const H = ({ children }: { children: React.ReactNode }) => <h2 className="pt-2 text-lg font-extrabold">{children}</h2>;
export const Box = ({ children }: { children: React.ReactNode }) => <div className="rounded-2xl bg-surface-2 p-4 text-sm leading-relaxed">{children}</div>;
export const UL = ({ children }: { children: React.ReactNode }) => <ul className="list-disc space-y-1 pl-5 leading-relaxed">{children}</ul>;

/** 머리글 한 줄 + 본문 여러 줄 표. 첫 칸은 왼쪽, 나머지는 오른쪽 정렬 */
export function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm tabular">
        <thead>
          <tr className="border-b border-line text-muted">
            {head.map((h, i) => (
              <th key={i} className={`py-2 font-bold ${i ? "text-right" : "text-left"}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line/60">
              {r.map((c, j) => (
                <td key={j} className={`py-2 ${j ? "text-right" : "text-left font-bold"}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
