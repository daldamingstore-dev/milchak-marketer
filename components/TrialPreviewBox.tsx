// 「7일 먼저 써 보기」 버튼 바로 위 미리보기 (2027-01-01 추가 · 7단계 확장)
// 왜 눌러야 하는지(7일 동안 열리는 것)를 버튼 전에 한눈에 보여 줍니다.
// 무료 진단 결과 화면의 두 전환 카드(비회원 결과 · 결과 맨 아래 전환 카드)에서 같이 씁니다.

const TRIAL_PREVIEW: { no: string; main: string; sub: string }[] = [
  { no: "①", main: "내 업종 밀착 진단", sub: "돈 · 시간 · 에너지 23문항 심층 파악" },
  { no: "②", main: "비즈니스 DNA", sub: "16종 중 내 가게 유형 완성" },
  { no: "③", main: "밀착 나침반", sub: "1순위 주력 채널 찾기" },
  { no: "④", main: "밀착 매트릭스", sub: "이번 주 실행표 설계" },
  { no: "⑤", main: "맞춤 디자인 · 5대 채널", sub: "사진 1장 → 업종별 디자인 3안 자동 제작" },
  { no: "⑥", main: "캡처 수치 · PDF 피드백", sub: "성과 수치 · 개선점 한눈에 정리" },
  { no: "⑦", main: "다음 전략 재설계 루프 ↻", sub: "내 가게 기록이 쌓여 진짜 성장의 발판이 됩니다" },
];

export default function TrialPreviewBox({ className = "" }: { className?: string }) {
  return (
    <div
      data-trial-preview
      aria-label="7일 무료 체험에서 바로 열리는 것"
      className={`rounded-2xl border border-[#F2A6BE]/30 bg-[#F2A6BE]/[0.08] px-3 py-3 text-left ${className}`}
    >
      <p className="text-[12.5px] leading-snug font-extrabold tracking-[-0.01em] text-[#F5B6CA]">
        7일 무료 체험에서 바로 열리는 것
      </p>
      <ol className="mt-2 flex flex-col gap-[7px]">
        {TRIAL_PREVIEW.map((t, i) => (
          <li key={t.no} data-trial-step={i + 1} className="flex items-start gap-[7px]">
            <span
              aria-hidden
              className="mt-[1px] w-[15px] shrink-0 text-center text-[12.5px] leading-[1.35] font-extrabold text-[#E8B89A]"
            >
              {t.no}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12.5px] leading-[1.35] font-extrabold tracking-[-0.015em] break-keep text-white">
                {t.main}
              </span>
              <span className="mt-[1px] block text-[11px] leading-[1.35] font-medium tracking-[-0.005em] break-keep text-[#F6DCE7]/80">
                {t.sub}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
