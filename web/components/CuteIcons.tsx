// 색칠된 귀여운 아이콘 (메뉴 타일·마이펫용). 선 아이콘(Icons.tsx)과 달리 고유 색을 쓴다. 모두 48x48.
type P = { className?: string };
const svg = (className = "h-11 w-11") => ({ className, viewBox: "0 0 48 48", "aria-hidden": true as const });

const INK = "#2b2420";
const BLUSH = "#ff9aa2";

/** 강아지 얼굴: 늘어진 귀, 눈 하이라이트, 혀, 볼터치 */
export const DogFace = ({ className }: P) => (
  <svg {...svg(className)}>
    <ellipse cx="11" cy="21" rx="6.5" ry="11.5" transform="rotate(18 11 21)" fill="#c27a45" />
    <ellipse cx="37" cy="21" rx="6.5" ry="11.5" transform="rotate(-18 37 21)" fill="#c27a45" />
    <circle cx="24" cy="26" r="15" fill="#f6c590" />
    <ellipse cx="30.5" cy="22.5" rx="4.6" ry="4" fill="#e0a36a" />
    <ellipse cx="24" cy="32" rx="8.2" ry="6.2" fill="#fff3e3" />
    <circle cx="18" cy="24" r="2.6" fill={INK} />
    <circle cx="30" cy="24" r="2.6" fill={INK} />
    <circle cx="18.9" cy="23.1" r="0.95" fill="#fff" />
    <circle cx="30.9" cy="23.1" r="0.95" fill="#fff" />
    <ellipse cx="24" cy="29.4" rx="2.7" ry="2" fill={INK} />
    <ellipse cx="24" cy="35.2" rx="1.7" ry="2" fill="#ff7f8c" />
    <path d="M24 31.3v1.8m0 0c-.9 1.4-2.6 1.6-3.7.6m3.7-.6c.9 1.4 2.6 1.6 3.7.6" stroke={INK} strokeWidth="1.2" strokeLinecap="round" fill="none" />
    <ellipse cx="14.2" cy="30.2" rx="2.4" ry="1.5" fill={BLUSH} opacity=".6" />
    <ellipse cx="33.8" cy="30.2" rx="2.4" ry="1.5" fill={BLUSH} opacity=".6" />
  </svg>
);

/** 고양이 얼굴: 뾰족 귀(안쪽 분홍), 이마 줄무늬, 수염, 볼터치 */
export const CatFace = ({ className }: P) => (
  <svg {...svg(className)}>
    <path d="M9 24 11.5 6.5 22 15Z" fill="#b9b0cf" strokeLinejoin="round" />
    <path d="M39 24 36.5 6.5 26 15Z" fill="#b9b0cf" strokeLinejoin="round" />
    <path d="M12.6 17.5 13.8 10.6 18.6 14.4Z" fill="#ffb3bd" />
    <path d="M35.4 17.5 34.2 10.6 29.4 14.4Z" fill="#ffb3bd" />
    <ellipse cx="24" cy="27.5" rx="16" ry="14" fill="#d4cde3" />
    <path d="M24 14.5v3.8M20.3 15.2l.8 3.3M27.7 15.2l-.8 3.3" stroke="#a69cc2" strokeWidth="1.8" strokeLinecap="round" />
    <ellipse cx="17.6" cy="26.5" rx="2.4" ry="2.9" fill={INK} />
    <ellipse cx="30.4" cy="26.5" rx="2.4" ry="2.9" fill={INK} />
    <circle cx="18.5" cy="25.4" r="0.95" fill="#fff" />
    <circle cx="31.3" cy="25.4" r="0.95" fill="#fff" />
    <path d="M22.3 30.4h3.4L24 32.2Z" fill="#ff8a94" strokeLinejoin="round" />
    <path d="M24 32.2v.6m0 0c-.8 1.3-2.4 1.5-3.4.6m3.4-.6c.8 1.3 2.4 1.5 3.4.6" stroke={INK} strokeWidth="1.2" strokeLinecap="round" fill="none" />
    <path d="M12.5 31.2 5.5 30m7 3.4-6.6 1.8M35.5 31.2l7-1.2m-7 3.4 6.6 1.8" stroke="#8f86a8" strokeWidth="1" strokeLinecap="round" />
    <ellipse cx="13.6" cy="31.6" rx="2.3" ry="1.4" fill={BLUSH} opacity=".6" />
    <ellipse cx="34.4" cy="31.6" rx="2.3" ry="1.4" fill={BLUSH} opacity=".6" />
  </svg>
);

/** 사료 그릇 */
export const KibbleBowl = ({ className }: P) => (
  <svg {...svg(className)}>
    <circle cx="17" cy="20" r="4" fill="#c27a45" />
    <circle cx="24.5" cy="17.5" r="4.2" fill="#d98c52" />
    <circle cx="31.5" cy="20.5" r="3.8" fill="#c27a45" />
    <circle cx="23" cy="21.5" r="3.4" fill="#b06a38" />
    <path d="M7 23h34c0 8.3-7.6 15-17 15S7 31.3 7 23Z" fill="#ff6b3d" />
    <rect x="5" y="21" width="38" height="4.5" rx="2.25" fill="#ff8f6a" />
    <path d="M18 30.5c1.6 1.6 4 2.4 6 2.4s4.4-.8 6-2.4" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" opacity=".85" />
  </svg>
);

/** 영양제 캡슐 */
export const Capsule = ({ className }: P) => (
  <svg {...svg(className)}>
    <g transform="rotate(-40 22 24)">
      <path d="M22 15h-8a9 9 0 0 0 0 18h8Z" fill="#f2b33a" />
      <path d="M22 15h8a9 9 0 0 1 0 18h-8Z" fill="#fff" stroke="#f2b33a" strokeWidth="2" />
      <path d="M10 20.5c.8-1.6 2.3-2.6 4-2.8" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" opacity=".8" />
    </g>
    <circle cx="36" cy="35" r="6" fill="#ff8a94" />
    <path d="M33 35h6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

/** 고단백: 고기(닭다리) */
export const Meat = ({ className }: P) => (
  <svg {...svg(className)}>
    <path d="M29 26.5 37.5 35" stroke="#f3e8dc" strokeWidth="5" strokeLinecap="round" />
    <circle cx="38.5" cy="33.2" r="3.2" fill="#f3e8dc" />
    <circle cx="35.6" cy="37.4" r="3.2" fill="#f3e8dc" />
    <path d="M10.5 22.5C9 14.6 15.4 8 23.2 9.3c7.9 1.3 11.4 10.9 6.3 17-4.7 5.6-14.8 5.4-19-3.8Z" fill="#e8623a" />
    <path d="M14.5 17.5c1.2-3 4.2-4.7 7.4-4.3" stroke="#ffb08f" strokeWidth="2.4" strokeLinecap="round" fill="none" />
  </svg>
);

/** 저지방: 깃털 */
export const Feather = ({ className }: P) => (
  <svg {...svg(className)}>
    <path d="M38 8C23 9 12 18 11.5 33.5L14 36c15-.5 24.5-11.5 24-28Z" fill="#5b95f0" />
    <path d="M38 8 25.5 20.5m-3 7L10 40" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    <path d="M30 16l-7 .5M26 23l-8 .5" stroke="#cfe0fc" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

/** 저탄수: 곡물 이삭 + 내려가는 화살표 */
export const GrainDown = ({ className }: P) => (
  <svg {...svg(className)}>
    <path d="M19 41V14" stroke="#c99a3a" strokeWidth="2.4" strokeLinecap="round" />
    {[14, 21, 28].map((y) => (
      <g key={y}>
        <ellipse cx="14.5" cy={y + 2} rx="3.2" ry="5" transform={`rotate(-30 14.5 ${y + 2})`} fill="#e9b949" />
        <ellipse cx="23.5" cy={y + 2} rx="3.2" ry="5" transform={`rotate(30 23.5 ${y + 2})`} fill="#e9b949" />
      </g>
    ))}
    <ellipse cx="19" cy="9.5" rx="3" ry="5" fill="#e9b949" />
    <circle cx="35" cy="31" r="8.5" fill="#8b6fe8" />
    <path d="M35 26.5v8.5m-3.6-3.6L35 35l3.6-3.6" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);

/** 그레인프리: 잎 두 장 */
export const Leaves = ({ className }: P) => (
  <svg {...svg(className)}>
    <path d="M23 40C10 38 6 26 9 12c12 1 18 10 14 28Z" fill="#3cc0a8" />
    <path d="M25 40c12-1 17-10 15-22-10 .5-16 9-15 22Z" fill="#12a594" />
    <path d="M22.5 39C19 31 15 23 10.5 14.5M25.5 39c3-6.5 7-13 13.5-19" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" fill="none" opacity=".85" />
  </svg>
);

/** 랭킹: 트로피 */
export const Trophy = ({ className }: P) => (
  <svg {...svg(className)}>
    <path d="M14 11H8.5a6.5 6.5 0 0 0 7 7.5M34 11h5.5a6.5 6.5 0 0 1-7 7.5" stroke="#e9a524" strokeWidth="3" fill="none" strokeLinecap="round" />
    <path d="M13 8h22v9a11 11 0 0 1-22 0Z" fill="#f7c23c" />
    <rect x="21" y="27" width="6" height="6" fill="#e9a524" />
    <rect x="14" y="33" width="20" height="7" rx="2.5" fill="#c98a1a" />
    <path d="m24 11.5 1.7 3.4 3.7.5-2.7 2.6.7 3.7-3.4-1.8-3.4 1.8.7-3.7-2.7-2.6 3.7-.5Z" fill="#fff" />
  </svg>
);

/** 가이드: 펼친 책 */
export const OpenBook = ({ className }: P) => (
  <svg {...svg(className)}>
    <path d="M24 13c-5-3.6-11.5-4-17-2.7V37c5.5-1.3 12-.9 17 2.7Z" fill="#12a594" />
    <path d="M24 13c5-3.6 11.5-4 17-2.7V37c-5.5-1.3-12-.9-17 2.7Z" fill="#3cc0a8" />
    <path d="M24 15.5c-4.2-2.8-9.4-3.2-14-2.3v20.9c4.6-.9 9.8-.5 14 2.3Z" fill="#fff" />
    <path d="M24 15.5c4.2-2.8 9.4-3.2 14-2.3v20.9c-4.6-.9-9.8-.5-14 2.3Z" fill="#f2fbf9" />
    <path d="M13 19.5c2.8-.4 5.6 0 8 1M13 24.5c2.8-.4 5.6 0 8 1M27 20.5c2.4-1 5.2-1.4 8-1M27 25.5c2.4-1 5.2-1.4 8-1" stroke="#9adfd2" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);
