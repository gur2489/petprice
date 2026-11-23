// 사이트에서 쓰는 선 아이콘 (이모지 대신). 모두 24x24, currentColor.
type P = { className?: string };
const base = (className = "h-6 w-6") => ({
  className,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

export const DogIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M5 8.5C3.6 7.2 3.4 4.6 5 4s3.6 1.3 4 2.6M19 8.5c1.4-1.3 1.6-3.9 0-4.5s-3.6 1.3-4 2.6" />
    <path d="M6 10a6 6 0 0 1 12 0v3.5a6 6 0 0 1-12 0z" />
    <circle cx="9.7" cy="11" r=".7" fill="currentColor" />
    <circle cx="14.3" cy="11" r=".7" fill="currentColor" />
    <path d="M10.8 14.2h2.4L12 15.4z" fill="currentColor" />
  </svg>
);

export const CatIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M5 3.5 8.5 8M19 3.5 15.5 8" />
    <path d="M5 3.5V12a7 7 0 0 0 14 0V3.5" />
    <circle cx="9.5" cy="12" r=".7" fill="currentColor" />
    <circle cx="14.5" cy="12" r=".7" fill="currentColor" />
    <path d="M12 14v1.2M9 16.5l-3 .5M15 16.5l3 .5" />
  </svg>
);

export const BowlIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M3 12h18a9 9 0 0 1-18 0z" />
    <path d="M8 12c0-2 1-3 2-3s1.4 1 2 1 1-1 2-1 2 1 2 3" />
  </svg>
);

export const PillIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <rect x="3.5" y="8.5" width="17" height="7" rx="3.5" transform="rotate(-35 12 12)" />
    <path d="m9.3 8.2 5.4 7.6" />
  </svg>
);

export const CompareIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <rect x="3" y="4" width="7" height="16" rx="1.5" />
    <rect x="14" y="4" width="7" height="16" rx="1.5" />
    <path d="M5.5 9h2m-2 4h2m9-4h2m-2 4h2" />
  </svg>
);

export const ListIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <circle cx="4.5" cy="6" r="1" fill="currentColor" />
    <circle cx="4.5" cy="12" r="1" fill="currentColor" />
    <circle cx="4.5" cy="18" r="1" fill="currentColor" />
  </svg>
);

export const ChartIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M4 19V5M4 19h16" />
    <path d="m7 15 4-4 3 2 5-6" />
  </svg>
);

export const DropIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5z" />
  </svg>
);

export const BellIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
    <path d="M10 20.5a2 2 0 0 0 4 0" />
  </svg>
);

export const ProteinIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M15.5 4.5c2.5 0 4 1.5 4 4 0 3.5-4.5 5-7 7.5S9 20 6.5 19.5 3.5 16.5 5 14.5s4-2.5 5.5-5 2.5-5 5-5z" />
    <circle cx="15.5" cy="8.5" r="1.3" />
  </svg>
);

export const LeafIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M5 19c0-8 5-13 14-14-.5 9-5.5 14-14 14z" />
    <path d="M5 19 13 11" />
  </svg>
);

export const FeatherIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M20 4c-7 0-12 4-13 13l-2 3" />
    <path d="M20 4c0 7-4 12-13 13M9 13h6" />
  </svg>
);

export const SpeedIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M4 16a8 8 0 1 1 16 0" />
    <path d="m12 16 4-5" />
  </svg>
);

export const TrophyIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M8 21h8M12 17v4" />
    <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
    <path d="M7 6H4a3 3 0 0 0 3 4m10-4h3a3 3 0 0 1-3 4" />
  </svg>
);

export const BookIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M12 6.5C10 5 7 4.5 3.5 5v13.5C7 18 10 18.5 12 20c2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5Z" />
    <path d="M12 6.5V20" />
  </svg>
);

export const PawIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <ellipse cx="12" cy="15.5" rx="4.2" ry="3.6" />
    <circle cx="6.5" cy="10.5" r="1.7" />
    <circle cx="9.6" cy="6.6" r="1.7" />
    <circle cx="14.4" cy="6.6" r="1.7" />
    <circle cx="17.5" cy="10.5" r="1.7" />
  </svg>
);
