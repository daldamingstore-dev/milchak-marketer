import { findBannedWords } from "@/lib/bottleneck";
import type {
  ChannelKitInput,
  ChannelKitResult,
  KitChannelKey,
} from "@/types";

// 채널 3초 최적화: 6대 채널(인스타그램 · 스레드 · 네이버 플레이스 · 네이버 블로그 · 당근 비즈프로필 · 구글 비즈니스 프로필)의
// 실제 입력 칸 규격과, AI가 실패해도 바로 쓸 수 있는 기본 문구 틀.
// 재료 3칸(누구 / 불편 / 해결 숫자)만으로 만들고, 없는 사실은 지어내지 않습니다.

/**
 * 채널의 실제 입력 칸 하나.
 * - key: 결과가 담기는 자리. 기본 4칸은 intro · keywords · news · booking,
 *   그 밖의 채널별 추가 칸은 result.extras[key] 에 담깁니다(스레드 displayName, 블로그 blogName · nickname · categories).
 */
export interface KitFieldSpec {
  key: string;
  /** 화면·카드에 보이는 입력 칸 이름 */
  label: string;
  kind: "text" | "list";
  /** text: 전체 글자 수 제한 · list: 항목 1개당 글자 수 제한 */
  max: number;
  /** list만: 최소·최대 개수 */
  min?: number;
  maxItems?: number;
  /** list만: 해시태그(#으로 시작하고 공백으로 이어 붙임) 여부 */
  hashtag?: boolean;
  /** 이 칸에 붙여넣는 위치 한 줄 안내 */
  guide: string;
  /** 추가 칸(extras)에 붙는 짧은 팁 */
  tip?: string;
  /** AI 프롬프트에 넣는 이 칸 전용 작성 지시 */
  promptHint: string;
}

export interface KitChannelSpec {
  key: KitChannelKey;
  label: string;
  emoji: string;
  /** 채널 선택 카드에 붙는 짧은 배지 (예: 동네 검색) */
  badge: string;
  /** 채널 한 줄 설명 */
  tagline: string;
  /** 이 채널에 붙여 넣는 곳 */
  where: string;
  /** 실제 입력 칸 목록. 화면·카드·프롬프트가 모두 이 순서를 따릅니다. */
  fields: KitFieldSpec[];
  /** 규격 요약 한 줄 */
  spec: string;
  /** 키워드 조합에 쓰는 지역 별칭 (예: 성수동 맛집 · 성수동 이야기) */
  areaNoun: string;
  tips: string[];
  placeholders: { who: string; pain: string; proof: string };
}

export const KIT_CHANNELS: KitChannelSpec[] = [
  {
    key: "instagram",
    label: "인스타그램",
    emoji: "📸",
    badge: "브랜딩",
    tagline: "프로필 첫 3줄과 첫 장으로 저장·DM을 부르는 채널",
    where: "프로필 → 이름 칸 · 소개글 · 게시물 캡션",
    areaNoun: "맛집",
    fields: [
      {
        key: "intro",
        label: "3초 소개글 (프로필 바이오)",
        kind: "text",
        max: 150,
        guide: "프로필 편집 > 소개글(바이오) 칸에 붙여넣고, 이름 칸에는 대표 키워드를 넣으세요",
        promptHint:
          "프로필 소개글(바이오). 2~3줄. 첫 줄에 '누구를 위한 곳'인지, 마지막 줄에 예약·DM 안내. 첫 문장에 손님이 끝까지 읽을 이유가 보이게.",
      },
      {
        key: "news",
        label: "인스타 캡션 (소식글)",
        kind: "text",
        max: 600,
        guide: "새 게시물 > 캡션 칸에 붙여넣으세요 (첫 줄이 후킹)",
        promptHint:
          "인스타 캡션. 첫 줄 후킹, 줄바꿈으로 읽기 쉽게, 마지막에 행동 안내와 해시태그.",
      },
      {
        key: "keywords",
        label: "대표 해시태그",
        kind: "list",
        max: 20,
        min: 5,
        maxItems: 10,
        hashtag: true,
        guide: "게시물 캡션 맨 아래 또는 첫 댓글에 붙여넣으세요",
        promptHint:
          "대표 해시태그 5~10개. 각 항목은 #으로 시작하는 공백 없는 짧은 말.",
      },
      {
        key: "booking",
        label: "예약 안내 문구",
        kind: "text",
        max: 120,
        guide: "프로필 링크(리틀리 등) 상단 안내 · 자동 DM 문구에 붙여넣으세요",
        promptHint:
          "예약 안내 문구 2~3줄. 인스타그램에서 실제로 누를 수 있는 행동(DM·프로필 링크)으로 안내.",
      },
    ],
    spec: "바이오 150자 이내 2~3줄 · 해시태그 5~10개 · 캡션 600자 이내 · DM/링크 안내",
    tips: [
      "바이오 1줄에는 '누구를 위한 곳'을, 마지막 줄에는 예약·DM 안내를 넣으세요.",
      "첫 장 사진과 첫 줄 후킹이 스크롤을 멈추게 해요.",
      "해시태그는 지역·업종·타깃을 섞어 5~10개면 충분해요.",
    ],
    placeholders: {
      who: "예) 대구 20대 여성, 향 좋은 디저트를 찾는 분",
      pain: "예) 선물용으로 예쁘데 맛도 있는 디저트를 못 찾겠어요",
      proof: "예) 하루 소량 30개 한정 수제, 후기 4.9점",
    },
  },
  {
    key: "threads",
    label: "스레드",
    emoji: "🧵",
    badge: "대화·공감",
    tagline: "짧은 대화로 팬을 만드는 프로필과 고정 첫 글",
    where: "프로필 편집 → 이름(표시 이름) · 소개글 · 고정 첫 글",
    areaNoun: "이야기",
    fields: [
      {
        key: "displayName",
        label: "표시 이름",
        kind: "text",
        max: 30,
        guide: "스레드 앱 > 프로필 편집 > 이름(표시 이름) 칸에 붙여넣으세요",
        tip: "표시 이름은 프로필 맨 위와 검색 결과에 보여요. '지역 + 가게 이름 + 누구를 위한 곳'을 30자 안에 넣으세요.",
        promptHint:
          "표시 이름. 30자 이내 한 줄. '지역 + 가게 이름 + 누구를 위한 곳'을 담아 스레드 검색에도 걸리게.",
      },
      {
        key: "intro",
        label: "프로필 소개글 (바이오)",
        kind: "text",
        max: 150,
        guide: "프로필 편집 > 소개글 칸에 붙여넣으세요 (3줄 이내)",
        promptHint:
          "프로필 소개글(바이오). 2~3줄. 첫 줄에 '누구를 위한 곳'인지, 마지막 줄에 댓글·DM 안내. 첫 문장에 손님이 끝까지 읽을 이유가 보이게.",
      },
      {
        key: "news",
        label: "고정 첫 글 (고정 스레드)",
        kind: "text",
        max: 500,
        guide:
          "새 스레드 작성 > 본문에 붙여넣고 게시한 뒤, 게시물 오른쪽 위 ⋯ > '프로필에 고정'을 누르세요",
        promptHint:
          "고정 첫 글(고정 스레드). 첫 줄은 공감 훅, 3~4개의 짧은 문단, 마지막은 질문이나 저장할 이유로 끝맺음. 소개글·캡션과 문장을 겹치지 않게.",
      },
      {
        key: "keywords",
        label: "대화 주제 키워드·태그",
        kind: "list",
        max: 20,
        min: 5,
        maxItems: 8,
        guide:
          "새 스레드 작성 > 주제 태그 선택 칸에 1개를 넣고, 나머지는 다음 글 주제로 돌려 쓰세요 (주제 태그는 게시물마다 1개)",
        tip: "주제 태그는 게시물마다 1개만 넣을 수 있어요(최대 50자). 나머지는 다음 스레드의 주제로 돌려 쓰세요.",
        promptHint:
          "대화 주제 키워드·태그 5~8개. 각 항목은 # 없이 20자 이내의 짧은 말. 첫 항목은 '지역+가게 이름' 조합.",
      },
      {
        key: "booking",
        label: "첫 댓글 안내 · DM 링크 CTA",
        kind: "text",
        max: 150,
        guide:
          "고정 첫 글에 달아 둔 첫 댓글과, 프로필 링크(DM·예약) 안내 문구에 붙여넣으세요",
        promptHint:
          "첫 댓글 안내 · DM 링크 CTA. 2~3줄. 첫 댓글에 무엇을 남기면 되는지 + DM·프로필 링크로 예약·문의 안내.",
      },
    ],
    spec:
      "표시 이름 30자 이내 · 소개글 150자 이내 · 고정 첫 글 500자 이내 · 주제 키워드 5~8개 · 첫 댓글 CTA 150자 이내",
    tips: [
      "표시 이름에 '지역 + 가게 이름'을 넣으면 스레드 검색에서 찾기 쉬워요.",
      "고정 첫 글은 '누구를 위한 곳인지 → 우리가 덜어 주는 불편 → 저장할 이유' 순서로 3~4문단이면 충분해요.",
      "질문으로 끝맺으면 댓글이 붙고, 그 댓글이 다음 글의 글감이 돼요.",
    ],
    placeholders: {
      who: "예) 성수동에서 아침을 해결할 3040 직장인",
      pain: "예) 매일 아침 뭐 먹을지 고민이고 줄 서기 싫어요",
      proof: "예) 모바일 주문 후 3분 픽업, 하루 40판 한정",
    },
  },
  {
    key: "place",
    label: "네이버 플레이스",
    emoji: "📍",
    badge: "동네 검색",
    tagline: "지역 검색에서 손님이 가장 먼저 보는 가게 소개",
    where: "플레이스 관리 → 기본 정보 → 소개글 · 소식",
    areaNoun: "가게",
    fields: [
      {
        key: "intro",
        label: "3초 소개글 (플레이스 소개)",
        kind: "text",
        max: 500,
        guide: "스마트플레이스 > 업체정보 > 소개글 칸에 붙여넣으세요",
        promptHint:
          "플레이스 소개글. 첫 문장에 '지역+업종+대표 상품'. 사진이 없어도 읽히는 정보형 문단 2~3개.",
      },
      {
        key: "news",
        label: "플레이스 소식글",
        kind: "text",
        max: 500,
        guide: "스마트플레이스 > 소식 > 새 소식 쓰기 본문에 붙여넣으세요",
        promptHint:
          "플레이스 소식글. 사진이 없어도 읽히는 정보형 문단 2~3개 + 예약·문의 안내.",
      },
      {
        key: "keywords",
        label: "대표 키워드",
        kind: "list",
        max: 20,
        min: 5,
        maxItems: 5,
        guide: "스마트플레이스 > 업체정보 > 대표 키워드 5개 입력 슬롯에 순서대로 넣으세요",
        promptHint: "대표 키워드 5개. 검색에 쓰일 짧은 단어(띄어쓰기 최소).",
      },
      {
        key: "booking",
        label: "예약 안내 문구",
        kind: "text",
        max: 120,
        guide: "스마트플레이스 > 예약 > 예약 안내 문구 · 톡톡 자동응답에 붙여넣으세요",
        promptHint:
          "예약 안내 문구 2~3줄. 플레이스의 [예약] 버튼·[톡톡 문의]로 예약·문의하는 방법 안내.",
      },
    ],
    spec: "소개글 500자 이내 · 키워드 5개 · 소식 500자 이내 · 예약 안내 2~3줄",
    tips: [
      "첫 문장에 '지역 + 업종 + 대표 상품'을 넣어야 검색에 걸려요.",
      "소식글에는 사진 2~3장과 예약·문의 방법을 꼭 넣으세요.",
      "예약 버튼 이름과 예약 안내 문구를 같은 말로 맞추세요.",
    ],
    placeholders: {
      who: "예) 구미 신평동 출근길 3040 직장인",
      pain: "예) 아침에 줄 서기 싫고 늦을까 봐 불안해요",
      proof: "예) 모바일 주문 후 평균 3분 픽업, 하루 40잔",
    },
  },
  {
    key: "blog",
    label: "네이버 블로그",
    emoji: "📝",
    badge: "검색 유입",
    tagline: "네이버 검색에서 찾아오는 손님을 맞는 블로그 간판",
    where:
      "블로그 관리 → 기본 설정(블로그명 · 별명 · 소개글) · 카테고리 관리 · 글 하단 서명",
    areaNoun: "맛집",
    fields: [
      {
        key: "blogName",
        label: "블로그명 (SEO)",
        kind: "text",
        max: 25,
        guide: "블로그 관리 > 기본 설정 > 블로그명 칸에 붙여넣으세요",
        tip: "블로그명은 블로그 맨 위와 검색 결과에 보여요. '지역 + 가게 이름 + 대표 상품'을 25자 안에 넣으세요.",
        promptHint:
          "블로그명. 25자 이내 한 줄. '지역 + 가게 이름 + 대표 상품·업종'을 넣어 네이버 검색에 걸리게.",
      },
      {
        key: "nickname",
        label: "별명 (닉네임)",
        kind: "text",
        max: 10,
        guide: "블로그 관리 > 기본 설정 > 별명 칸에 붙여넣으세요",
        tip: "별명은 글과 댓글에 보이는 이름이에요. 10자 안에 가게 이름이나 '지역 + 가게'로 통일하세요.",
        promptHint:
          "별명(닉네임). 10자 이내. 글과 댓글에 보이는 이름. 가게 이름 또는 '지역+가게' 짧은 형태.",
      },
      {
        key: "intro",
        label: "블로그 소개글",
        kind: "text",
        max: 200,
        guide: "블로그 관리 > 기본 설정 > 소개글 칸에 붙여넣으세요",
        promptHint:
          "블로그 소개글. 2~3문장. 누구를 위한 곳인지, 무엇을 덜어 주는지, 이 블로그에 무엇을 기록할지. 첫 문장에 지역+업종+대표 상품.",
      },
      {
        key: "categories",
        label: "추천 카테고리 구조",
        kind: "list",
        max: 16,
        min: 5,
        maxItems: 5,
        guide:
          "블로그 관리 > 카테고리 관리 > 카테고리 추가로 5개를 순서대로 만드세요 (이름은 16자 이내)",
        tip: "카테고리 이름도 검색 재료가 돼요. 손님이 묻는 말과 '지역 + 상품'을 이름으로 쓰세요.",
        promptHint:
          "추천 카테고리 5개. 각 항목은 16자 이내. 글감을 나누는 틀(가게 이야기·대표 상품·고객 후기·예약·이용 안내·지역 소식 등)을 우리 가게에 맞게.",
      },
      {
        key: "keywords",
        label: "대표 해시태그·키워드",
        kind: "list",
        max: 20,
        min: 5,
        maxItems: 10,
        hashtag: true,
        guide:
          "글쓰기 > 태그 입력에 5~10개를 넣고, 본문 첫 문단에도 대표 키워드를 한 번 넣으세요",
        promptHint:
          "대표 해시태그·키워드 5~10개. 각 항목은 #으로 시작하는 공백 없는 짧은 말.",
      },
      {
        key: "booking",
        label: "하단 공통 서명 · 문의 링크",
        kind: "text",
        max: 200,
        guide:
          "글쓰기 > 글쓴이 서명(하단 공통 서명) 또는 글 끝 문의 안내 칸에 붙여넣으세요",
        promptHint:
          "하단 공통 서명·문의 링크. 3~4줄. 네이버 플레이스·인스타그램·카카오톡 채널로 이어지는 안내. 아이디·주소는 입력에 없으니 [ ] 자리표시자로 두고 지어내지 않는다.",
      },
    ],
    spec:
      "블로그명 25자 이내 · 별명 10자 이내 · 소개글 200자 이내 · 카테고리 5개(16자 이내) · 해시태그 5~10개 · 하단 서명 200자 이내",
    tips: [
      "블로그명·별명·카테고리 이름이 모두 검색 재료가 돼요. 지역과 대표 상품을 빼지 마세요.",
      "카테고리 5개는 글감을 나누는 틀 그대로예요. 새 글을 쓸 때마다 어느 카테고리에 넣을지 먼저 정하세요.",
      "글 끝 서명을 같은 문구로 고정하면 플레이스·인스타·카톡 채널로 손님이 자연스럽게 이어져요.",
    ],
    placeholders: {
      who: "예) 성수동에서 아이 간식을 찾는 학부모",
      pain: "예) 매일 사 주는 간식이 마음에 안 들어요",
      proof: "예) 방부제 없이 매일 아침 굽는 빵 12종",
    },
  },
  {
    key: "daangn",
    label: "당근 비즈프로필",
    emoji: "🥕",
    badge: "동네 단골",
    tagline: "동네 이웃에게 단골로 다가가는 우리 동네 가게",
    where: "당근 비즈프로필 → 가게 소개 · 소식",
    areaNoun: "가게",
    fields: [
      {
        key: "intro",
        label: "3초 소개글 (동네 한 줄 소개)",
        kind: "text",
        max: 120,
        guide: "당근 비즈프로필 > 가게 관리 > 한 줄 소개 칸에 붙여넣으세요",
        promptHint:
          "동네 한 줄 소개. 이웃에게 말 걸듯 편한 말투. 첫 문장에 동네 이름과 가게 이름.",
      },
      {
        key: "news",
        label: "당근 소식글",
        kind: "text",
        max: 400,
        guide: "당근 비즈프로필 > 소식 > 새 소식 쓰기 본문에 붙여넣으세요",
        promptHint:
          "당근 소식글. 동네 이웃에게 말 걸듯 편하게. '단골 혜택·예약 방법'을 한 줄 넣기.",
      },
      {
        key: "keywords",
        label: "대표 키워드",
        kind: "list",
        max: 20,
        min: 5,
        maxItems: 5,
        guide: "당근 비즈프로필 > 키워드 설정 · 카테고리에 순서대로 넣으세요",
        promptHint: "대표 키워드 5개. 검색에 쓰일 짧은 단어(띄어쓰기 최소).",
      },
      {
        key: "booking",
        label: "예약 안내 문구",
        kind: "text",
        max: 120,
        guide: "당근 비즈프로필 > 채팅 > 자동 응답 메시지에 붙여넣으세요",
        promptHint:
          "동네 채팅 예약 안내 문구 2~3줄. 당근 채팅으로 '예약'이라고 보내면 된다는 식으로 안내.",
      },
    ],
    spec: "한 줄 소개 120자 이내 · 키워드 5개 · 소식 400자 이내 · 채팅 예약 안내",
    tips: [
      "이웃에게 말 걸듯 편한 말투로 쓰세요.",
      "소식글에 '단골 혜택·예약 방법'을 한 줄 넣으세요.",
      "첫 문장에 동네 이름과 가게 이름을 넣으면 눈에 잘 띄어요.",
    ],
    placeholders: {
      who: "예) 구미 신평동 초등학생 학부모",
      pain: "예) 퇴근 후 저녁 메뉴 고민이 매일 고민이에요",
      proof: "예) 국내산 재료로 매일 아침 직접 만드는 반찬 12가지",
    },
  },
  {
    key: "google",
    label: "구글 비즈니스 프로필",
    emoji: "🗺️",
    badge: "지도·검색",
    tagline: "지도·검색에서 길 찾는 손님에게 시설·영업 정보 전달",
    where: "구글 비즈니스 프로필 → 정보 → 업체 설명 · 새 소식",
    areaNoun: "가게",
    fields: [
      {
        key: "intro",
        label: "3초 소개글 (업체 설명)",
        kind: "text",
        max: 750,
        guide: "구글 비즈니스 프로필 > 정보 > 업체 설명 칸에 붙여넣으세요",
        promptHint:
          "업체 설명. 첫 문장에 '어디·무엇·누구를 위한 곳'. 영업시간·주차·예약 방법은 입력에 있을 때만 적습니다.",
      },
      {
        key: "news",
        label: "구글 새 소식",
        kind: "text",
        max: 500,
        guide: "구글 비즈니스 프로필 > 새 소식(게시물) 작성 본문에 붙여넣으세요",
        promptHint:
          "구글 새 소식. 정보형 문단 2~3개 + [전화]·[웹사이트]·[길찾기] 버튼으로 이어지는 안내.",
      },
      {
        key: "keywords",
        label: "대표 키워드",
        kind: "list",
        max: 20,
        min: 5,
        maxItems: 5,
        guide: "구글 비즈니스 프로필 > 정보 > 서비스·상품 / 카테고리·검색어로 등록하세요",
        promptHint: "대표 키워드 5개. 검색에 쓰일 짧은 단어(띄어쓰기 최소).",
      },
      {
        key: "booking",
        label: "예약 안내 문구",
        kind: "text",
        max: 120,
        guide: "구글 비즈니스 프로필 > 예약 링크 · 전화 안내 문구에 붙여넣으세요",
        promptHint:
          "예약 안내 문구 2~3줄. 구글 비즈니스 프로필의 [전화]·[웹사이트]·[길찾기] 버튼으로 안내.",
      },
    ],
    spec: "업체 설명 750자 이내 · 키워드 5개 · 새 소식 500자 이내 · 길찾기/전화 안내",
    tips: [
      "손님이 지도에서 찾을수록 '어디·무엇·어떻게 가는지'가 분명해야 해요.",
      "영업시간·주차·예약 방법을 빠짐없이 적으세요.",
      "새 소식을 한 달에 1~2번 올리면 노출에 도움이 돼요.",
    ],
    placeholders: {
      who: "예) 구미 원평동 점심 약속이 있는 직장인",
      pain: "예) 주차할 곳이 없어 약속 장소를 고르기 어려워요",
      proof: "예) 매장 앞 주차 6대 무료, 점심 예약 5분 컷",
    },
  },
];

export const KIT_CHANNEL_MAP: Record<KitChannelKey, KitChannelSpec> =
  Object.fromEntries(KIT_CHANNELS.map((c) => [c.key, c])) as Record<
    KitChannelKey,
    KitChannelSpec
  >;

export const KIT_CHANNEL_KEYS: KitChannelKey[] = KIT_CHANNELS.map((c) => c.key);

export function isKitChannel(v: unknown): v is KitChannelKey {
  return KIT_CHANNELS.some((c) => c.key === v);
}

/** 채널 규격에서 입력 칸 하나를 찾습니다 (없으면 undefined) */
export function kitFieldOf(
  spec: KitChannelSpec,
  key: string,
): KitFieldSpec | undefined {
  return spec.fields.find((f) => f.key === key);
}

/** 받침 유무에 맞는 조사 붙이기 (은/는, 을/를, 이/가, 으로/로) */
export function hasBatchim(word: string): boolean {
  const chars = Array.from(word.trim()).reverse();
  const last = chars.find((c) => /[0-9A-Za-z가-힣]/.test(c));
  if (!last) return false;
  const code = last.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}

export function josa(
  word: string,
  withBatchim: string,
  withoutBatchim: string,
): string {
  return `${word}${hasBatchim(word) ? withBatchim : withoutBatchim}`;
}

export const cleanText = (v: unknown, max = 120): string =>
  typeof v === "string"
    ? Array.from(v.replace(/\s+/g, " ").trim())
        .slice(0, max)
        .join("")
    : "";

const short = (s: string, n: number) => Array.from(s).slice(0, n).join("").trim();

/** 글자 수 제한 안에서 낱말 경계에 가깝게 자릅니다 (키워드·한 줄 문구용) */
function clipPhrase(s: string, n: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  const chars = Array.from(t);
  if (chars.length <= n) return t;
  const sliced = chars.slice(0, n).join("");
  const sp = sliced.lastIndexOf(" ");
  return (sp >= Math.floor(n / 2) ? sliced.slice(0, sp) : sliced).trim();
}

function unique(list: string[]): string[] {
  return [...new Set(list.map((s) => s.trim()).filter(Boolean))];
}

function buildKeywords(input: ChannelKitInput, spec: KitChannelSpec): string[] {
  const kw = kitFieldOf(spec, "keywords");
  const maxItems = kw?.maxItems ?? 5;
  const minItems = kw?.min ?? Math.min(5, maxItems);
  const brand = input.brandName.trim() || "우리 가게";
  const base = unique([
    input.area && brand ? `${input.area} ${brand}` : brand,
    input.area ? `${input.area} ${spec.areaNoun}` : "",
    clipPhrase(input.who, 18),
    clipPhrase(input.pain, 18),
    clipPhrase(input.proof, 18),
    brand,
    input.area,
  ]);
  const picked = base.slice(0, maxItems);
  const fallbackFill = [
    "동네가게",
    "예약가능",
    "리뷰이벤트",
    "신메뉴",
    "오늘의추천",
    "단골혜택",
    "이용안내",
  ];
  let i = 0;
  while (picked.length < minItems && i < fallbackFill.length) {
    const f = fallbackFill[i++];
    if (!picked.includes(f)) picked.push(f);
  }
  if (kw?.hashtag) {
    return picked.map((k) => `#${k.replace(/[^0-9A-Za-z가-힣]/g, "") || "가게"}`);
  }
  return picked;
}

/** AI 없이도 쓸 수 있는 기본 문구 (재료 3칸 + 가게 이름·지역만 사실로 사용) */
export function buildFallbackKit(input: ChannelKitInput): ChannelKitResult {
  const spec = KIT_CHANNEL_MAP[input.channel];
  const who = cleanText(input.who, 120) || "동네 손님";
  const pain = cleanText(input.pain, 120) || "찾기 어려웠던 불편";
  const proof = cleanText(input.proof, 120) || "직접 만든 대표 상품";
  const brand = cleanText(input.brandName, 40) || "우리 가게";
  const area = cleanText(input.area, 30);
  const areaBrand = area ? `${area} ${brand}` : brand;
  const keywords = buildKeywords({ ...input, who, pain, proof, brandName: brand, area }, spec);
  const introMax = kitFieldOf(spec, "intro")?.max ?? 500;
  const newsMax = kitFieldOf(spec, "news")?.max ?? 0;
  const cut = (s: string, max: number) => Array.from(s).slice(0, max).join("");

  if (input.channel === "instagram") {
    const bio = `📍 ${area ? `${area} · ` : ""}${short(who, 24)}\n${short(pain, 26)} → ${short(proof, 30)}\n👇 예약·문의는 DM/프로필 링크`;
    const intro = Array.from(bio).slice(0, introMax).join("");
    const tags = keywords.join(" ");
    return {
      intro,
      keywords,
      news: `${short(pain, 30)} 고민, ${area ? `${area} ` : ""}${brand}가 덜어 드려요.\n\n${proof}.\n${who}께 딱 맞는 선택이에요.\n\n👉 예약·문의: DM 또는 프로필 링크\n${tags}`.slice(0, newsMax),
      booking: "예약·문의는 DM 또는 프로필 링크로 편하게 남겨 주세요. 가능한 시간을 바로 안내해 드려요.",
    };
  }

  if (input.channel === "threads") {
    const intro = cut(
      `📍 ${area ? `${area} · ` : ""}${brand}\n${clipPhrase(pain, 30)} → ${clipPhrase(proof, 34)}\n👇 궁금한 점은 댓글·DM으로`,
      introMax,
    );
    const news = cut(
      `${josa(clipPhrase(who, 30), "이라면", "라면")} 한 번쯤 겪어 봤을 고민이에요.\n"${clipPhrase(pain, 50)}"\n\n${josa(areaBrand, "은", "는")} ${josa(clipPhrase(proof, 50), "으로", "로")} 이 고민을 덜어 드려요.\n\n· ${proof}\n· ${area ? `${area}에서 가까이 만나요` : "가까이에서 만나요"}\n· 궁금한 점은 댓글로 편하게 물어봐 주세요\n\n저장해 두고 필요할 때 다시 찾아 주세요.`,
      newsMax,
    );
    return {
      intro,
      keywords,
      news,
      booking:
        "궁금한 점은 첫 댓글에 편하게 남겨 주세요. 예약·문의는 프로필의 DM 링크로 보내 주시면 가능한 시간을 바로 안내해 드려요.",
      extras: {
        displayName: cut(`${brand} · ${clipPhrase(who, 14)}`, 30),
      },
    };
  }

  if (input.channel === "blog") {
    const intro = cut(
      `${areaBrand} 공식 블로그입니다. ${josa(clipPhrase(who, 30), "이", "가")} 겪는 "${clipPhrase(pain, 50)}" 고민을 ${josa(clipPhrase(proof, 50), "으로", "로")} 덜어 드려요. ${area ? `${area}에서 ` : ""}찾기 쉬운 이용 안내와 새 소식을 차곡차곡 기록합니다.`,
      introMax,
    );
    const nickFull = area ? `${area} ${brand}` : brand;
    const nickname = cut(
      Array.from(nickFull).length <= 10 ? nickFull : brand,
      10,
    );
    const booking = cut(
      [
        `📍 네이버 플레이스: "${areaBrand}" 검색`,
        "📸 인스타그램: @[인스타그램 아이디]",
        "💬 카카오톡 채널: [카카오톡 채널 이름]",
        "예약·문의: [예약 링크]",
      ].join("\n"),
      200,
    );
    return {
      intro,
      keywords,
      news: "",
      booking,
      extras: {
        blogName: cut(`${areaBrand} 공식 블로그`, 25),
        nickname,
        categories: [
          cut(`${brand} 이야기`, 16),
          "대표 상품·메뉴",
          "고객 후기",
          "예약·이용 안내",
          area ? cut(`${area} 소식`, 16) : "지역 소식",
        ],
      },
    };
  }

  if (input.channel === "daangn") {
    const intro = Array.from(
      `동네 이웃을 위한 ${brand}. ${who}의 "${short(pain, 22)}" 고민을 ${josa(clipPhrase(proof, 30), "으로", "로")} 덜어 드려요.`,
    )
      .slice(0, introMax)
      .join("");
    return {
      intro,
      keywords,
      news: `${area ? `${area} 이웃님들, ` : "이웃님들, "}${brand} 소식이에요.\n\n${josa(who, "께서", "께서")} 자주 겪는 "${pain}".\n저희는 ${josa(proof, "으로", "로")} 이 고민을 덜어 드립니다.\n\n· ${proof}\n· ${area ? `${area}에서 ` : ""}편하게 들러 주세요\n· 채팅으로 "예약"이라고 보내 주시면 가능한 시간을 바로 안내해 드려요.`
        .slice(0, newsMax),
      booking:
        '당근 채팅으로 "예약"이라고 보내 주시면 가능한 시간을 바로 안내해 드려요.',
    };
  }

  if (input.channel === "google") {
    return {
      intro: `${areaBrand} · ${josa(who, "을", "를")} 위한 가게입니다. ${pain} 고민을 ${josa(proof, "으로", "로")} 덜어 드립니다. 방문 전 전화나 예약으로 편하게 문의해 주세요.`
        .slice(0, introMax),
      keywords,
      news: `${areaBrand} 새 소식입니다.\n\n${josa(who, "이라면", "라면")} 누구나 한 번쯤 겪는 ${pain}.\n${josa(areaBrand, "은", "는")} ${josa(proof, "으로", "로")} 이 고민을 덜어 드립니다.\n\n· ${proof}\n· 방문 전 [전화] 또는 [웹사이트] 버튼으로 예약·문의\n· [길찾기] 버튼으로 바로 오실 수 있어요.`
        .slice(0, newsMax),
      booking:
        "방문 전 [전화] 또는 [웹사이트] 버튼으로 예약·문의해 주세요. [길찾기] 버튼으로 바로 오실 수 있어요.",
    };
  }

  // 네이버 플레이스
  return {
    intro: `${josa(areaBrand, "은", "는")} ${josa(who, "을", "를")} 위한 가게입니다. ${pain} 고민을 ${josa(proof, "으로", "로")} 덜어 드립니다. 대표 상품과 예약 방법은 아래에서 한눈에 확인하세요.`
      .slice(0, introMax),
    keywords,
    news: `${areaBrand} 소식입니다.\n\n${josa(who, "이라면", "라면")} 한 번쯤 겪는 ${pain}.\n저희는 ${josa(proof, "으로", "로")} 이 고민을 덜어 드립니다.\n\n✔ ${proof}\n✔ ${area ? `${area}에서 가까운 곳` : "편하게 들를 수 있는 곳"}\n✔ 예약·문의: 플레이스 [예약] 또는 [톡톡 문의]\n\n사진을 준비해 두었으니 편하게 둘러보세요.`
      .slice(0, newsMax),
    booking:
      "네이버 플레이스의 [예약] 버튼 또는 [톡톡 문의]로 편하게 남겨 주세요. 희망 시간을 알려 주시면 바로 확인해 드려요.",
  };
}

/** 결과 칸 하나를 꺼냅니다 (예전 저장 데이터에 없는 칸이면 빈 값) */
export function kitFieldValue(
  result: ChannelKitResult | null | undefined,
  key: string,
): string | string[] {
  if (!result) return key === "keywords" ? [] : "";
  if (key === "intro") return result.intro ?? "";
  if (key === "keywords") return Array.isArray(result.keywords) ? result.keywords : [];
  if (key === "news") return result.news ?? "";
  if (key === "booking") return result.booking ?? "";
  const v = result.extras?.[key];
  if (Array.isArray(v)) return v;
  return typeof v === "string" ? v : "";
}

/** 복사 버튼에 담는 한 덩어리 글 (목록은 해시태그면 공백, 아니면 쉼표로 이어 붙임) */
export function kitFieldCopyText(
  field: KitFieldSpec,
  result: ChannelKitResult | null | undefined,
): string {
  const v = kitFieldValue(result, field.key);
  if (Array.isArray(v)) return v.join(field.hashtag ? " " : ", ");
  return v;
}

/** 글자 수 제한을 짧은 말로 (예: "150자", "5~10개") */
export function kitFieldLimitText(field: KitFieldSpec): string {
  if (field.kind === "list") {
    const min = field.min ?? 1;
    const max = field.maxItems ?? min;
    return max > min ? `${min}~${max}개` : `${max}개`;
  }
  return `${field.max.toLocaleString("ko-KR")}자`;
}

/** 결과가 규격(길이·개수·빈 칸·금지어)에 맞는지 검사. 틀리면 null → 기본 문구 사용 */
export function validateKitResult(
  raw: unknown,
  channel: KitChannelKey,
): ChannelKitResult | null {
  const spec = KIT_CHANNEL_MAP[channel];
  const o = (raw ?? {}) as Record<string, unknown>;
  const extrasRaw = (
    o.extras && typeof o.extras === "object" && !Array.isArray(o.extras)
      ? o.extras
      : {}
  ) as Record<string, unknown>;
  const result: ChannelKitResult = { intro: "", keywords: [], news: "", booking: "" };
  const extras: Record<string, string | string[]> = {};
  // 글자 수 여유: 기존 규격(소개글 +20자, 소식글 +40자)과 같은 느낌으로 두되,
  // 30자 이하의 짧은 칸(표시 이름·별명·카테고리)은 실제 플랫폼 제한이 빡빡해 +4자만 허용합니다.
  const tolerance = (max: number) =>
    max <= 30 ? 4 : Math.max(20, Math.min(40, Math.ceil(max * 0.08)));

  for (const f of spec.fields) {
    const isCore =
      f.key === "intro" || f.key === "keywords" || f.key === "news" || f.key === "booking";
    const src = isCore ? o[f.key] : (extrasRaw[f.key] ?? o[f.key]);
    if (f.kind === "list") {
      const list = Array.isArray(src)
        ? unique(
            src
              .filter((k): k is string => typeof k === "string")
              .map((k) => k.trim()),
          )
        : [];
      if (list.length === 0) return null;
      if (
        f.key !== "keywords" &&
        list.some((k) => Array.from(k).length > f.max + tolerance(f.max))
      ) {
        return null;
      }
      const capped = list.slice(0, f.maxItems ?? list.length);
      if (f.key === "keywords") result.keywords = capped;
      else extras[f.key] = capped;
    } else {
      const text = typeof src === "string" ? src.trim() : "";
      if (!text) return null;
      if (Array.from(text).length > f.max + tolerance(f.max)) return null;
      if (f.key === "intro" || f.key === "news" || f.key === "booking") {
        result[f.key] = text;
      } else {
        extras[f.key] = text;
      }
    }
  }
  if (!result.intro || result.keywords.length === 0 || !result.booking) return null;
  const allText = [
    result.intro,
    result.news,
    result.booking,
    ...result.keywords,
    ...Object.values(extras).flat(),
  ].join("\n");
  if (findBannedWords(allText).length > 0) return null;
  if (Object.keys(extras).length > 0) result.extras = extras;
  return result;
}

/** 채널별 결과를 화면 표시용 글자 수 제한에 맞게 자릅니다(넘으면 표시만 경고) */
export function textLength(s: string): number {
  return Array.from(s).length;
}

/** SEO · GEO · AEO 최적화가 반영되는 이유 한 줄 */
export const SEO_GEO_AEO_NOTE =
  "SEO(네이버 검색) · GEO(AI 검색 추천) · AEO(답변 엔진 최적화)에 맞춰 키워드·질문형 문장·숫자 근거를 자동으로 반영했어요.";
