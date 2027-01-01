// 입금 계좌 안내 모양 (서버 lib/bank.ts · API · 브라우저 컴포넌트가 함께 씁니다).
// 실제 은행명·계좌번호·예금주 값은 코드에 적지 않고 서버 환경변수(BANK_NAME · BANK_ACCOUNT · BANK_HOLDER)에서만 읽습니다.

export interface BankInfo {
  bankName: string;
  accountNumber: string;
  holder: string;
}
