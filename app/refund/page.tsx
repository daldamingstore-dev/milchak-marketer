import type { Metadata } from "next";
import LegalPage, { LegalList, LegalSection } from "@/components/LegalPage";
import { BUSINESS } from "@/lib/business";

// /refund : 환불 및 청약철회 규정 (2027-01-01 시행 · 대표 확정 문구 그대로)
// 전자상거래법 제17조 제2항 제5호·제6항, 제18조 제2항 요건을 충족하도록
// 사전 고지 · 청약철회 인정 사유 · 3영업일 이내 환급 · 구독 해지 기준을 함께 적습니다.
export const metadata: Metadata = {
  title: "환불 및 청약철회 규정 | 밀착마케터",
  description:
    "밀착마케터 환불 및 청약철회 규정입니다. 디지털·AI 즉시 이용 서비스의 환불 기준, 청약철회가 인정되는 경우, 구독 해지, 요청 방법을 안내합니다.",
};

export default function RefundPage() {
  return (
    <LegalPage
      title="환불 및 청약철회 규정"
      lead="결제 전에 꼭 확인해 주세요. 밀착마케터는 디지털·AI 즉시 이용 서비스이며, 환불과 청약철회는 아래 기준에 따라 처리합니다."
      current="/refund"
    >
      <section
        aria-label="환불 및 청약철회 기본 원칙"
        data-refund-principle
        className="rounded-2xl border border-[#F2A6BE]/60 bg-mint-soft/60 px-4 py-4 sm:px-5"
      >
        <p className="text-[14.5px] leading-[1.8] font-extrabold tracking-[-0.01em] text-ink break-keep">
          디지털·AI 즉시 이용 서비스 특성상, 결제 완료 후 콘텐츠 열람 또는 AI 생성 기능 이용을
          개시한 경우 단순 변심에 의한 환불·청약철회는 불가합니다.
        </p>
        <p className="mt-2.5 text-[13.5px] leading-[1.8] font-medium text-ink/75 break-keep">
          단, 관계 법령상 청약철회가 인정되는 경우(결제일로부터 7일 이내에 일절 이용하지 않은
          경우 등) 및 서비스 장애 등 당사 귀책 사유로 정상 이용이 불가능한 경우에는 전액 환불 등
          관련 법령에 따라 처리합니다.
        </p>
      </section>

      <LegalSection no={1} title="사전 고지">
        <p>
          당사는 결제 전 7일 무료 체험(일부·한시적 체험 이용)을 제공하여 서비스 이용 개시 후
          단순 변심 환불 제한 요건을 사전 고지합니다.
        </p>
      </LegalSection>

      <LegalSection no={2} title="청약철회가 인정되는 경우와 환급 기한">
        <p>
          청약철회가 인정되는 경우(결제일로부터 7일 이내 일절 미사용, 또는 당사 귀책 사유로 정상
          이용 불가)에는 청약철회 요청일로부터 3영업일 이내에 환급합니다.
        </p>
        <LegalList
          items={[
            "결제일로부터 7일 이내에 콘텐츠 열람과 AI 생성 기능 등 서비스를 일절 이용하지 않은 경우",
            "서비스 장애 등 당사 귀책 사유로 정상적인 이용이 불가능한 경우",
          ]}
        />
        <p>환불은 결제하신 방법(계좌 입금)과 같은 방법으로 처리합니다.</p>
      </LegalSection>

      <LegalSection no={3} title="환불이 제한되는 경우">
        <p>
          결제 완료 후 콘텐츠를 열람하거나 AI 생성 기능(진단 결과 열람, AI 원고·디자인 생성 등)을
          한 번이라도 이용한 경우에는 단순 변심에 의한 환불과 청약철회가 어렵습니다. 다만 관계
          법령상 청약철회가 인정되는 경우와 당사 귀책 사유가 있는 경우에는 위 기준에 따라
          처리합니다.
        </p>
      </LegalSection>

      <LegalSection no={4} title="구독 해지">
        <p>
          구독 해지는 언제든 가능하며, 해지 시 다음 결제일의 자동 청구가 중단되고 이미 결제된 이용
          기간 종료일까지 정상 이용할 수 있습니다.
        </p>
      </LegalSection>

      <LegalSection no={5} title="환불·해지 요청 방법">
        <p>
          환불이나 해지를 원하시면 아래 이메일로 요청해 주세요. 가입 이메일, 입금자명, 요금제,
          요청 사유를 함께 적어 주시면 빠르게 확인할 수 있습니다.
        </p>
        <ul className="mt-1 flex flex-col gap-1 rounded-2xl border border-line bg-bg px-4 py-3 text-[12.5px] leading-[1.75] text-ink/70">
          <li>
            요청 창구:{" "}
            <a
              href={`mailto:${BUSINESS.email}`}
              className="font-bold text-mint-strong underline underline-offset-2"
            >
              {BUSINESS.email}
            </a>
          </li>
          <li>처리 절차: 요청 접수 → 이용 기록 확인 → 환불 또는 해지 처리 결과 이메일 안내</li>
          <li>환급 기한: 청약철회가 인정되는 경우 요청일로부터 3영업일 이내</li>
        </ul>
      </LegalSection>

      <p className="text-[12.5px] text-ink/50">이 규정은 {BUSINESS.effectiveDate}부터 시행합니다.</p>
    </LegalPage>
  );
}
