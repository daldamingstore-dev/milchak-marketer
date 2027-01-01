import Link from "next/link";

// 밀착마케터 전용 미니멀 기하학 SVG 벡터 로고 3안.
// 밀착과외 '책' 로고와 분리된 심볼입니다. 과녁 조준경·곡선 화살표·클립아트 없이
// 단순 도형만으로 '나침반·방향'을 표현합니다.
// 2026-12-20 하이엔드 리뉴얼: 딥 플럼 × 로즈 핑크 × 샴페인 골드 톤으로 「밀착 명함」 쇼룸과 결을 맞췄습니다.
// 2027-01-01 최종 확정한 '1번 M 로고'(public/logo-light.png · logo-dark.png)를 헤더·사이드바에 씁니다.
// 아래 SVG 3안(LogoMark)은 /admin 의 예전 3안 비교용으로만 남겨 두었습니다.

export type LogoVariant = 1 | 2 | 3;

export const LOGO_VARIANTS: {
  id: LogoVariant;
  name: string;
  desc: string;
}[] = [
  {
    id: 1,
    name: "트윈 게이트",
    desc: "둥근 두 기둥이 맞물려 'M'과 나침반 노선을 이룹니다. 신뢰·구조의 인상.",
  },
  {
    id: 2,
    name: "노스포인트 (기본)",
    desc: "45°로 선 다이아몬드 바늘 하나. 가장 단순하고 선명한 방향 심볼.",
  },
  {
    id: 3,
    name: "어센트 빔",
    desc: "오르는 세 막대와 샴페인골드 점. 성장·데이터의 인상.",
  },
];

/** variant 1~3 심볼. size 는 px. 밝은 배경(dark)은 딥 플럼 타일, 어두운 배경(light)은 로즈→골드 타일. */
export function LogoMark({
  variant = 2,
  size = 36,
  tone = "dark",
  className = "",
}: {
  variant?: LogoVariant;
  size?: number;
  /** dark = 밝은 바탕 위 딥 플럼 타일(아이보리 바늘) / light = 딥 플럼 바탕 위 로즈·골드 타일(플럼 바늘) */
  tone?: "dark" | "light";
  className?: string;
}) {
  const tile = tone === "dark" ? "#241236" : "url(#lm-tile-rosegold)";
  const fg = tone === "dark" ? "#FAF6F4" : "#241236";
  const accent = tone === "dark" ? "#E8B89A" : "#8A3358";
  const dot = tone === "dark" ? "#241236" : "#F5BCCB";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      className={className}
      aria-hidden
      role="presentation"
    >
      <defs>
        <linearGradient id="lm-tile-rosegold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F7B9CE" />
          <stop offset="0.55" stopColor="#F2A6BE" />
          <stop offset="1" stopColor="#E8B89A" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill={tile} />
      {tone === "dark" && (
        <rect
          x="0.5"
          y="0.5"
          width="39"
          height="39"
          rx="10.5"
          fill="none"
          stroke="#E8B89A"
          strokeOpacity="0.35"
          strokeWidth="1"
        />
      )}
      {variant === 1 && (
        <g fill="none" stroke={fg} strokeWidth="3" strokeLinecap="round">
          <path d="M10 29V15.5c0-2.5 3.2-3.3 4.6-1.2L20 22l5.4-7.7c1.4-2.1 4.6-1.3 4.6 1.2V29" />
          <circle cx="20" cy="29" r="2.4" fill={accent} stroke="none" />
        </g>
      )}
      {variant === 2 && (
        <g>
          {/* 노스포인트: 위로 선 다이아몬드 바늘 + 짧은 꼬리 + 중심 점 */}
          <path d="M20 6.5 25.2 20 20 24.4 14.8 20Z" fill={fg} />
          <path d="M20 33.5 16.6 25.8 20 27.8 23.4 25.8Z" fill={accent} />
          <circle cx="20" cy="20" r="1.9" fill={dot} />
        </g>
      )}
      {variant === 3 && (
        <g>
          <rect x="10" y="21" width="4.6" height="9" rx="2" fill={fg} opacity="0.55" />
          <rect x="17.7" y="15.5" width="4.6" height="14.5" rx="2" fill={fg} opacity="0.8" />
          <rect x="25.4" y="10" width="4.6" height="20" rx="2" fill={fg} />
          <circle cx="27.7" cy="10" r="3.4" fill={accent} />
        </g>
      )}
    </svg>
  );
}

/** 확정 1번 M 로고 (2027-01-01) — public/logo-light.png(밝은 배경) · public/logo-dark.png(어두운 배경).
 *  tone 은 기존 SVG 심볼과 같은 뜻입니다. dark = 밝은 바탕 위(로즈 타일) / light = 어두운 바탕 위(딥 플럼 타일). */
export function MLogoMark({
  size = 34,
  tone = "dark",
  className = "",
}: {
  size?: number;
  tone?: "dark" | "light";
  className?: string;
}) {
  const src = tone === "light" ? "/logo-dark.png" : "/logo-light.png";
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      width={size}
      height={size}
      alt=""
      aria-hidden
      className={`block shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

/** 헤더·사이드바용 가로 로고 (심볼 + 워드마크) */
export default function BrandLogo({
  href = "/",
  tone = "dark",
  showTagline = true,
  showBadge = true,
  compact = false,
}: {
  href?: string;
  /** (예전 SVG 3안 비교용 — 헤더에는 확정 1번 M 로고를 씁니다) */
  variant?: LogoVariant;
  tone?: "dark" | "light";
  showTagline?: boolean;
  showBadge?: boolean;
  compact?: boolean;
}) {
  return (
    <Link href={href} className="flex min-w-0 items-center gap-2.5">
      <MLogoMark size={compact ? 30 : 34} tone={tone} className="shrink-0" />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="flex items-center gap-1.5">
          <span
            className={`text-[17px] font-extrabold tracking-[-0.025em] whitespace-nowrap ${
              tone === "light" ? "text-white" : "text-ink"
            }`}
          >
            밀착마케터
          </span>
          {!compact && showBadge && (
            <span
              className={`rounded-full px-1.5 py-px text-[10px] font-bold ${
                tone === "light"
                  ? "bg-[#F2A6BE]/15 text-[#F8C4D4] ring-1 ring-[#F2A6BE]/30"
                  : "bg-rose-soft text-rose-strong"
            }`}
            >
              BETA
            </span>
          )}
        </span>
        {showTagline && (
          <span
            className={`text-[11px] ${
              tone === "light" ? "text-white/55" : "text-ink/50"
            }`}
          >
            나 대신 고민하는 마케팅 비서
          </span>
        )}
      </span>
    </Link>
  );
}
