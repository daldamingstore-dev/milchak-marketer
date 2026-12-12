import Link from "next/link";
import BottomBar, { primaryButton } from "@/components/BottomBar";
import Dashboard from "./Dashboard";

// 데이터는 GET /api/dashboard 하나만 읽습니다(Dashboard 컴포넌트 안).
export default function HistoryPage() {
  return (
    <>
      <section className="pt-8 pb-4">
        <h1 className="text-[26px] leading-snug font-bold">대시보드</h1>
      </section>

      <Dashboard />

      <BottomBar>
        <Link href="/interview" className={primaryButton}>
          새 진단 시작
        </Link>
      </BottomBar>
    </>
  );
}
