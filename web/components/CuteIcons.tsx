// 색칠된 귀여운 아이콘 (메뉴 타일·마이펫용). 선 아이콘(Icons.tsx)과 달리 고유 색을 쓴다. 모두 48x48.
type P = { className?: string };
const svg = (className = "h-11 w-11") => ({ className, viewBox: "0 0 48 48", "aria-hidden": true as const });

// 반려동물 그림: 이라스토야(いらすとや, https://www.irasutoya.com/) 일러스트.
// 상업 이용은 사이트 전체에서 20장까지 무료라서, public/pets/ 에 넣는 장 수를 20장 안쪽으로 유지한다.
// 현재 6장: 이 파일의 4장 + PC 배경 장식(PageDecor.tsx)의 닥스훈트·검은 고양이 2장.
const petImg = (src: string, className = "h-11 w-11") => (
  // eslint-disable-next-line @next/next/no-img-element -- 정적 사이트라 작은 그림을 그대로 쓴다
  <img src={src} alt="" aria-hidden className={`${className} object-contain`} draggable={false} />
);

/** 강아지 대표 그림: 포메라니안 */
export const DogFace = ({ className }: P) => petImg("/pets/dog-pomeranian.webp", className);

/** 고양이 대표 그림: 식빵 굽는 고양이 */
export const CatFace = ({ className }: P) => petImg("/pets/cat-loaf.webp", className);

/** 사모예드: 마이펫 등록 안내·빈 화면용 */
export const DogSamoyed = ({ className }: P) => petImg("/pets/dog-samoyed.webp", className);

/** 코리안 숏헤어(치즈): 빈 화면용 */
export const CatCheese = ({ className }: P) => petImg("/pets/cat-cheese.webp", className);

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

/** 고단백: 고기(닭다리). 연한 타일 위에서도 뼈가 보이도록 뼈에 갈색 테두리를 두른다 */
export const Meat = ({ className }: P) => (
  <svg {...svg(className)}>
    {/* 뼈: 테두리(갈색)를 먼저 굵게 그리고 그 위에 흰 뼈 */}
    <g fill="#b98a62">
      <path d="M25 25 37 37" stroke="#b98a62" strokeWidth="7.6" strokeLinecap="round" />
      <circle cx="39.6" cy="35" r="4.6" />
      <circle cx="35" cy="39.6" r="4.6" />
    </g>
    <g fill="#fff">
      <path d="M25 25 37 37" stroke="#fff" strokeWidth="4.4" strokeLinecap="round" />
      <circle cx="39.6" cy="35" r="3" />
      <circle cx="35" cy="39.6" r="3" />
    </g>
    {/* 살: 노릇한 튀김색 + 아래쪽 그늘 + 윗쪽 반짝임 */}
    <path d="M8.6 21.6C7.2 12.6 14.6 5.6 23.4 7.4c8.6 1.8 12.2 12.2 6.4 18.6-5.6 6.2-17.2 5.8-21.2-4.4Z" fill="#e9893b" stroke="#b9612a" strokeWidth="1.6" />
    <path d="M10.4 24c4.6 5.6 13.6 6 18.6.6" stroke="#c96d2e" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    <path d="M13.2 16.4c1.2-3.4 4.6-5.4 8.2-4.8" stroke="#ffd29e" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    <circle cx="25.6" cy="13.6" r="1.3" fill="#ffd29e" />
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

/** 급여량 계산: 주방 저울 위 사료 */
export const Scale = ({ className }: P) => (
  <svg {...svg(className)}>
    <circle cx="19" cy="13.5" r="3.6" fill="#c27a45" />
    <circle cx="25.5" cy="11.5" r="3.8" fill="#d98c52" />
    <circle cx="31" cy="14" r="3.4" fill="#c27a45" />
    <path d="M12 16h24l-2.5 5h-19Z" fill="#7c5ce0" />
    <rect x="8" y="21" width="32" height="19" rx="6" fill="#a48ef0" />
    <circle cx="24" cy="30.5" r="6.2" fill="#fff" />
    <path d="M24 30.5l3-3.2" stroke="#7c5ce0" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="24" cy="30.5" r="1.4" fill="#7c5ce0" />
  </svg>
);

/** 간식: 뼈다귀 비스킷 */
export const BoneTreat = ({ className }: P) => (
  <svg {...svg(className)}>
    <g transform="rotate(-30 24 24)">
      <circle cx="11" cy="19.5" r="5.2" fill="#d99a5b" />
      <circle cx="11" cy="28.5" r="5.2" fill="#d99a5b" />
      <circle cx="37" cy="19.5" r="5.2" fill="#d99a5b" />
      <circle cx="37" cy="28.5" r="5.2" fill="#d99a5b" />
      <rect x="11" y="18" width="26" height="12" rx="4" fill="#e8b27a" />
      <path d="M17 22.5h3M24 25.5h3M30 22.5h2" stroke="#c27a45" strokeWidth="1.8" strokeLinecap="round" />
    </g>
    <circle cx="38" cy="38" r="3.2" fill="#ff8a94" />
  </svg>
);

/** 용품: 공 장난감 */
export const ToyBall = ({ className }: P) => (
  <svg {...svg(className)}>
    <circle cx="24" cy="25" r="14" fill="#2f7fd8" />
    <path d="M11.5 19c7.5 3.2 17.5 3.2 25 0M11.5 31c7.5-3.2 17.5-3.2 25 0" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    <circle cx="18.5" cy="17.5" r="2.4" fill="#fff" opacity=".55" />
    <path d="M36 9.5l1.2 2.6 2.8.4-2 2 .5 2.8-2.5-1.3-2.5 1.3.5-2.8-2-2 2.8-.4Z" fill="#f2b33a" />
  </svg>
);
