import Link from "next/link";
import BottomBar, { primaryButton } from "@/components/BottomBar";
import type { Diagnosis } from "@/types";

// DB 연결 전이라 항상 빈 목록입니다.
const diagnoses: Diagnosis[] = [];

export default function HistoryPage() {
  return (
    <>
      <section className="pt-8 pb-6">
        <h1 className="text-[26px] leading-snug font-bold">지난 진단</h1>
      </section>

      {diagnoses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ink/15 bg-white px-5 py-12 text-center">
          <p className="text-lg font-semibold">아직 진단 기록이 없어요.</p>
          <p className="mt-2 text-base text-ink/60">
            첫 진단을 마치면 이곳에 날짜별로 쌓입니다.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {diagnoses.map((d) => (
            <li
              key={d.id}
              className="rounded-2xl border border-ink/10 bg-white p-5"
            >
              <p className="text-lg font-bold">{d.brand.name}</p>
              <p className="mt-1 text-base text-ink/60">
                {new Date(d.createdAt).toLocaleDateString("ko-KR")}
              </p>
            </li>
          ))}
        </ul>
      )}

      <BottomBar>
        <Link href="/interview" className={primaryButton}>
          새 진단 시작
        </Link>
      </BottomBar>
    </>
  );
}
