import Link from "next/link";
import StatementSection from "./StatementSection";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

// 1번(한 문장 3안)만 /api/statement 와 연결되어 있고, 나머지는 아직 비어 있습니다.
const UPCOMING = [
  { title: "프로필 소개글", empty: "인스타그램·지도 프로필에 바로 붙여 넣을 소개글이 여기에 나옵니다." },
  { title: "이번 주 글감", empty: "이번 주에 올릴 글 주제와 초안이 여기에 나옵니다." },
  { title: "AEO 점검표", empty: "AI 검색에서 우리 가게가 잘 보이는지 점검할 항목이 여기에 나옵니다." },
];

const card = "rounded-2xl border border-line bg-white p-5 shadow-sm lg:p-6";

function SectionTitle({ no, title }: { no: number; title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-mint-soft text-base font-bold text-mint-strong">
        {no}
      </span>
      <h2 className="text-xl font-bold">{title}</h2>
    </div>
  );
}

// PC: 왼쪽 큰 카드(한 문장 3안) + 오른쪽 카드 3장. 휴대폰: 한 줄로 차례대로.
export default function ResultPage() {
  return (
    <div className="flex flex-col gap-6 pt-8 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-snug font-bold">진단 결과</h1>
          <p className="mt-1 text-[16px] text-ink/60">
            브랜드 한 문장 3안부터 준비했어요. 나머지는 차례로 채워집니다.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/interview"
            className="inline-flex h-11 items-center rounded-xl border border-line bg-white px-4 text-[15px] font-semibold shadow-sm hover:bg-bg"
          >
            답변 고치기
          </Link>
          <Link
            href="/history"
            className="inline-flex h-11 items-center rounded-xl bg-navy px-4 text-[15px] font-semibold text-white shadow-sm hover:bg-slate-800"
          >
            대시보드 보기
          </Link>
        </div>
      </header>

      <div className="grid items-start gap-5 md:grid-cols-2">
        <section aria-label="브랜드 한 문장 3안" className={`${card} md:row-span-3`}>
          <SectionTitle no={1} title="브랜드 한 문장 3안" />
          <div className="mt-4">
            <StatementSection />
          </div>
        </section>

        {UPCOMING.map((s, i) => (
          <section key={s.title} aria-label={s.title} className={card}>
            <SectionTitle no={i + 2} title={s.title} />
            <p className="mt-3 rounded-xl border border-dashed border-line bg-bg p-4 text-base text-ink/50">
              {s.empty}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
