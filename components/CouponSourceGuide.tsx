// 무료 진단 결과 전환 카드 — 7일 무료 쿠폰 버튼 바로 아래에 붙는 출처 안내 (2027-01-01 추가)
// "INSTA-E5XYCJ"가 어디서 온 쿠폰인지 알 수 없어 멈칫하지 않도록, 인스타 DM에서 받은 쿠폰임을 먼저 알립니다.
// 버튼을 누르면 이 코드가 가입·쿠폰 입력 화면에 자동으로 채워집니다(복사·붙여넣기 없음).

export const INSTA_COUPON_CODE = "INSTA-E5XYCJ";

export default function CouponSourceGuide({ className = "" }: { className?: string }) {
  return (
    <div data-coupon-guide className={className}>
      <p className="text-center text-[12px] leading-[1.5] font-semibold tracking-[-0.005em] break-keep text-[#F6DCE7]">
        방금 받으신 인스타 DM의 7일 무료 쿠폰 (<span className="font-mono font-extrabold tracking-wide text-white">INSTA-E5XYCJ</span>)
      </p>
      <p className="mt-1 text-center text-[11.5px] leading-[1.5] font-medium tracking-[-0.005em] break-keep text-[#F6DCE7]/80">
        아직 DM을 못 받으셨다면 <span className="font-bold text-white">@ming_dreaming</span>에 &apos;시작&apos; 댓글 남기고 받으세요!
      </p>
    </div>
  );
}
