import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { LegalList, LegalSection } from "@/components/LegalPage";
import { BUSINESS } from "@/lib/business";

// /terms : 이용약관 (2027-01-01 시행 · PG 심사·전자상거래 고지용 정적 페이지)
export const metadata: Metadata = {
  title: "이용약관 | 밀착마케터",
  description:
    "드리밍모먼트가 운영하는 밀착마케터 이용약관입니다. 서비스 내용, 계정 관리, 요금제·구독·무료 체험, 금지 행위, 저작권, 책임 제한을 안내합니다.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="이용약관"
      lead="이 약관은 드리밍모먼트(이하 “회사”)가 운영하는 밀착마케터(이하 “서비스”)의 이용 조건과 절차, 회사와 회원의 권리·의무 및 책임 사항을 정합니다."
      current="/terms"
    >
      <LegalSection title="제1조 (목적)">
        <p>
          이 약관은 회사가 제공하는 서비스의 이용과 관련하여 회사와 회원 사이의 권리, 의무,
          책임 사항과 이용 조건을 정하는 것을 목적으로 합니다.
        </p>
      </LegalSection>

      <LegalSection title="제2조 (서비스의 내용)">
        <p>
          서비스는 1인 사업자와 소상공인을 위한 AI 마케팅 진단과 콘텐츠 도구를 제공합니다.
        </p>
        <LegalList
          items={[
            "100점 정밀 진단, 비즈니스 DNA, 밀착 나침반, 밀착 매트릭스",
            "AI 마케팅 리포트, 콘텐츠 원고, 5대 채널 최적화 세팅, 카드뉴스 템플릿",
            "사진 1장을 이용한 디자인 시안, 성과 수치 피드백, 밀착코치",
          ]}
        />
        <p>
          구체적인 기능과 이용 한도는 요금제 화면에 표시된 내용을 따릅니다. 회사는 서비스의
          품질을 높이기 위해 기능을 추가하거나 바꿀 수 있으며, 중요한 변경은 서비스 화면 또는
          이메일로 미리 안내합니다.
        </p>
      </LegalSection>

      <LegalSection title="제3조 (계정 관리)">
        <LegalList
          items={[
            "회원은 이메일과 비밀번호로 계정을 만들고, 본인의 계정 정보를 성실하게 관리해야 합니다.",
            "계정과 비밀번호는 회원 본인이 관리하며 제3자에게 양도하거나 빌려 줄 수 없습니다.",
            "회원은 가입할 때 대표자 이름, 업체명, 업종, 연령대 등 사실과 맞는 정보를 적어야 합니다.",
            "계정이 도용되거나 제3자가 사용하는 것을 알게 된 경우 회원은 바로 회사에 알려야 합니다.",
          ]}
        />
      </LegalSection>

      <LegalSection title="제4조 (요금제·구독·무료 체험)">
        <LegalList
          items={[
            "서비스는 무료 진단과 유료 요금제(라이트 월 29,000원, 프로 월 59,000원, VIP 올인원 월 129,000원)로 제공됩니다.",
            "무료 체험(초대 쿠폰)은 계정당 1회, 7일간 제공되며 카드 등록과 자동 결제는 없습니다. 체험 기간에는 정해진 AI 사용 횟수가 적용됩니다.",
            "유료 요금제는 회원이 이용권을 신청하고 회사가 입금을 확인하여 승인한 날부터 30일간 열립니다. 결제 금액은 요금제 화면에 표시된 금액을 따릅니다.",
            "요금제 해지와 환불, 청약철회는 환불 규정에 따르며, 환불 규정은 이용약관의 일부입니다.",
          ]}
        />
        <p>
          환불과 청약철회 기준은{" "}
          <Link href="/refund" className="font-bold text-mint-strong underline underline-offset-2">
            환불 규정
          </Link>
          에서 확인할 수 있습니다.
        </p>
      </LegalSection>

      <LegalSection title="제5조 (금지 행위)">
        <p>회원은 다음 각 호의 행위를 해서는 안 됩니다.</p>
        <LegalList
          items={[
            "타인의 계정이나 개인정보를 도용하거나 허위 정보로 가입하는 행위",
            "서비스로 만든 콘텐츠를 법령을 위반하거나 타인의 권리를 침해하는 목적으로 사용하는 행위",
            "서버나 시스템에 과도한 부하를 주거나 비정상적인 방법으로 접근하는 행위",
            "서비스의 결과물이나 기능을 복제·판매·재배포하거나 회사의 사전 동의 없이 상업적으로 이용하는 행위",
            "자동화된 수단으로 AI 기능을 대량 호출하거나 이용 한도를 우회하는 행위",
          ]}
        />
      </LegalSection>

      <LegalSection title="제6조 (저작권과 콘텐츠 이용)">
        <LegalList
          items={[
            "서비스의 화면, 문구, 템플릿, 프로그램과 진단 체계에 대한 저작권은 회사에 있습니다.",
            "회원이 서비스에 입력한 가게 정보, 사진, 진단 응답의 권리는 회원에게 있으며 회사는 서비스 제공 목적으로만 사용합니다.",
            "서비스를 통해 회원이 생성한 콘텐츠(마케팅 문구, 카드뉴스, 디자인 시안 등)는 회원이 자기 사업의 홍보에 자유롭게 사용할 수 있습니다.",
            "AI가 생성한 결과물은 같은 입력에도 결과가 달라질 수 있고 사실과 다른 내용이 포함될 수 있으므로, 회원은 게시하기 전에 내용을 직접 확인해야 합니다.",
          ]}
        />
      </LegalSection>

      <LegalSection title="제7조 (서비스 중단과 책임 제한)">
        <LegalList
          items={[
            "회사는 시스템 점검, 통신 장애, 천재지변, 외부 서비스(AI·호스팅·데이터베이스 제공자)의 장애 등 불가피한 사유로 서비스를 잠시 멈출 수 있습니다.",
            "회사는 무료로 제공되는 진단과 체험 기능, AI가 생성한 결과물의 정확성과 완전성을 보증하지 않습니다.",
            "회사는 회원이 서비스 결과물을 그대로 사용하여 입은 손해에 대해 고의 또는 중대한 과실이 없는 한 책임을 지지 않습니다.",
            "서비스 장애 등 회사의 귀책 사유로 정상 이용이 불가능한 경우에는 환불 규정에 따라 처리합니다.",
          ]}
        />
      </LegalSection>

      <LegalSection title="제8조 (문의처 및 사업자 정보)">
        <p>서비스 이용, 결제, 환불에 관한 문의는 아래 이메일로 받습니다.</p>
        <ul className="mt-1 flex flex-col gap-1 rounded-2xl border border-line bg-bg px-4 py-3 text-[12.5px] leading-[1.75] text-ink/70">
          <li>상호: {BUSINESS.companyName}</li>
          <li>대표자: {BUSINESS.representative}</li>
          <li>사업자등록번호: {BUSINESS.businessNumber}</li>
          <li>통신판매업신고번호: {BUSINESS.mailOrderNumber}</li>
          <li>사업장 소재지: {BUSINESS.address}</li>
          <li>
            문의 이메일:{" "}
            <a
              href={`mailto:${BUSINESS.email}`}
              className="font-bold text-mint-strong underline underline-offset-2"
            >
              {BUSINESS.email}
            </a>
          </li>
        </ul>
      </LegalSection>

      <p className="text-[12.5px] text-ink/50">부칙: 이 약관은 {BUSINESS.effectiveDate}부터 시행합니다.</p>
    </LegalPage>
  );
}
