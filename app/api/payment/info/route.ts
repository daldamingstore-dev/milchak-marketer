import { connection } from "next/server";
import { getBankInfo } from "@/lib/bank";

// 입금 계좌 안내 조회: Vercel 환경변수 BANK_NAME · BANK_ACCOUNT · BANK_HOLDER 가 모두 있을 때만 bank 를 돌려줍니다.
// 셋 중 하나라도 없으면 bank: null (화면은 "이메일로 입금 계좌 안내" 문구로 대체 · 빈 칸·가짜 계좌 금지).
// 값은 서버 환경변수에서만 읽으며 코드·응답 로그에 남기지 않습니다.
// GET → { ok: true, bank: { bankName, accountNumber, holder } | null }

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function GET() {
  await connection();
  return json({ ok: true, bank: getBankInfo() });
}
