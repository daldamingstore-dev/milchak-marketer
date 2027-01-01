import type { KitChannelKey, PostChannel } from "@/types";

// 초보용 1-2-3 복붙 안내
// /channel-kit(6대 채널 최적화 세팅)과 /studio(주간 글감) 각 채널 결과 아래에 붙는 단계별 안내 UI.
// "앱 열기 → 칸 찾아가기 → 위 복사 버튼 눌러 붙여넣기" 3단계로 누구나 따라 할 수 있게 합니다.

export interface BeginnerGuideStep {
  title: string;
  detail: string;
}

const KIT_STEPS: Record<KitChannelKey, BeginnerGuideStep[]> = {
  place: [
    { title: "네이버 스마트플레이스 앱 열기", detail: "내 가게 관리 화면으로 들어가요." },
    { title: "정보 수정 > 상세설명(소개글) 칸으로 이동", detail: "키워드는 '대표 키워드', 소식은 '소식 > 새 소식 쓰기' 칸이에요." },
    { title: "위 원터치 복사 버튼을 눌러 붙여넣기", detail: "붙여넣고 저장을 누르면 끝! 완료 체크박스도 체크해 두세요." },
  ],
  daangn: [
    { title: "당근 앱 > 비즈프로필 열기", detail: "가게 관리 화면으로 들어가요." },
    { title: "한 줄 소개 · 소식 쓰기 · 채팅 자동응답 칸으로 이동", detail: "항목마다 위 복사 버튼 옆 가이드 위치를 그대로 따라가면 돼요." },
    { title: "위 원터치 복사 버튼을 눌러 붙여넣기", detail: "붙여넣고 저장(게시)을 누르면 반경 2km 이웃에게 보여요." },
  ],
  instagram: [
    { title: "인스타그램 앱 > 프로필 편집 열기", detail: "이름 칸에는 대표 키워드를, 소개글(바이오) 칸에는 3초 소개글을 넣어요." },
    { title: "소개글(바이오) 칸을 눌러 기존 문구 지우기", detail: "게시물은 '새 게시물 > 캡션' 칸에 붙여넣어요." },
    { title: "위 원터치 복사 버튼을 눌러 붙여넣기", detail: "붙여넣고 완료(게시)를 누르면 끝!" },
  ],
  google: [
    { title: "구글 지도 앱에서 내 업체 선택 > 수정하기", detail: "또는 구글 비즈니스 프로필 앱을 열어요." },
    { title: "정보 > 업체 설명 편집 칸으로 이동", detail: "새 소식은 '새 소식(게시물) 작성' 칸이에요." },
    { title: "위 원터치 복사 버튼을 눌러 붙여넣기", detail: "붙여넣고 저장을 누르면 지도·AI 검색에 반영돼요." },
  ],
  threads: [
    { title: "스레드 앱 > 프로필 편집 열기", detail: "이름(표시 이름) 칸과 소개글 칸에 각각 붙여넣어요." },
    { title: "새 스레드로 고정 첫 글 게시하기", detail: "게시한 뒤 게시물 오른쪽 위 ⋯ > '프로필에 고정'을 누르세요." },
    { title: "주제 태그 1개와 첫 댓글 안내 붙여넣기", detail: "키워드 중 1개를 주제 태그로 고르고, 첫 댓글에 CTA를 넣어요." },
  ],
  blog: [
    { title: "블로그 관리 > 기본 설정 열기", detail: "블로그명·별명·소개글 칸에 각각 붙여넣고 저장해요." },
    { title: "카테고리 관리에서 5개 카테고리 만들기", detail: "추천 카테고리 이름을 순서대로 넣어요." },
    { title: "태그 입력과 글쓴이 서명에 붙여넣기", detail: "해시태그는 태그 칸에, 문의 링크는 하단 공통 서명에 넣어요." },
  ],
};

const STUDIO_STEPS: Record<PostChannel, BeginnerGuideStep[]> = {
  instagram: [
    { title: "인스타그램 앱에서 새 게시물 누르기", detail: "첫 장은 분위기 사진으로 골라요." },
    { title: "캡션 칸을 눌러 첫 줄 훅부터 붙여넣기", detail: "본문 가운데 '복사' 버튼을 쓰면 한 번에 들어가요." },
    { title: "위 완성 원고 복사 버튼으로 해시태그까지 함께 붙여넣기", detail: "미리 보기 확인 후 게시하면 끝!" },
  ],
  blog: [
    { title: "네이버 블로그 앱 > 글쓰기 열기", detail: "검색 제목은 제목 칸에, 나머지는 본문에 넣어요." },
    { title: "제목 칸에 블로그 제목을 복사·붙여넣기", detail: "제목 옆 복사 버튼을 누르면 바로 복사돼요." },
    { title: "위 완성 원고 복사 버튼으로 본문 붙여넣고 사진 넣어 발행", detail: "소제목(■)은 굵게만 바꿔도 깔끔해요." },
  ],
  threads: [
    { title: "스레드 앱에서 새 스레드 누르기", detail: "짧고 편하게 이어지는 글이에요." },
    { title: "3~4줄 원고와 질문 한 줄을 순서대로 붙여넣기", detail: "위 완성 원고 복사 버튼으로 한 번에 넣어요." },
    { title: "미리 보기 확인 후 게시하기", detail: "첫 줄이 공감 훅이니 그대로 두면 돼요." },
  ],
  place: [
    { title: "네이버 스마트플레이스 앱 열기", detail: "내 가게 > 소식 화면으로 들어가요." },
    { title: "소식 > 새 소식 쓰기 본문으로 이동", detail: "리뷰 답글 예시는 '리뷰 관리 > 답글'에 붙여넣어요." },
    { title: "위 원터치 복사 버튼을 눌러 붙여넣고 게시", detail: "사진 2~3장을 함께 넣으면 더 잘 보여요." },
  ],
  daangn: [
    { title: "당근 앱 > 비즈프로필 > 소식 열기", detail: "동네 이웃에게 말 걸듯 편하게 써요." },
    { title: "새 소식 쓰기 본문으로 이동", detail: "쿠폰 문구는 '단골 혜택' 칸에 붙여넣어요." },
    { title: "위 원터치 복사 버튼을 눌러 붙여넣고 게시", detail: "첫 문장에 동네 이름과 가게 이름이 들어 있어요." },
  ],
  google: [
    { title: "구글 지도에서 내 업체 선택 > 수정하기", detail: "또는 구글 비즈니스 프로필 앱을 열어요." },
    { title: "정보 > 업체 설명 또는 '새 소식(게시물) 작성'으로 이동", detail: "담백한 3~4줄 설명과 예약·전화 안내를 붙여넣어요." },
    { title: "위 원터치 복사 버튼을 눌러 붙여넣고 게시", detail: "지도·AI 검색에 보이는 정보가 바로 최신으로 바뀌어요." },
  ],
};

function StepList({ steps }: { steps: BeginnerGuideStep[] }) {
  return (
    <ol className="mt-3 grid gap-2 sm:grid-cols-3">
      {steps.map((s, i) => (
        <li
          key={s.title}
          className="flex gap-2.5 rounded-xl border border-line bg-white px-3 py-2.5 shadow-sm"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy text-[12px] font-bold text-mint">
            {i + 1}
          </span>
          <span className="min-w-0">
            <span className="block text-[13px] leading-snug font-bold text-ink">{s.title}</span>
            <span className="mt-0.5 block text-[11.5px] leading-snug text-ink/55">{s.detail}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** /channel-kit — 각 채널 결과 아래 초보용 1-2-3 복붙 안내 */
export function BeginnerKitGuide({
  channel,
  className = "",
}: {
  channel: KitChannelKey;
  className?: string;
}) {
  const steps = KIT_STEPS[channel];
  if (!steps) return null;
  return (
    <section
      aria-label="초보용 1-2-3 복붙 안내"
      className={`rounded-2xl border border-mint/40 bg-mint-soft px-4 py-4 shadow-sm ${className}`}
    >
      <p className="flex flex-wrap items-center gap-1.5 text-[13.5px] font-bold text-mint-strong">
        <span className="rounded-full bg-navy px-2 py-0.5 text-[10.5px] font-bold text-mint">
          1-2-3
        </span>
        초보용 1-2-3 복붙 안내
      </p>
      <p className="mt-1 text-[12px] leading-relaxed text-ink/65">
        처음 해도 위에서부터 순서대로만 누르면 돼요. 복사 버튼은 각 항목 오른쪽 위에 있어요.
      </p>
      <StepList steps={steps} />
    </section>
  );
}

/** /studio — 각 채널 결과 아래 초보용 1-2-3 복붙 안내 */
export function BeginnerStudioGuide({
  channel,
  className = "",
}: {
  channel: PostChannel;
  className?: string;
}) {
  const steps = STUDIO_STEPS[channel];
  if (!steps) return null;
  return (
    <section
      aria-label="초보용 1-2-3 복붙 안내"
      className={`mt-5 rounded-2xl border border-mint/40 bg-mint-soft px-4 py-4 shadow-sm ${className}`}
    >
      <p className="flex flex-wrap items-center gap-1.5 text-[13.5px] font-bold text-mint-strong">
        <span className="rounded-full bg-navy px-2 py-0.5 text-[10.5px] font-bold text-mint">
          1-2-3
        </span>
        초보용 1-2-3 복붙 안내
      </p>
      <p className="mt-1 text-[12px] leading-relaxed text-ink/65">
        이 채널에 올릴 때는 이 순서대로만 하면 돼요. 위 복사 버튼으로 한 번에 붙여넣으세요.
      </p>
      <StepList steps={steps} />
    </section>
  );
}
