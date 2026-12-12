"use client";

import dynamic from "next/dynamic";

// WebGL 확인과 3D 그리기는 브라우저에서만 합니다.
const Simulator = dynamic(() => import("./Simulator"), {
  ssr: false,
  loading: () => <p className="pt-10 text-center text-ink/60">불러오는 중…</p>,
});

export default function SimulatorClient() {
  return <Simulator />;
}
