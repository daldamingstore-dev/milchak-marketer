import Link from "next/link";
import BottomBar, {
  primaryButton,
  secondaryButton,
} from "@/components/BottomBar";
import StatementSection from "./StatementSection";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 1번(한 문장 3안)만 /api/statement 와 연결되어 있고, 나머지는 아직 비어 있습니다.
const UPCOMING = [
  { title: "프로필 소개글", empty: "인스타그램·지도 프로필에 바로 붙여 넣을 소개글이 여기에 나옵니다." },
  { title: "이번 주 글감", empty: "이번 주에 올릴 글 주제와 초안이 여기에 나옵니다." },
  { title: "AEO 점검표", empty: "AI 검색에서 우리 가게가 잘 보이는지 점검할 항목이 여기에 나옵니다." },
];

function SectionTitle({ no, title }: { no: number; title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-point-soft text-base font-bold text-point-strong">
        {no}
      </span>
      <h2 className="text-xl font-bold">{title}</h2>
    </div>
  );
}

export default function ResultPage() {
  return (
    <>
      <section className="pt-8 pb-6">
        <h1 className="text-[26px] leading-snug font-bold">진단 결과</h1>
        <p className="mt-2 text-[17px] text-ink/60">
          브랜드 한 문장 3안부터 준비했어요. 나머지는 차례로 채워집니다.
        </p>
      </section>

      <section aria-label="브랜드 한 문장 3안">
        <SectionTitle no={1} title="브랜드 한 문장 3안" />
        <div className="mt-4">
          <StatementSection />
        </div>
      </section>

      <ul className="mt-8 flex flex-col gap-4">
        {UPCOMING.map((s, i) => (
          <li
            key={s.title}
            className="rounded-2xl border border-ink/10 bg-white p-5"
          >
            <SectionTitle no={i + 2} title={s.title} />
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
          대시보드 보기
        </Link>
      </BottomBar>
    </>
  );
}
