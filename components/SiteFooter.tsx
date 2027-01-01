import Link from "next/link";
import { BUSINESS, LEGAL_LINKS } from "@/lib/business";

// 사업자 정보 공통 푸터 (2027-01-01 P0 · PG 심사·전자상거래 고지용).
// 상호 · 대표자 · 사업자등록번호 · 통신판매업신고번호 · 사업장 소재지 · 이메일 문의를 항상 보여 주고,
// 전화번호는 Vercel 환경변수 NEXT_PUBLIC_BUSINESS_PHONE 이 있을 때만 표시합니다.
// 링크 3개(이용약관 · 개인정보처리방침 · 환불 규정)가 항상 함께 있습니다.

export default function SiteFooter({
  variant = "light",
  className = "",
}: {
  variant?: "light" | "dark";
  className?: string;
}) {
  const phone = (process.env.NEXT_PUBLIC_BUSINESS_PHONE ?? "").trim();
  const dark = variant === "dark";
  const frame = dark
    ? "border-white/10 bg-night text-white/55"
    : "border-line bg-white/70 text-ink/55";
  const link = dark
    ? "text-white/80 hover:text-white"
    : "text-ink/75 hover:text-ink";
  const strong = dark ? "text-white/90" : "text-ink/85";
  const divider = dark ? "text-white/20" : "text-ink/20";

  return (
    <footer
      aria-label="사업자 정보와 약관"
      data-site-footer
      className={`w-full border-t ${frame} ${className}`}
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-6 text-[11.5px] leading-[1.7] tracking-[-0.005em] sm:px-6">
        <nav
          aria-label="약관 및 정책"
          className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] font-bold"
        >
          {LEGAL_LINKS.map((l, i) => (
            <span key={l.href} className="inline-flex items-center gap-2.5">
              {i > 0 && (
                <span aria-hidden className={divider}>
                  |
                </span>
              )}
              <Link href={l.href} className={`${link} underline-offset-2 hover:underline`}>
                {l.label}
              </Link>
            </span>
          ))}
        </nav>

        <div className="flex flex-col gap-0.5">
          <p>
            <span className={`font-bold ${strong}`}>{BUSINESS.companyName}</span>
            <span aria-hidden> · </span>대표자 {BUSINESS.representative}
            <span aria-hidden> · </span>사업자등록번호 {BUSINESS.businessNumber}
            <span aria-hidden> · </span>통신판매업신고번호 {BUSINESS.mailOrderNumber}
          </p>
          <p>사업장 소재지: {BUSINESS.address}</p>
          <p>
            이메일 문의:{" "}
            <a
              href={`mailto:${BUSINESS.email}`}
              className={`font-semibold underline underline-offset-2 ${link}`}
            >
              {BUSINESS.email}
            </a>
            {phone ? (
              <>
                <span aria-hidden> · </span>전화:{" "}
                <a
                  href={`tel:${phone.replace(/[^0-9+]/g, "")}`}
                  className={`font-semibold underline underline-offset-2 ${link}`}
                >
                  {phone}
                </a>
              </>
            ) : null}
          </p>
        </div>

        <p className={`text-[11px] ${dark ? "text-white/35" : "text-ink/40"}`}>
          © {BUSINESS.serviceName} · {BUSINESS.companyName}
        </p>
      </div>
    </footer>
  );
}
