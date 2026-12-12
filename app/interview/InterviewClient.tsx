"use client";

import dynamic from "next/dynamic";

// localStorage를 읽어야 하므로 브라우저에서만 그립니다.
const InterviewForm = dynamic(() => import("./InterviewForm"), {
  ssr: false,
  loading: () => (
    <p className="pt-10 text-center text-ink/60">불러오는 중…</p>
  ),
});

export default function InterviewClient() {
  return <InterviewForm />;
}
