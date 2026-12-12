"use client";

import dynamic from "next/dynamic";

// 로그인 세션(브라우저 저장소)을 읽어야 하므로 브라우저에서만 그립니다.
const LoginForm = dynamic(() => import("./LoginForm"), {
  ssr: false,
  loading: () => <p className="pt-10 text-center text-ink/60">불러오는 중…</p>,
});

export default function LoginPage() {
  return <LoginForm />;
}
