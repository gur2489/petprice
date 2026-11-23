/**
 * 원 안의 숫자(또는 짧은 영문). 글자 상자 대신 '숫자 글자의 실제 높이' 기준으로 가운데에 둔다.
 * Pretendard 숫자는 기준선 위로 글자 크기의 72%까지 올라가므로, 기준선을 (중심 + 0.36 × 글자 크기)에 놓으면 정확히 가운데가 된다.
 * (CSS 플렉스 가운데 정렬은 글자 상자를 맞추기 때문에 숫자가 아래로 처져 보인다)
 */
const DIGIT_HALF = 0.36;

export function NumBadge({
  n,
  size = 20,
  bg,
  fg = "#fff",
  fontSize,
  className = "",
  label,
}: {
  n: number | string;
  size?: number;
  /** 원 색 (CSS 색 또는 var(--…)) */
  bg: string;
  fg?: string;
  fontSize?: number;
  className?: string;
  /** 읽어 줄 이름 (없으면 장식으로 숨김) */
  label?: string;
}) {
  const fs = fontSize ?? Math.round(size * 0.56);
  const c = size / 2;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={`shrink-0 ${className}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <circle cx={c} cy={c} r={c} style={{ fill: bg }} />
      <text x={c} y={c + fs * DIGIT_HALF} textAnchor="middle" fontSize={fs} fontWeight={900} style={{ fill: fg }}>
        {n}
      </text>
    </svg>
  );
}
