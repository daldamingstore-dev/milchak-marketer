"use client";

import dynamic from "next/dynamic";

// localStorage(인터뷰 답변)를 읽어야 하므로 브라우저에서만 그립니다.
const StatementCards = dynamic(() => import("./StatementCards"), {
  ssr: false,
  loading: () => (
    <p className="rounded-xl bg-point-soft p-4 text-base text-ink/70">
      불러오는 중…
    </p>
  ),
});

export default function StatementSection() {
  return <StatementCards />;
}
