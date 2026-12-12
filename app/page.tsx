import Link from "next/link";
import BottomBar, { primaryButton } from "@/components/BottomBar";
import { BRAND, formatPrice } from "@/lib/brand";

const EXAMPLES = [
  {
    shop: "동네 빵집",
    before: "매일 아침 정성껏 맛있는 빵을 굽습니다.",
    after: "아침 7시에 문 여는 망원동 천연발효 빵집, 출근길 깜빠뉴 한 덩이",
  },
  {
    shop: "1인 미용실",
    before: "친절하고 실력 있는 미용실입니다.",
    after: "예약제로 한 분씩만 받는 곱슬머리 전문 1인 미용실",
  },
];

const DELIVERABLES = [
  "브랜드 한 문장 3안",
  "SNS·지도 프로필 소개글",
  "이번 주 글감",
  "AEO 점검표 (AI 검색에 잘 보이는지)",
];

export default function Home() {
  return (
    <>
      <section className="pt-10 pb-8">
        <p className="text-base font-semibold text-point-strong">
          {BRAND.slogan}
        </p>
        <h1 className="mt-3 text-[28px] leading-snug font-bold">
          6가지 질문에 답하면
          <br />
          우리 가게를 알릴
          <br />
          한 문장이 생깁니다.
        </h1>
        <p className="mt-4 text-[17px] text-ink/70">
          무엇을 올려야 할지 모르겠다면, 사장님이 아는 우리 가게 이야기만
          들려주세요.
        </p>
      </section>

      <section aria-labelledby="examples" className="pb-8">
        <h2 id="examples" className="text-xl font-bold">
          이렇게 바뀝니다
        </h2>
        <ul className="mt-4 flex flex-col gap-4">
          {EXAMPLES.map((ex) => (
            <li
              key={ex.shop}
              className="rounded-2xl border border-line bg-white shadow-sm p-5"
            >
              <p className="text-base font-semibold text-ink/60">{ex.shop}</p>
              <div className="mt-3">
                <span className="text-sm font-semibold text-ink/50">전</span>
                <p className="mt-1 text-[17px] text-ink/60 line-through decoration-ink/30">
                  {ex.before}
                </p>
              </div>
              <div className="mt-4 rounded-xl bg-point-soft p-4">
                <span className="text-sm font-semibold text-point-strong">
                  후
                </span>
                <p className="mt-1 text-lg font-bold">{ex.after}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="deliverables" className="pb-6">
        <h2 id="deliverables" className="text-xl font-bold">
          5분 뒤 받는 것
        </h2>
        <ul className="mt-4 flex flex-col gap-3">
          {DELIVERABLES.map((item) => (
            <li key={item} className="flex items-start gap-3 text-[17px]">
              <span
                className="mt-2.5 h-2 w-2 shrink-0 rounded-full bg-point"
                aria-hidden
              />
              {item}
            </li>
          ))}
        </ul>
        <p className="mt-5 text-base text-ink/60">
          진단 비용: {formatPrice(BRAND.price.diagnosis)}
        </p>
      </section>

      <BottomBar>
        <Link href="/interview" className={primaryButton}>
          5분 무료 진단
        </Link>
      </BottomBar>
    </>
  );
}
