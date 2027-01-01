import type { Metadata } from "next";
import LegalPage, { LegalList, LegalSection } from "@/components/LegalPage";
import { BUSINESS } from "@/lib/business";

// /privacy : 개인정보처리방침 (2027-01-01 시행 · PG 심사·개인정보보호법 고지용 정적 페이지)
export const metadata: Metadata = {
  title: "개인정보처리방침 | 밀착마케터",
  description:
    "드리밍모먼트 밀착마케터의 개인정보처리방침입니다. 수집 항목, 이용 목적, 보유 기간, 처리 위탁, 정보주체의 권리, 개인정보 보호책임자를 안내합니다.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="개인정보처리방침"
      lead={`${BUSINESS.companyName}(이하 “회사”)은 개인정보 보호법 등 관계 법령을 지키며, 밀착마케터(이하 “서비스”) 이용자의 개인정보를 아래와 같이 처리합니다.`}
      current="/privacy"
    >
      <LegalSection no={1} title="수집하는 개인정보 항목">
        <LegalList
          items={[
            "필수: 이메일 주소, 비밀번호(암호화하여 저장), 대표자 이름, 업체명, 업종, 연령대",
            "선택: 가게 정보(상호·지역·업력·직원 수·마케팅 예산 등), 진단 응답, 매장별 기록, 입금자명, 문의 내용",
            "자동 수집: 서비스 이용 기록(AI 이용 횟수), 접속 로그",
          ]}
        />
        <p>
          비회원 무료 진단은 상호·지역·연락처·메모처럼 개인을 알아볼 수 있는 정보를 받지 않으며,
          점수·업종·주력 채널 요약만 익명으로 저장합니다.
        </p>
      </LegalSection>

      <LegalSection no={2} title="개인정보의 수집·이용 목적">
        <LegalList
          items={[
            "회원 가입과 로그인 등 계정 관리",
            "마케팅 진단과 맞춤 콘텐츠 생성 등 서비스 제공",
            "요금제 결제 신청 확인, 입금 대조, 이용권 부여",
            "고객 문의 응대와 서비스 품질 개선",
          ]}
        />
      </LegalSection>

      <LegalSection no={3} title="보유 및 이용 기간">
        <p>
          회사는 회원 탈퇴 시 개인정보를 지체 없이 파기합니다. 다만 관계 법령에 따라 보관 의무가
          있는 경우에는 해당 기간 동안 보관한 뒤 파기합니다.
        </p>
        <LegalList
          items={[
            "계약 또는 청약철회 등에 관한 기록: 5년 (전자상거래 등에서의 소비자보호에 관한 법률 시행령)",
            "대금결제 및 재화 등의 공급에 관한 기록: 5년 (같은 법 시행령)",
            "소비자 불만 또는 분쟁처리에 관한 기록: 3년 (같은 법 시행령)",
            "표시·광고에 관한 기록: 6개월 (같은 법 시행령)",
          ]}
        />
      </LegalSection>

      <LegalSection no={4} title="개인정보의 처리 위탁">
        <p>회사는 서비스 운영을 위해 아래 업무를 위탁하고 있습니다.</p>
        <LegalList
          items={[
            "Supabase: 데이터베이스 저장과 회원 인증",
            "Vercel: 웹 호스팅과 서비스 제공",
            "AI 응답 처리 API: 마케팅 문구와 진단 리포트 생성",
          ]}
        />
        <p>
          위탁을 받은 업체는 위탁 목적의 범위에서만 개인정보를 처리하며, 서비스 제공을 위해
          데이터가 국외에 있는 서버에서 처리될 수 있습니다.
        </p>
      </LegalSection>

      <LegalSection no={5} title="정보주체의 권리">
        <p>
          이용자는 언제든지 자신의 개인정보를 조회하거나 정정할 수 있고, 회원 탈퇴 또는 삭제를
          요청할 수 있습니다. 아래 이메일로 요청하면 회사는 지체 없이 처리하고 결과를 알려
          드립니다.
        </p>
        <ul className="mt-1 flex flex-col gap-1 rounded-2xl border border-line bg-bg px-4 py-3 text-[12.5px] leading-[1.75] text-ink/70">
          <li>요청 창구: {BUSINESS.email}</li>
        </ul>
      </LegalSection>

      <LegalSection no={6} title="개인정보의 파기">
        <p>
          수집·이용 목적이 달성되거나 보유 기간이 끝나면 개인정보를 지체 없이 파기합니다. 전자
          파일은 복구할 수 없는 방법으로 삭제합니다.
        </p>
      </LegalSection>

      <LegalSection no={7} title="개인정보 보호책임자">
        <ul className="flex flex-col gap-1 rounded-2xl border border-line bg-bg px-4 py-3 text-[12.5px] leading-[1.75] text-ink/70">
          <li>성명: {BUSINESS.representative}</li>
          <li>소속: {BUSINESS.companyName}</li>
          <li>
            연락처:{" "}
            <a
              href={`mailto:${BUSINESS.email}`}
              className="font-bold text-mint-strong underline underline-offset-2"
            >
              {BUSINESS.email}
            </a>
          </li>
        </ul>
        <p>
          이용자는 개인정보 보호에 관한 문의, 불만, 피해 구제를 위 책임자에게 요청할 수 있습니다.
        </p>
      </LegalSection>

      <LegalSection no={8} title="고지 의무">
        <p>
          이 방침의 내용이 바뀌는 경우 서비스 화면을 통해 미리 알립니다. 이 방침은{" "}
          {BUSINESS.effectiveDate}부터 시행합니다.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
