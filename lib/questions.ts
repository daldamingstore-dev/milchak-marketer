import type { Brand, BrandField } from "@/types";

export interface Question {
  key: BrandField;
  title: string;
  hint: string;
  placeholder: string;
  multiline?: boolean;
}

export const QUESTIONS: Question[] = [
  {
    key: "name",
    title: "가게 이름이 무엇인가요?",
    hint: "간판에 적힌 이름 그대로 적어 주세요.",
    placeholder: "예) 망원 아침빵",
  },
  {
    key: "category",
    title: "어떤 가게인가요?",
    hint: "업종과 대표 메뉴·서비스를 함께 적어 주세요.",
    placeholder: "예) 천연발효 빵집, 대표 메뉴는 무화과 깜빠뉴",
  },
  {
    key: "location",
    title: "가게는 어디에 있나요?",
    hint: "손님이 검색할 때 쓰는 동네 이름이면 좋아요.",
    placeholder: "예) 서울 마포구 망원동, 망원역 2번 출구 근처",
  },
  {
    key: "customer",
    title: "주로 어떤 손님이 오시나요?",
    hint: "나이, 오는 시간, 함께 오는 사람 등 떠오르는 대로 적어 주세요.",
    placeholder: "예) 출근 전 30대 직장인, 주말엔 아이와 오는 가족",
    multiline: true,
  },
  {
    key: "strength",
    title: "손님이 다시 오는 이유는 무엇일까요?",
    hint: "손님에게 실제로 들은 말이 있다면 그대로 적어 주세요.",
    placeholder: "예) 아침 7시에 열어서 출근길에 들르기 좋다는 말을 자주 들어요",
    multiline: true,
  },
  {
    key: "focus",
    title: "이번 달에 꼭 알리고 싶은 것이 있나요?",
    hint: "새 메뉴, 할인, 영업시간 변경 등 무엇이든 좋아요.",
    placeholder: "예) 12월 한정 슈톨렌 예약 시작",
    multiline: true,
  },
];

export const EMPTY_BRAND: Brand = {
  name: "",
  category: "",
  location: "",
  customer: "",
  strength: "",
  focus: "",
};
