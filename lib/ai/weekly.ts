import reportMock from "@/data/report.mock.json";
import { findBannedWords } from "@/lib/bottleneck";
import type {
  CardSlide,
  ChannelPost,
  PostChannel,
  StatementBrand,
  WeeklyFeedback,
  WeeklyTopic,
} from "@/types";
import { brandFactLines, FACT_RULES } from "./brandFacts";
import { callLlm, LlmError, type LlmImage, type LlmUsage } from "./llm";
import { extractJson } from "./schema";
import { withMilchakPromptV1, type MilchakPromptContext } from "./milchakPromptV1";

// 이번 주 글감 3개 × 6대 채널(인스타그램·스레드·네이버 플레이스·네이버 블로그·당근·구글) 완성 원고 + 카드뉴스 5장 문구.
// 글감마다 AI를 따로(동시에) 부릅니다: 한 번에 다 쓰면 블로그가 짧아지고 응답이 깨지기 쉬워서입니다.
// 글감마다 '보는 각도'를 달리 줘서 세 글감이 겹치지 않게 하고, 실패한 글감만 예시로 채웁니다.

const TIMEOUT_MS = 50_000;
const MAX_ATTEMPTS = 3;

/** 검사 기준(프롬프트 목표보다 조금 너그럽게) */
export const LIMITS = {
  instagramBody: { min: 300, max: 800 },
  hashtags: { min: 5, max: 10 },
  blogTotal: { min: 1100, max: 2400 },
  blogSection: { min: 280 },
  threadsLines: { min: 3, max: 4 },
} as const;

const ANGLES = [
  "[행동] 이번 달 목표(Q6)와 상품·이용 방법(Q1)을 소재로, 손님이 바로 해 볼 수 있는 행동(예약·주문·방문 방법 등)을 알려 주는 글감. 대표의 계기·맛·품질 이야기와 손님 후기는 쓰지 않습니다.",
  "[이야기] 대표의 계기와 기준(Q3)을 소재로, 이 가게가 왜 이렇게 하는지 보여 주는 글감. 예약·주문 방법 안내와 손님 후기 인용은 중심으로 삼지 않습니다.",
  "[손님] 핵심 타겟 고객(Q2)과 손님이 실제로 하는 말(Q4)을 소재로, 손님의 하루 장면에서 시작하는 글감. 대표의 계기·기준 이야기는 중심으로 삼지 않습니다.",
] as const;

export const WEEKLY_SYSTEM = `당신은 동네 소상공인의 SNS 글을 대신 써 주는 카피라이터입니다.
사장님이 오늘 그대로 복사해 올릴 수 있는 완성 원고를 씁니다. 글감 1개에 대해 6대 채널(인스타그램·스레드·네이버 플레이스·네이버 블로그·당근 비즈프로필·구글 비즈니스 프로필) 원고와 카드뉴스 문구를 씁니다.

${FACT_RULES}
- 이벤트·쿠폰·새소식의 혜택·기간·가격·수량이 [가게 정보]에 없으면 지어내지 말고 [혜택], [기간]처럼 대괄호 빈칸으로 남겨 사장님이 채우게 합니다.
- 리뷰 답글 예시는 손님이 남길 법한 리뷰를 가정한 '답글'만 씁니다(가짜 리뷰 본문을 만들지 않음).

[채널별 규칙]
- title: 글감 제목(25자 이내). why: 이번 주에 이 글감인 이유 1줄(50자 이내).
- instagram: hook = 첫 줄 훅 1문장(스크롤을 멈추게 하는 질문·장면). body = 공감 본문 400~480자(반드시 350자 이상). 짧은 문단 6~8개(문단마다 50~70자, 문단 사이 빈 줄): 손님의 상황 → 공감 → 대표의 이야기·기준 → 손님이 한 말 → 오늘 행동 순서. cta = 댓글·저장을 부르는 마지막 1~2문장. hashtags = 5~10개(# 없이 한 단어씩, 지역·업종·상품).
- blog: 네이버 블로그. title = 30자 이내, 지역·업종 검색 키워드 포함. intro = 도입 문단 120~200자. sections = 소제목 3개, 각 heading 은 검색 키워드가 들어간 소제목(20자 이내), 각 body 는 문장 8~10개로 된 400~480자 문단(반드시 380자 이상). outro = 행동 안내 마무리 100~150자. 전체 1,200~1,500자. keywords = 검색 키워드 5개.
- threads: lines = 구어체 3~4줄(각 1문장, 공감 훅으로 시작). question = 질문형 마무리 1문장(물음표로 끝남). keywords 5개.
- place: 네이버 플레이스. notice = 새소식/이벤트 공지 글 200~350자. review_replies = 단골 리뷰 답글 예시 2개(각 60~120자, 서로 다른 상황). checklist = 플레이스 세팅 체크 3가지(각 40자 이내, 바로 할 수 있는 일). keywords 5개.
- daangn: 당근 동네생활/비즈프로필 소식 글. post = 이웃에게 말하듯 200~350자. coupon = 단골 쿠폰 문구 1개(60자 이내, 혜택은 [혜택] 빈칸 허용). checklist = 당근 세팅 체크 3가지(각 40자 이내). keywords 5개.
- google: 구글 비즈니스 프로필 업데이트. text = 담백·명확한 3~4줄(대표 상품·강점·실제 후기 근거·영업시간) + '자세히 보기 / 예약 / 전화' 버튼 CTA 1개. keywords 5개.
- cards: 카드뉴스 5장. 1장 = 표지(질문·후킹, title 20자 이내), 2~4장 = 핵심 포인트(title 20자 이내 + body 60자 이내), 5장 = 마지막 행동 유도(CTA). 표지의 body 는 부제 1줄.
- 사장님이 알려 준 예약·문의 방법이 없으면 "DM으로 물어봐 주세요"처럼 일반적인 안내만 씁니다.

[SEO · GEO · AEO 최적화]
- SEO(네이버 검색): 제목·첫 문단·소제목·키워드에 '지역+업종+대표 상품' 검색 키워드를 자연스럽게 넣습니다.
- GEO(AI 검색 추천): AI가 인용하기 쉬운 사실 문장(누구를 위한 곳, 무엇을 잘하는지, 예약 방법)을 분명히 씁니다.
- AEO(답변 엔진 최적화): 질문-답 형식과 [가게 정보]에 있는 숫자 근거를 넣습니다(없는 숫자는 만들지 않음).
- 플랫폼별 글 내용·글자 수·말투를 완전히 다르게 씁니다.

[사진이 함께 오면]
사진에서 확실히 보이는 제품·색·분위기·공간만 원고와 카드에 자연스럽게 녹입니다. 사진에서 메뉴 이름·가격·재료를 추측하지 않습니다.

[출력] 설명 없이 JSON만.`;

const STR = { type: "string" };
const STRS = (min: number, max: number) => ({
  type: "array",
  items: STR,
  minItems: min,
  maxItems: max,
});
const obj = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
});
const TOPIC_SCHEMA = obj({
  title: STR,
  why: STR,
  instagram: obj({ hook: STR, body: STR, cta: STR, hashtags: STRS(5, 10) }),
  blog: obj({
    title: STR,
    intro: STR,
    sections: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: obj({ heading: STR, body: STR }),
    },
    outro: STR,
    keywords: STRS(5, 5),
  }),
  threads: obj({ lines: STRS(3, 4), question: STR, keywords: STRS(5, 5) }),
  place: obj({
    notice: STR,
    review_replies: STRS(2, 2),
    checklist: STRS(3, 3),
    keywords: STRS(5, 5),
  }),
  daangn: obj({
    post: STR,
    coupon: STR,
    checklist: STRS(3, 3),
    keywords: STRS(5, 5),
  }),
  google: obj({ text: STR, keywords: STRS(5, 5) }),
  cards: {
    type: "array",
    minItems: 5,
    maxItems: 5,
    items: obj({ title: STR, body: STR }),
  },
});

export interface WeeklyOptions {
  photo?: LlmImage | null;
  /** 이미 받은 글감 제목(겹치지 않게) */
  exclude?: string[];
  /** /checkup 결과(비즈니스 캔버스 · 가게 정보 · 비즈니스 DNA) 프롬프트 블록 */
  context?: string;
  /** 기록 탭 '이번 주 문의·저장·방문 변화 10초 체크' — 다음 주 추천에 반영 */
  feedback?: WeeklyFeedback | null;
  /** v1 프롬프트 슬롯(기억 카드 · 최근 캡처 수치 · 비즈니스 DNA · 오늘 재료) */
  promptCtx?: MilchakPromptContext;
}

export interface WeeklyRun {
  /** 3개 모두 실패하면 null. 일부만 실패하면 그 자리는 예시(example:true) */
  value: WeeklyTopic[] | null;
  usage: LlmUsage;
  model: string;
  ms: number;
}

const len = (s: string) => Array.from(s).length;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const strs = (v: unknown) =>
  Array.isArray(v) ? v.map(str).filter(Boolean) : [];
const tag = (s: string) => s.replace(/^#+/, "").replace(/\s+/g, "");

export function buildWeeklyUser(
  brand: StatementBrand,
  focus: string,
  angle: string,
  opts: WeeklyOptions,
  retryReason?: string,
): string {
  const lines = [
    "[가게 정보]",
    ...brandFactLines(brand),
    "",
    `[이번 주 병목 처방] ${focus}`,
    `[이 글감의 각도] ${angle}`,
    "세 글감은 서로 다른 각도로 동시에 만들어집니다. 제목에 다른 각도의 핵심 소재를 쓰지 말고, 이 각도만의 소재로 제목을 정하세요.",
  ];
  if (opts.context) {
    lines.push("", opts.context);
    lines.push(
      "→ 비즈니스 캔버스의 고객의 아픈 고민·원하는 결과·한 끗 차별점·재방문 장치를 손님의 언어로 녹여 글감을 만드세요.",
    );
  }
  if (opts.feedback) {
    const fb = opts.feedback;
    const trendWord = fb.trend === "up" ? "증가" : fb.trend === "down" ? "감소" : "유지";
    lines.push(
      "",
      `[지난주 성과 체크] 이번 주 문의·저장·방문 흐름: ${trendWord}${fb.bestTopic ? ` · 잘된 글감: "${fb.bestTopic}"` : ""}`,
    );
    if (fb.trend === "up") {
      lines.push(
        fb.bestTopic
          ? `→ 반응이 좋았어요. 잘된 글감 "${fb.bestTopic}"과 같은 결의 후속·심화 글감을 3개 중 최소 1개에 넣으세요.`
          : "→ 반응이 좋았어요. 이번 주에도 손님이 저장·문의할 만한 실용 글감을 우선하세요.",
      );
    } else if (fb.trend === "down") {
      lines.push(
        "→ 흐름이 줄었어요. 이전과 다른 손님·다른 상황을 소재로 삼아 3개 글감을 모두 새롭게 쓰세요.",
      );
    } else {
      lines.push(
        fb.bestTopic
          ? `→ 유지 중이에요. 잘된 글감 "${fb.bestTopic}"의 각도를 바꿔 한 단계 더 깊게 들어간 글감을 추천하세요.`
          : "→ 유지 중이에요. 잘된 일상 글감을 한 단계 더 구체적으로 확장해 보세요.",
      );
    }
  }
  if (opts.exclude?.length) {
    lines.push(
      `[겹치면 안 되는 기존 글감] ${opts.exclude.map((t) => `"${t}"`).join(", ")} — 주제와 제목이 겹치지 않는 새 글감으로 써 주세요.`,
    );
  }
  if (opts.photo)
    lines.push("[사진] 사장님이 올린 가게/제품 사진을 함께 보냅니다.");
  lines.push(
    "",
    "글감 1개와 6대 채널(인스타그램·스레드·네이버 플레이스·네이버 블로그·당근 비즈프로필·구글 비즈니스 프로필) 원고, 카드뉴스 5장 문구를 만들어 주세요.",
  );
  if (retryReason)
    lines.push(
      `직전 응답은 검사에 실패했습니다(${retryReason}). 조건을 지켜 다시 만들어 주세요.`,
    );
  return lines.join("\n");
}

type Checked = { ok: true; value: WeeklyTopic } | { ok: false; reason: string };

function checkTopic(raw: string): Checked {
  let d: Record<string, Record<string, unknown>>;
  try {
    d = extractJson(raw) as Record<string, Record<string, unknown>>;
  } catch (e) {
    return {
      ok: false,
      reason: `JSON 형식이 아님(${e instanceof Error ? e.message.slice(0, 60) : ""})`,
    };
  }
  const title = str(d.title);
  const why = str(d.why);
  if (!title || !why) return { ok: false, reason: "제목·이유가 비었음" };

  // 인스타그램
  const ig = d.instagram ?? {};
  const igBody = str(ig.body);
  const hashtags = strs(ig.hashtags).map(tag).filter(Boolean);
  if (!str(ig.hook) || !str(ig.cta))
    return { ok: false, reason: "인스타 훅·CTA가 비었음" };
  if (
    len(igBody) < LIMITS.instagramBody.min ||
    len(igBody) > LIMITS.instagramBody.max
  ) {
    return {
      ok: false,
      reason: `인스타 본문이 350~500자가 아님(${len(igBody)}자)`,
    };
  }
  if (hashtags.length < LIMITS.hashtags.min)
    return { ok: false, reason: "해시태그가 5개 미만" };
  const instagram: ChannelPost = {
    keywords: hashtags.slice(0, LIMITS.hashtags.max),
    text: [str(ig.hook), igBody, str(ig.cta)].join("\n\n"),
  };

  // 블로그
  const bl = d.blog ?? {};
  const sections = (Array.isArray(bl.sections) ? bl.sections : []) as Record<
    string,
    unknown
  >[];
  if (
    sections.length < 3 ||
    sections.some(
      (s) => !str(s.heading) || len(str(s.body)) < LIMITS.blogSection.min,
    )
  ) {
    return {
      ok: false,
      reason: `블로그 소제목 문단이 짧음(${sections.map((x) => len(str(x.body))).join("·")}자, 각 380자 이상)`,
    };
  }
  const blogText = [
    str(bl.intro),
    ...sections.slice(0, 3).map((s) => `■ ${str(s.heading)}\n${str(s.body)}`),
    str(bl.outro),
  ]
    .filter(Boolean)
    .join("\n\n");
  if (!str(bl.title)) return { ok: false, reason: "블로그 제목이 없음" };
  if (
    len(blogText) < LIMITS.blogTotal.min ||
    len(blogText) > LIMITS.blogTotal.max
  ) {
    return {
      ok: false,
      reason: `블로그 전체가 1,200~1,500자가 아님(${len(blogText)}자)`,
    };
  }
  const blog: ChannelPost = {
    title: str(bl.title),
    keywords: strs(bl.keywords).map(tag).slice(0, 5),
    text: blogText,
  };

  // 스레드
  const th = d.threads ?? {};
  const thLines = strs(th.lines);
  const question = str(th.question);
  if (thLines.length < LIMITS.threadsLines.min || !question)
    return { ok: false, reason: "스레드 3~4줄·질문 마무리가 없음" };
  const threads: ChannelPost = {
    keywords: strs(th.keywords).map(tag).slice(0, 5),
    text: [...thLines.slice(0, LIMITS.threadsLines.max), question].join("\n"),
  };

  // 네이버 플레이스
  const pl = d.place ?? {};
  const replies = strs(pl.review_replies);
  const plChecks = strs(pl.checklist);
  if (!str(pl.notice) || replies.length < 2 || plChecks.length < 3) {
    return {
      ok: false,
      reason: "플레이스 공지·리뷰 답글 2개·세팅 체크 3개 중 빈 칸이 있음",
    };
  }
  const place: ChannelPost = {
    keywords: strs(pl.keywords).map(tag).slice(0, 5),
    text: str(pl.notice),
    extras: [
      { label: "단골 리뷰 답글 예시", items: replies.slice(0, 2) },
      { label: "플레이스 세팅 체크", items: plChecks.slice(0, 3) },
    ],
  };

  // 당근
  const dg = d.daangn ?? {};
  const dgChecks = strs(dg.checklist);
  if (!str(dg.post) || !str(dg.coupon) || dgChecks.length < 3) {
    return {
      ok: false,
      reason: "당근 소식·쿠폰·세팅 체크 3개 중 빈 칸이 있음",
    };
  }
  const daangn: ChannelPost = {
    keywords: strs(dg.keywords).map(tag).slice(0, 5),
    text: str(dg.post),
    extras: [
      { label: "단골 쿠폰 문구", items: [str(dg.coupon)] },
      { label: "당근 세팅 체크", items: dgChecks.slice(0, 3) },
    ],
  };

  // 구글 비즈니스 프로필 (v1 추가 채널 · 있으면 담고 없으면 생략)
  const gg = d.google ?? {};
  const google: ChannelPost | null = str(gg.text)
    ? {
        keywords: strs(gg.keywords).map(tag).slice(0, 5),
        text: str(gg.text),
      }
    : null;

  // 카드뉴스
  const cards: CardSlide[] = (
    Array.isArray(d.cards)
      ? (d.cards as unknown as Record<string, unknown>[])
      : []
  )
    .map((c) => ({ title: str(c.title), body: str(c.body) }))
    .filter((c) => c.title);
  if (cards.length < 5) return { ok: false, reason: "카드뉴스 5장이 아님" };

  const posts: Partial<Record<PostChannel, ChannelPost>> = {
    instagram,
    blog,
    threads,
    place,
    daangn,
    ...(google ? { google } : {}),
  };
  const all = [
    title,
    why,
    ...Object.values(posts).flatMap((p) => [
      p?.title ?? "",
      p?.text ?? "",
      ...(p?.keywords ?? []),
      ...(p?.extras ?? []).flatMap((x) => x.items),
    ]),
    ...cards.flatMap((c) => [c.title, c.body]),
  ].join("\n");
  const banned = findBannedWords(all);
  if (banned.length)
    return { ok: false, reason: `금지어 사용: ${banned.join(", ")}` };

  return { ok: true, value: { title, why, posts, cards: cards.slice(0, 5) } };
}

interface TopicRun {
  value: WeeklyTopic | null;
  usage: LlmUsage;
  provider: string;
  model: string;
  attempts: number;
  reason: string;
}

async function generateTopic(
  brand: StatementBrand,
  focus: string,
  angle: string,
  opts: WeeklyOptions,
): Promise<TopicRun> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const run: TopicRun = {
    value: null,
    usage: { input: 0, output: 0 },
    provider: process.env.LLM_PROVIDER || "gemini",
    model: process.env.LLM_MODEL || "-",
    attempts: 0,
    reason: "",
  };
  try {
    while (run.attempts < MAX_ATTEMPTS && !run.value) {
      run.attempts += 1;
      try {
        const res = await callLlm({
          system: withMilchakPromptV1(WEEKLY_SYSTEM, opts.promptCtx ?? {}),
          user: buildWeeklyUser(
            brand,
            focus,
            angle,
            opts,
            run.reason || undefined,
          ),
          signal: controller.signal,
          jsonSchema: TOPIC_SCHEMA,
          images: opts.photo ? [opts.photo] : undefined,
        });
        run.provider = res.provider;
        run.model = res.model;
        run.usage.input += res.usage.input;
        run.usage.output += res.usage.output;
        const checked = checkTopic(res.text);
        if (checked.ok) run.value = checked.value;
        else run.reason = checked.reason;
      } catch (e) {
        const err = e instanceof LlmError ? e : new LlmError("알 수 없는 오류");
        run.usage.input += err.usage.input;
        run.usage.output += err.usage.output;
        run.reason = controller.signal.aborted ? "타임아웃" : err.message;
        if (!err.retryable || controller.signal.aborted) break;
      }
    }
  } finally {
    clearTimeout(timer);
  }
  return run;
}

/** 예시 글감(모퉁이 커피). 실패한 자리에 씁니다. */
export function exampleTopics(): WeeklyTopic[] {
  return (reportMock.weekly as WeeklyTopic[]).map((t) => ({
    ...t,
    example: true,
  }));
}

/** focus: 이번 주 병목 처방. 실패해도 던지지 않습니다. */
export async function generateWeekly(
  brand: StatementBrand,
  focus: string,
  opts: WeeklyOptions = {},
): Promise<WeeklyRun> {
  const startedAt = Date.now();
  const runs = await Promise.all(
    ANGLES.map((angle) => generateTopic(brand, focus, angle, opts)),
  );
  const usage = runs.reduce(
    (u, r) => ({
      input: u.input + r.usage.input,
      output: u.output + r.usage.output,
    }),
    { input: 0, output: 0 },
  );
  const okCount = runs.filter((r) => r.value).length;
  const examples = exampleTopics();
  const value = okCount ? runs.map((r, i) => r.value ?? examples[i]) : null;
  const ms = Date.now() - startedAt;
  const reasons = runs.filter((r) => !r.value && r.reason).map((r) => r.reason);
  console.log(
    `[weekly] provider=${runs[0].provider} model=${runs[0].model} tokens_in=${usage.input} tokens_out=${usage.output} ms=${ms} topics_ok=${okCount}/3 attempts=${runs.map((r) => r.attempts).join("+")} photo=${opts.photo ? "y" : "n"} fallback=${okCount < 3}${reasons.length ? ` reason="${reasons.join(" | ").slice(0, 200)}"` : ""}`,
  );
  return { value, usage, model: runs[0].model, ms };
}
