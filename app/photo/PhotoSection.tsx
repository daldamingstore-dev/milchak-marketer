"use client";

import dynamic from "next/dynamic";

// localStorage(지난 결과·인터뷰 초안)와 사진을 읽어야 하므로 브라우저에서만 그립니다.
const PhotoView = dynamic(() => import("./PhotoView"), {
  ssr: false,
  loading: () => (
    <p className="rounded-2xl border border-line bg-white p-5 text-base text-ink/70 shadow-sm">
      불러오는 중…
    </p>
  ),
});

export default function PhotoSection() {
  return <PhotoView />;
}
