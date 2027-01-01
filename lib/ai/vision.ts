import {
  CHANNEL_KEYS,
  normalizeChannel,
  type ChannelKey,
} from "@/lib/channels";
import {
  callLlm,
  LlmError,
  readLlmConfig,
  type LlmImage,
  type LlmUsage,
} from "./llm";
import { extractJson } from "./schema";

// 캡처 사진 읽기(Gemini 멀티모달). 서버 전용.
// - stats: 인스타·블로그·플레이스 등 통계 화면 → 채널·조회수·문의 수
// - profile: 프로필 화면 → 채널·아이디/주소·업체명
// 화면에 보이지 않는 숫자·글자는 지어내지 않고 비워 둡니다(-1 / 빈 칸).

const TIMEOUT_MS = 30_000;
const CHANNELS = CHANNEL_KEYS;

export type VisionKind = "stats" | "profile" | "onboard";

/** 인터뷰 마지막 단계 자동 채우기 */
export interface OnboardReading {
  uploadsWeek: number | null;
  views30: number | null;
  inquiries30: number | null;
  /** 화면에 보이는 소개글·게시글 본문 그대로 */
  profileText: string;
}

export interface StatsReading {
  channel: ChannelKey | null;
  views: number | null;
  inquiries: number | null;
  /** 캡처에 보이는 기간(예: '최근 7일'), 없으면 빈 칸 */
  period: string;
}

export interface ProfileReading {
  channel: ChannelKey | null;
  /** normalizeChannel 을 통과한 값(아이디 또는 https 주소), 없으면 빈 칸 */
  value: string;
  businessName: string;
}

export interface VisionRun<T> {
  value: T | null;
  usage: LlmUsage;
  model: string;
  ms: number;
  reason: string;
}

/** 후기·DM 캡처 1장에서 뽑은 '내 가게 기억 카드' 1줄 */
export type MemoryLineKind = "review" | "faq" | "praise";
export interface MemoryLineReading {
  line: string;
  kind: MemoryLineKind;
}

function readOnboard(raw: string): OnboardReading {
  const d = extractJson(raw) as Record<string, unknown>;
  return {
    uploadsWeek: count(d.uploads_week),
    views30: count(d.views_30d),
    inquiries30: count(d.inquiries_30d),
    profileText: str(d.profile_text).slice(0, 1500),
  };
}

/** 지금 설정한 AI가 사진을 읽을 수 있는지(Gemini 만) */
export function visionAvailable(): boolean {
  try {
    return readLlmConfig().provider === "gemini";
  } catch {
    return false;
  }
}

const CHANNEL_HINT = `channel 값: instagram(인스타그램), blog(네이버 블로그), place(네이버 플레이스·스마트플레이스), threads(스레드), daangn(당근·당근 비즈프로필), unknown(알 수 없음)`;

const STATS_SYSTEM = `당신은 SNS·지도 서비스의 통계 화면 캡처를 읽어 숫자를 옮겨 적는 도우미입니다.
${CHANNEL_HINT}
- views: 화면에 보이는 조회수(인스타는 '조회'·'도달'·'노출' 중 조회 우선, 블로그는 '조회수', 플레이스는 '방문'·'유입'·'조회'). 숫자가 화면에 없으면 -1.
- inquiries: 문의·전화·예약·메시지·채팅 수의 합(보이는 것만). 화면에 없으면 -1.
- '1.2만', '3,456', '1.5K' 같은 표기는 정수로 바꿉니다(1.2만=12000).
- period: 화면에 보이는 기간 글자 그대로(예: '최근 7일', '11.1~11.30'). 없으면 빈 칸.
- 화면에 보이지 않는 값을 추측하지 않습니다.
[출력] JSON만.`;

const PROFILE_SYSTEM = `당신은 SNS·지도 서비스의 프로필 화면 캡처에서 계정 정보를 옮겨 적는 도우미입니다.
${CHANNEL_HINT}
- handle: 화면에 보이는 계정 아이디(@ 없이). 블로그는 blog.naver.com/ 뒤의 아이디. 없으면 빈 칸.
- url: 화면에 보이는 주소(https 로 시작하는 전체 주소, 예: https://naver.me/xxxx). 없으면 빈 칸.
- business_name: 화면에 보이는 가게·업체·브랜드 이름. 없으면 빈 칸.
- 화면에 보이지 않는 값을 추측하지 않습니다.
[출력] JSON만.`;

const ONBOARD_SYSTEM = `당신은 SNS 프로필·통계 화면 캡처에서 보이는 것을 옮겨 적는 도우미입니다.
- uploads_week: 화면에서 '최근 7일 업로드(게시물) 수'를 확인할 수 있을 때만. 누적 게시물 수는 쓰지 않습니다. 없으면 -1.
- views_30d: '최근 30일'(또는 최근 4주) 조회·방문수. 다른 기간이면 -1.
- inquiries_30d: 최근 30일 문의·전화·예약·메시지 수. 없으면 -1.
- profile_text: 화면에 보이는 프로필 소개글 또는 게시글 본문을 글자 그대로. 없으면 빈 칸.
- 화면에 보이지 않는 값을 추측하지 않습니다.
[출력] JSON만.`;

const STR = { type: "string" };
const INT = { type: "integer" };
const CH = { type: "string", enum: [...CHANNELS, "unknown"] };
const STATS_SCHEMA = {
  type: "object",
  properties: { channel: CH, views: INT, inquiries: INT, period: STR },
  required: ["channel", "views", "inquiries", "period"],
};
const PROFILE_SCHEMA = {
  type: "object",
  properties: { channel: CH, handle: STR, url: STR, business_name: STR },
  required: ["channel", "handle", "url", "business_name"],
};

const ONBOARD_SCHEMA = {
  type: "object",
  properties: {
    uploads_week: { type: "integer" },
    views_30d: { type: "integer" },
    inquiries_30d: { type: "integer" },
    profile_text: { type: "string" },
  },
  required: ["uploads_week", "views_30d", "inquiries_30d", "profile_text"],
};

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const count = (v: unknown) =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 9_999_999
    ? v
    : null;
const channelOf = (v: unknown): ChannelKey | null =>
  CHANNELS.includes(v as ChannelKey) ? (v as ChannelKey) : null;

function readStats(raw: string): StatsReading {
  const d = extractJson(raw) as Record<string, unknown>;
  return {
    channel: channelOf(d.channel),
    views: count(d.views),
    inquiries: count(d.inquiries),
    period: str(d.period).slice(0, 40),
  };
}

function readProfile(raw: string): ProfileReading {
  const d = extractJson(raw) as Record<string, unknown>;
  const channel = channelOf(d.channel);
  let value = "";
  if (channel) {
    for (const cand of [str(d.url), str(d.handle)]) {
      const v = cand ? normalizeChannel(channel, cand) : null;
      if (v) {
        value = v;
        break;
      }
    }
  }
  return { channel, value, businessName: str(d.business_name).slice(0, 50) };
}

const PROMPTS = {
  stats: {
    system: STATS_SYSTEM,
    user: "이 통계 캡처에서 채널·조회수·문의 수·기간을 읽어 주세요.",
    schema: STATS_SCHEMA,
    read: readStats,
  },
  profile: {
    system: PROFILE_SYSTEM,
    user: "이 프로필 캡처에서 채널·아이디·주소·업체명을 읽어 주세요.",
    schema: PROFILE_SCHEMA,
    read: readProfile,
  },
  onboard: {
    system: ONBOARD_SYSTEM,
    user: "이 화면에서 업로드 수·조회수·문의 수·프로필 문구를 읽어 주세요.",
    schema: ONBOARD_SCHEMA,
    read: readOnboard,
  },
};

export async function readCapture(
  kind: "stats",
  image: LlmImage,
): Promise<VisionRun<StatsReading>>;
export async function readCapture(
  kind: "profile",
  image: LlmImage,
): Promise<VisionRun<ProfileReading>>;
export async function readCapture(
  kind: "onboard",
  image: LlmImage,
): Promise<VisionRun<OnboardReading>>;
export async function readCapture(
  kind: VisionKind,
  image: LlmImage,
): Promise<VisionRun<StatsReading | ProfileReading | OnboardReading>> {
  const startedAt = Date.now();
  const run: VisionRun<StatsReading | ProfileReading | OnboardReading> = {
    value: null,
    usage: { input: 0, output: 0 },
    model: process.env.LLM_MODEL || "-",
    ms: 0,
    reason: "",
  };
  let provider = "gemini";
  try {
    const res = await callLlm({
      system: PROMPTS[kind].system,
      user: PROMPTS[kind].user,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      jsonSchema: PROMPTS[kind].schema,
      images: [image],
    });
    provider = res.provider;
    run.model = res.model;
    run.usage = res.usage;
    run.value = PROMPTS[kind].read(res.text);
  } catch (e) {
    if (e instanceof LlmError) run.usage = e.usage;
    run.reason =
      e instanceof Error ? e.message.slice(0, 120) : "알 수 없는 오류";
  }
  run.ms = Date.now() - startedAt;
  console.log(
    `[vision] provider=${provider} model=${run.model} tokens_in=${run.usage.input} tokens_out=${run.usage.output} ms=${run.ms} kind=${kind} ok=${!!run.value}${run.reason ? ` reason="${run.reason}"` : ""}`,
  );
  return run;
}

// ── 후기·DM 캡처 1장 → '내 가게 기억 카드' 1줄 자동 추출 (2027-01-01 P4) ──────────

const MEMORY_SYSTEM = `당신은 가게 사장님이 보낸 손님 후기·리뷰·DM 캡처에서 '내 가게 기억 카드'에 남길 핵심 1줄을 뽑는 도우미입니다.
- line: 캡처에 실제로 보이는 손님의 칭찬·후기·자주 묻는 질문을 사장님이 기억 카드에 붙여 둘 수 있는 짧은 한국어 1줄(15~60자).
  · 화면에 없는 내용은 절대 지어내지 않고, 보이는 글자만 요약합니다.
  · 이모지·해시태그·계정 아이디·전화번호·주소·계좌번호는 넣지 않습니다.
- kind: 손님 후기·리뷰 글은 "review", 반복되는 손님 질문은 "faq", 짧은 칭찬 한마디는 "praise".
- 후기·질문을 찾을 수 없으면 line 은 빈 문자열("")입니다.
[출력] JSON만.`;

const MEMORY_SCHEMA = {
  type: "object",
  properties: {
    line: STR,
    kind: { type: "string", enum: ["review", "faq", "praise"] },
  },
  required: ["line", "kind"],
};

function readMemory(raw: string): MemoryLineReading | null {
  let d: Record<string, unknown> = {};
  try {
    d = extractJson(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
  const line = str(d.line).replace(/\s+/g, " ").trim().slice(0, 120);
  if (!line) return null;
  const kind: MemoryLineKind =
    d.kind === "faq" ? "faq" : d.kind === "praise" ? "praise" : "review";
  return { line, kind };
}

/** 후기·DM 캡처 1장 → 고객 칭찬·후기·자주 묻는 질문 핵심 1줄. 못 읽으면 null. */
export async function readMemoryLine(image: LlmImage): Promise<VisionRun<MemoryLineReading>> {
  const startedAt = Date.now();
  const run: VisionRun<MemoryLineReading> = {
    value: null,
    usage: { input: 0, output: 0 },
    model: process.env.LLM_MODEL || "-",
    ms: 0,
    reason: "",
  };
  let provider = "gemini";
  try {
    const res = await callLlm({
      system: MEMORY_SYSTEM,
      user: "이 후기·DM 캡처에서 기억 카드에 남길 핵심 1줄과 종류(review·faq·praise)를 뽑아 주세요.",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      jsonSchema: MEMORY_SCHEMA,
      images: [image],
    });
    provider = res.provider;
    run.model = res.model;
    run.usage = res.usage;
    run.value = readMemory(res.text);
  } catch (e) {
    if (e instanceof LlmError) run.usage = e.usage;
    run.reason = e instanceof Error ? e.message.slice(0, 120) : "알 수 없는 오류";
  }
  run.ms = Date.now() - startedAt;
  console.log(
    `[memory-parse] provider=${provider} model=${run.model} tokens_in=${run.usage.input} tokens_out=${run.usage.output} ms=${run.ms} ok=${!!run.value}${run.reason ? ` reason="${run.reason}"` : ""}`,
  );
  return run;
}
