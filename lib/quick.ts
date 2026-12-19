import type {
  QuickAreaReview,
  QuickChannelKey,
  QuickDiagnosisResult,
} from "@/types";

// 가게 링크 30초 진단: 링크에서 읽은 제목·설명과 붙여넣은 프로필 글로
// 유입·신뢰·전환 보완점을 빠르게 짚습니다. AI가 실패해도 규칙 점검으로 결과를 냅니다.

export interface QuickChannelSpec {
  key: QuickChannelKey;
  label: string;
  emoji: string;
  /** 어떤 주소를 넣으면 되는지 예시 */
  placeholder: string;
  hint: string;
  fixes: { inflow: string; trust: string; conversion: string };
}

export const QUICK_CHANNELS: Record<QuickChannelKey, QuickChannelSpec> = {
  place: {
    key: "place",
    label: "네이버 플레이스",
    emoji: "📍",
    placeholder: "https://m.place.naver.com/restaurant/12345678/home",
    hint: "플레이스 주소를 넣으면 가게 소개·소식 미리보기를 읽어요.",
    fixes: {
      inflow:
        "대표 키워드(지역+업종+대표 상품)를 가게 이름과 소개글 첫 문장에 넣고, 소식을 주 1회 올려 보세요.",
      trust:
        "대표 사진 3장 이상, 최신 후기, 사장님 인사말(차별 기준)을 첫 화면에 바로 보이게 정리하세요.",
      conversion:
        "[예약]·[톡톡] 버튼과 영업시간·주차·대표 메뉴 가격을 같은 위치에 분명히 적어 주세요.",
    },
  },
  instagram: {
    key: "instagram",
    label: "인스타그램",
    emoji: "📸",
    placeholder: "https://www.instagram.com/내아이디/",
    hint: "인스타는 로그인 벽이 있어 링크만으로는 내용을 못 읽을 수 있어요. 프로필·최근 글을 붙여넣으면 더 정확해요.",
    fixes: {
      inflow:
        "이름 칸에 업종 키워드를 넣고, 첫 줄 후킹 문장과 지역·타깃 해시태그 5~10개를 붙여 보세요.",
      trust:
        "바이오 3줄(누구에게+뭘 잘하는지+차별 숫자)과 하이라이트(후기·메뉴·가격)를 정리하세요.",
      conversion:
        "캡션 마지막 줄에 '예약·문의는 DM'을 넣고, 프로필 링크를 예약·카톡 1개로 줄이세요.",
    },
  },
  google: {
    key: "google",
    label: "구글 비즈니스 프로필",
    emoji: "🗺️",
    placeholder: "https://maps.app.goo.gl/... 또는 https://g.page/...",
    hint: "구글 지도·비즈니스 프로필 주소의 설명을 읽어요.",
    fixes: {
      inflow:
        "업종·지역 키워드를 업체 설명 첫 문장에 넣고, 사진과 새 소식을 꾸준히 올리세요.",
      trust:
        "리뷰 요청과 사장님 답글을 달고, 영업시간·주차·대표 메뉴를 빠짐없이 적으세요.",
      conversion:
        "웹사이트·전화·예약 버튼을 연결하고 '방문 전 예약' 안내를 넣어 주세요.",
    },
  },
  other: {
    key: "other",
    label: "기타 가게 링크",
    emoji: "🔗",
    placeholder: "https://내가게주소.com",
    hint: "네이버·인스타·구글 주소가 아니면 링크를 직접 열지 않고, 붙여넣은 글로만 점검해요.",
    fixes: {
      inflow: "가게 이름·업종·지역·대표 상품이 첫 화면 한 문장에 보이게 정리하세요.",
      trust: "최신 후기와 대표 사진, 차별 기준(숫자·스토리)을 첫 화면에 배치하세요.",
      conversion:
        "예약·문의 버튼을 1개로 모으고, 가격·이용 방법을 바로 보이게 적으세요.",
    },
  },
};

export function quickChannelLabel(key: QuickChannelKey): string {
  return QUICK_CHANNELS[key]?.label ?? QUICK_CHANNELS.other.label;
}

/** 주소·텍스트로 채널 추측 */
export function detectQuickChannel(url: string, text = ""): QuickChannelKey {
  const u = url.trim().toLowerCase();
  if (u) {
    let host = "";
    try {
      host = new URL(u).hostname.toLowerCase();
    } catch {
      host = u;
    }
    if (host.includes("instagram") || host.includes("instagr.am")) return "instagram";
    if (host.includes("naver") && (host.includes("place") || host.includes("map") || u.includes("pcmap")))
      return "place";
    if (host.includes("place.naver") || host.includes("map.naver")) return "place";
    if (host.includes("google") || host === "g.page" || host.includes("goo.gl")) return "google";
    if (host.includes("naver")) return "place";
  }
  const t = text.toLowerCase();
  if (t.includes("플레이스") || t.includes("place.naver")) return "place";
  if (t.includes("인스타") || t.includes("instagram")) return "instagram";
  if (t.includes("구글") || t.includes("g.page")) return "google";
  return "other";
}

/** 서버가 미리보기를 읽어도 되는 주소인지(네이버·인스타·구글만) */
export function isAllowedPreviewUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const host = u.hostname.toLowerCase();
    if (!host || host === "localhost" || /^\d+\.\d+\.\d+\.\d+$/.test(host)) return false;
    const allowed = [
      "naver.com",
      "naver.me",
      "instagram.com",
      "instagr.am",
      "google.com",
      "goo.gl",
      "g.page",
    ];
    return allowed.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

/** 링크를 열지 않고 주소만으로 채널·아이디를 가볍게 정리 */
export function describeUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    return `${u.hostname}${u.pathname === "/" ? "" : u.pathname}`.slice(0, 80);
  } catch {
    return raw.trim().slice(0, 80);
  }
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  middot: "·",
  hellip: "…",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
};

export function decodeHtml(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) ? String.fromCodePoint(n) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const n = parseInt(dec, 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : "";
    })
    .replace(/&([a-z]+);/gi, (m, name) => NAMED_ENTITIES[name.toLowerCase()] ?? m);
}

/** HTML에서 제목·설명만 꺼냅니다(링크 미리보기). */
export function parseLinkPreview(html: string): {
  title: string;
  description: string;
} {
  let title = "";
  let description = "";
  const metas = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of metas) {
    const key =
      (tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i) ?? [])[1]?.toLowerCase() ?? "";
    const content = decodeHtml(
      (tag.match(/content\s*=\s*["']([^"']*)["']/i) ?? [])[1] ?? "",
    ).trim();
    if (!content) continue;
    if (!title && (key === "og:title" || key === "twitter:title")) title = content;
    if (
      !description &&
      (key === "og:description" ||
        key === "description" ||
        key === "twitter:description")
    )
      description = content;
  }
  if (!title) {
    const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (m) title = decodeHtml(m[1]).replace(/\s+/g, " ").trim();
  }
  return {
    title: Array.from(title).slice(0, 200).join(""),
    description: Array.from(description).slice(0, 600).join(""),
  };
}

const charLen = (s: string) => Array.from(s).length;
const clamp10 = (n: number) => Math.min(10, Math.max(0, Math.round(n)));

const CTA_RE =
  /(예약|문의|주문|전화|방문|오시는|DM|디엠|톡|카톡|링크|클릭|신청|픽업|포장|배달)/i;
const PRICE_RE =
  /(\d[\d,]*\s*(원|만\s*원)|가격|메뉴|요금|견적|가격표|이용\s*료|커트\s*\d|시술\s*\d)/;
const INFO_RE =
  /(영업|주소|위치|지하철|주차|오시는|찾아오|월~|화~|매일|영업시간|정기\s*휴무)/;
const PROOF_RE =
  /(후기|리뷰|사례|수상|인증|경력|년|개월|건|명|회|가지|종|전문|자격)/;
const DIFF_RE =
  /(다르|차별|유일|직접|수제|당일|국내산|매일|자체|원칙|고집|한정|소량)/;
const TARGET_RE =
  /(위한|고객|직장인|학생|학부모|주부|이웃|커플|가족|초보|대표님|사장님|\d0대|여성|남성|아이|반려)/;
const REGION_RE =
  /(구미|대구|서울|부산|대전|광주|인천|울산|경산|김천|칠곡|시|군|구|동|읍|면|역|로|길)/;
const PHONE_RE = /(0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}|카톡|카카오|오픈채팅|톡톡)/;

function review(score: number, good: string, fix: string): QuickAreaReview {
  return { score: clamp10(score), max: 10, good, fix };
}

/** AI 없이 프로필 글만으로 점검하는 기본 진단 */
export function analyzeQuickByRules(
  text: string,
  channel: QuickChannelKey,
  options: { hasUrl?: boolean; urlRead?: boolean } = {},
): QuickDiagnosisResult {
  const spec = QUICK_CHANNELS[channel];
  const t = text.replace(/\s+/g, " ").trim();
  const len = charLen(t);
  const hasText = len >= 10;
  const has = (re: RegExp) => re.test(t);

  const hashtags = (t.match(/#[^\s#]+/g) ?? []).length;
  const cta = has(CTA_RE);
  const price = has(PRICE_RE);
  const info = has(INFO_RE);
  const proof = has(PROOF_RE);
  const diff = has(DIFF_RE);
  const target = has(TARGET_RE);
  const region = has(REGION_RE);
  const phone = has(PHONE_RE);
  const numbers = /\d/.test(t);

  let inflow = hasText ? 4 : 2;
  if (hashtags >= 3) inflow += 2;
  else if (hashtags >= 1) inflow += 1;
  if (region) inflow += 1;
  if (numbers) inflow += 1;
  if (diff) inflow += 1;
  if (len >= 120) inflow += 1;
  if (options.hasUrl) inflow += 1;

  let trust = hasText ? 4 : 2;
  if (proof) trust += 2;
  if (diff) trust += 1;
  if (target) trust += 1;
  if (numbers) trust += 1;
  if (len >= 150) trust += 1;
  if (has(/(후기|리뷰)/)) trust += 1;

  let conversion = hasText ? 4 : 2;
  if (cta) conversion += 3;
  if (price) conversion += 2;
  if (info) conversion += 1;
  if (phone) conversion += 1;
  if (has(/(링크|예약하기|바로가기|버튼)/)) conversion += 1;

  const inflowScore = clamp10(inflow);
  const trustScore = clamp10(trust);
  const conversionScore = clamp10(conversion);

  const inflowGood =
    hashtags >= 3
      ? `해시태그·키워드가 ${hashtags}개 붙어 있어 발견될 여지가 있어요.`
      : region || numbers
        ? "지역·대표 숫자 같은 발견 단서가 글에 보여요."
        : hasText
          ? "기본 소개 글은 있어요. 다만 발견 단서(지역·키워드)가 약해요."
          : "아직 읽을 수 있는 프로필 글이 없어요.";
  const trustGood = proof
    ? "후기·경력·숫자 같은 신뢰 근거가 일부 보여요."
    : diff
      ? "차별 기준(원칙·특징)이 일부 드러나요."
      : hasText
        ? "소개 글은 있지만, 믿을 근거(후기·숫자·차별 기준)는 아직 잘 안 보여요."
        : "아직 읽을 수 있는 프로필 글이 없어요.";
  const convGood = cta
    ? "예약·문의로 이어지는 행동 안내가 들어 있어요."
    : price || info
      ? "가격·이용 정보가 일부 있어 문의 전에 궁금증을 덜 수 있어요."
      : hasText
        ? "글은 있지만 마지막 '다음 행동' 안내가 비어 있어요."
        : "아직 읽을 수 있는 프로필 글이 없어요.";

  const lowScore = Math.min(inflowScore, trustScore, conversionScore);
  const lowest =
    lowScore === inflowScore
      ? "유입"
      : lowScore === trustScore
        ? "신뢰"
        : "전환";

  const summary = hasText
    ? `${spec.label} 프로필·글 ${len}자를 기준으로 빠르게 짚었어요. 지금은 '${lowest}' 보완이 먼저예요.`
    : `${spec.label} 링크에서 읽은 글이 아직 적어요. 프로필 소개글을 붙여넣으면 더 정확하게 짚어 드려요.`;

  const priority = [
    inflowScore <= trustScore && inflowScore <= conversionScore
      ? spec.fixes.inflow
      : trustScore <= conversionScore
        ? spec.fixes.trust
        : spec.fixes.conversion,
    trustScore === lowScore && inflowScore !== lowScore
      ? spec.fixes.trust
      : conversionScore === lowScore && inflowScore !== lowScore
        ? spec.fixes.conversion
        : inflowScore === lowScore
          ? trustScore <= conversionScore
            ? spec.fixes.trust
            : spec.fixes.conversion
          : spec.fixes.inflow,
    "모든 글 마지막에 같은 예약·문의 문구 한 줄을 반복해 붙여 보세요.",
  ];

  return {
    summary,
    inflow: review(inflowScore, inflowGood, spec.fixes.inflow),
    trust: review(trustScore, trustGood, spec.fixes.trust),
    conversion: review(conversionScore, convGood, spec.fixes.conversion),
    priority: [...new Set(priority)].slice(0, 3),
    notices: [],
  };
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** AI 응답 검사. 모양이 틀리면 null → 규칙 진단 사용 */
export function validateQuickResult(raw: unknown): QuickDiagnosisResult | null {
  const o = (raw ?? {}) as Record<string, unknown>;
  const summary = str(o.summary);
  if (!summary) return null;
  const readArea = (v: unknown): QuickAreaReview | null => {
    const a = (v ?? {}) as Record<string, unknown>;
    const score = typeof a.score === "number" ? a.score : Number(a.score);
    const good = str(a.good);
    const fix = str(a.fix);
    if (!Number.isFinite(score) || !good || !fix) return null;
    return review(score, good, fix);
  };
  const inflow = readArea(o.inflow);
  const trust = readArea(o.trust);
  const conversion = readArea(o.conversion);
  if (!inflow || !trust || !conversion) return null;
  const priority = Array.isArray(o.priority)
    ? o.priority
        .map((p) => str(p))
        .filter(Boolean)
        .slice(0, 3)
    : [];
  if (priority.length < 1) return null;
  const notices = Array.isArray(o.notices)
    ? o.notices.map((n) => str(n)).filter(Boolean).slice(0, 3)
    : [];
  return { summary, inflow, trust, conversion, priority, notices };
}

export function quickTotal(r: QuickDiagnosisResult): number {
  const s = r.inflow.score + r.trust.score + r.conversion.score;
  return Math.round((s / 30) * 100);
}
