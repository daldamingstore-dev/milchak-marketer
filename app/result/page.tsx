import Link from "next/link";
import BottomBar, {
  primaryButton,
  secondaryButton,
} from "@/components/BottomBar";

// AI 연결 전이라 결과 카드는 비어 있습니다. 나중에 Diagnosis 타입으로 채웁니다.
const SECTIONS = [
  { title: "브랜드 한 문장 3안", empty: "가게를 한 문장으로 소개하는 3가지 안이 여기에 나옵니다." },
  { title: "프로필 소개글", empty: "인스타그램·지도 프로필에 바로 붙여 넣을 소개글이 여기에 나옵니다." },
  { title: "이번 주 글감", empty: "이번 주에 올릴 글 주제와 초안이 여기에 나옵니다." },
  { title: "AEO 점검표", empty: "AI 검색에서 우리 가게가 잘 보이는지 점검할 항목이 여기에 나옵니다." },
];

export default function ResultPage() {
  return (
    <>
      <section className="pt-8 pb-6">
        <h1 className="text-[26px] leading-snug font-bold">진단 결과</h1>
        <p className="mt-2 text-[17px] text-ink/60">
          아직 분석 기능을 준비하고 있어요. 답변은 저장되어 있습니다.
        </p>
      </section>

      <ul className="flex flex-col gap-4">
        {SECTIONS.map((s, i) => (
          <li
            key={s.title}
            className="rounded-2xl border border-ink/10 bg-white p-5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-point-soft text-base font-bold text-point-strong">
                {i + 1}
              </span>
              <h2 className="text-xl font-bold">{s.title}</h2>
            </div>
            <p className="mt-3 rounded-xl border border-dashed border-ink/15 p-4 text-base text-ink/50">
              {s.empty}
            </p>
          </li>
        ))}
      </ul>

      <BottomBar>
        <Link href="/interview" className={secondaryButton}>
          답변 고치기
        </Link>
        <Link href="/history" className={primaryButton}>
          지난 진단 보기
        </Link>
      </BottomBar>
    </>
  );
}
