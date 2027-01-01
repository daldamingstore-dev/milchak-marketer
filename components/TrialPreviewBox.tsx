// 「7일 먼저 써 보기」 버튼 바로 위 4줄 미리보기 (2027-01-01 추가)
// 왜 눌러야 하는지(7일 동안 열리는 것)를 버튼 전에 한눈에 보여 줍니다.
// 무료 진단 결과 화면의 두 전환 카드(비회원 결과 · 결과 맨 아래 전환 카드)에서 같이 씁니다.

const TRIAL_PREVIEW: { no: string; main: string; sub?: string }[] = [
  {
    no: "①",
    main: "내 가게 심층 진단 23문항 + 비즈니스 DNA 완성",
    sub: "돈·시간·에너지 점검까지",
  },
  {
    no: "②",
    main: "사진 1장 → 업종별 맞춤 디자인 3안 · 5대 채널 자동 제작",
  },
  {
    no: "③",
    main: "캡처 1장 → 성과 수치 · 피드백 PDF 받아보기",
  },
  {
    no: "④",
    main: "다음 전략 재설계 루프 ↻",
    sub: "내 가게 기록이 쌓여 수치화되고, 진짜 성장의 발판이 됩니다",
  },
];

export default function TrialPreviewBox({ className = "" }: { className?: string }) {
  return (
    <div
      aria-label="7일 무료 체험에서 바로 열리는 것"
      className={`rounded-2xl border border-[#F2A6BE]/30 bg-[#F2A6BE]/[0.08] px-3.5 py-3 text-left ${className}`}
    >
      <p className="text-[12.5px] leading-snug font-extrabold tracking-[-0.01em] text-[#F5B6CA]">
        7일 무료 체험에서 바로 열리는 것
      </p>
      <ul className="mt-2 flex flex-col gap-2">
        {TRIAL_PREVIEW.map((t) => (
          <li key={t.no} className="flex items-start gap-2">
            <span
              aria-hidden
              className="mt-[1px] w-4 shrink-0 text-center text-[12.5px] leading-[1.45] font-extrabold text-[#E8B89A]"
            >
              {t.no}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] leading-[1.45] font-extrabold tracking-[-0.015em] break-keep text-white">
                {t.main}
              </span>
              {t.sub && (
                <span className="mt-0.5 block text-[11.5px] leading-[1.4] font-medium break-keep text-[#F6DCE7]/80">
                  {t.sub}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
