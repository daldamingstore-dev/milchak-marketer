import InterviewClient from "./InterviewClient";

// 로그인 확인이 끝날 때까지 기다리는 화면이라 instant navigation 검사에서 뺍니다.
export const instant = false;

export default function InterviewPage() {
  return <InterviewClient />;
}
