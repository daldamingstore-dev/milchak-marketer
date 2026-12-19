"use client";

import dynamic from "next/dynamic";

// localStorage(진단 기록)를 읽어야 하므로 브라우저에서만 그립니다.
const CheckupView = dynamic(() => import("./CheckupView"), {
  ssr: false,
  loading: () => (
    <p className="rounded-2xl border border-line bg-white p-5 text-base text-ink/70 shadow-sm">
      불러오는 중…
    </p>
  ),
});

export default function CheckupSection() {
  return <CheckupView />;
}
