import { redirect } from "next/navigation";

// /record → 기록 화면(/tracker · 매일 성장 기록)으로 바로 연결합니다.
// 이번 주 문의·저장·방문 변화 10초 체크와 매일 성장 기록이 /tracker 에 있어요.
export default function RecordPage() {
  redirect("/tracker");
}
