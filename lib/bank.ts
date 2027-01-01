import "server-only";
import type { BankInfo } from "@/lib/bankShared";

// 입금 계좌 안내 (Vercel 환경변수 BANK_NAME · BANK_ACCOUNT · BANK_HOLDER).
// 세 값이 모두 있을 때만 돌려주고, 하나라도 비어 있으면 null 을 돌려 화면이 이메일 안내로 대체하게 합니다.
// 빈 칸·undefined·가짜 계좌번호는 절대 화면에 내보내지 않습니다.

export function getBankInfo(): BankInfo | null {
  const bankName = (process.env.BANK_NAME ?? "").trim();
  const accountNumber = (process.env.BANK_ACCOUNT ?? "").trim();
  const holder = (process.env.BANK_HOLDER ?? "").trim();
  if (!bankName || !accountNumber || !holder) return null;
  return { bankName, accountNumber, holder };
}
