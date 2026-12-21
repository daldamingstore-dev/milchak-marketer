import RequireAuth from "@/components/RequireAuth";
import ReferralView from "./ReferralView";

// 로그인 확인 뒤에 그려지는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

export const metadata = {
  title: "친구 초대 · AI 10회 리셋권 | 밀착마케터",
};

// 친구 초대하고 'AI 10회 즉시 리셋권' 받기 — 로그인한 회원이면 이용권 잠김 상태에서도 쓸 수 있습니다.
export default function ReferralPage() {
  return (
    <RequireAuth>
      <ReferralView />
    </RequireAuth>
  );
}
