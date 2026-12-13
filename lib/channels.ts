// 내 채널 계정(브라우저·서버 공용). 입력은 아이디나 주소 어느 쪽이든 받고, 저장은 정리된 값으로 합니다.
// 열기 링크는 이 파일이 만든 https 주소만 씁니다(다른 주소·javascript: 링크 차단).

export type ChannelKey = "instagram" | "blog" | "place" | "threads" | "daangn";
export type ChannelAccounts = Record<ChannelKey, string>;

export const EMPTY_CHANNELS: ChannelAccounts = {
  instagram: "",
  blog: "",
  place: "",
  threads: "",
  daangn: "",
};

export const CHANNEL_FIELDS: {
  key: ChannelKey;
  label: string;
  placeholder: string;
  hint: string;
}[] = [
  {
    key: "instagram",
    label: "인스타그램 아이디",
    placeholder: "예) corner_coffee",
    hint: "@ 없이 아이디, 또는 프로필 주소",
  },
  {
    key: "blog",
    label: "네이버 블로그 주소",
    placeholder: "예) blog.naver.com/cornercoffee",
    hint: "블로그 아이디 또는 주소",
  },
  {
    key: "place",
    label: "네이버 플레이스",
    placeholder: "예) naver.me/xxxx",
    hint: "네이버 지도·플레이스 공유 주소",
  },
  {
    key: "threads",
    label: "스레드",
    placeholder: "예) corner_coffee",
    hint: "@ 없이 아이디, 또는 프로필 주소",
  },
  {
    key: "daangn",
    label: "당근",
    placeholder: "예) daangn.com/kr/...",
    hint: "당근 비즈프로필 공유 주소",
  },
];

const MAX_LENGTH = 300;
const HANDLE = /^[A-Za-z0-9._]{1,30}$/;
const BLOG_ID = /^[A-Za-z0-9_-]{1,40}$/;

function parseUrl(input: string): URL | null {
  try {
    const u = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    return u.protocol === "https:" || u.protocol === "http:" ? u : null;
  } catch {
    return null;
  }
}

const hostIs = (u: URL, ...hosts: string[]) =>
  hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));

/** 아이디 또는 프로필 주소에서 아이디만 꺼냅니다. */
function handleFrom(input: string, ...hosts: string[]): string | null {
  const v = input.replace(/^@/, "");
  if (HANDLE.test(v)) return v;
  const u = parseUrl(input);
  if (!u || !hostIs(u, ...hosts)) return null;
  const first =
    u.pathname.split("/").filter(Boolean)[0]?.replace(/^@/, "") ?? "";
  return HANDLE.test(first) ? first : null;
}

/** 입력을 저장 값으로 정리합니다. 빈 값은 "", 형식이 틀리면 null. */
export function normalizeChannel(key: ChannelKey, raw: string): string | null {
  const input = raw.trim().slice(0, MAX_LENGTH);
  if (!input) return "";
  switch (key) {
    case "instagram":
      return handleFrom(input, "instagram.com");
    case "threads":
      return handleFrom(input, "threads.net", "threads.com");
    case "blog": {
      if (BLOG_ID.test(input)) return input;
      const u = parseUrl(input);
      if (!u || !hostIs(u, "blog.naver.com")) return null;
      const first = u.pathname.split("/").filter(Boolean)[0] ?? "";
      const id = BLOG_ID.test(first)
        ? first
        : (u.searchParams.get("blogId") ?? "");
      return BLOG_ID.test(id) ? id : null;
    }
    case "place": {
      const u = parseUrl(input);
      return u && hostIs(u, "naver.me", "naver.com")
        ? `https://${u.host}${u.pathname}${u.search}`
        : null;
    }
    case "daangn": {
      const u = parseUrl(input);
      return u && hostIs(u, "daangn.com", "karrotmarket.com")
        ? `https://${u.host}${u.pathname}${u.search}`
        : null;
    }
  }
}

export const CHANNEL_ERRORS: Record<ChannelKey, string> = {
  instagram:
    "인스타그램 아이디(영문·숫자·._) 또는 instagram.com 주소로 적어 주세요.",
  blog: "네이버 블로그 아이디 또는 blog.naver.com 주소로 적어 주세요.",
  place: "naver.me 또는 네이버 지도·플레이스 주소로 적어 주세요.",
  threads: "스레드 아이디(영문·숫자·._) 또는 threads.net 주소로 적어 주세요.",
  daangn: "daangn.com 주소로 적어 주세요.",
};

/** 저장된 값으로 열기 링크를 만듭니다(없거나 이상하면 null). */
export function channelLink(key: ChannelKey, value: string): string | null {
  const v = normalizeChannel(key, value);
  if (!v) return null;
  switch (key) {
    case "instagram":
      return `https://www.instagram.com/${v}/`;
    case "threads":
      return `https://www.threads.net/@${v}`;
    case "blog":
      return `https://blog.naver.com/${v}`;
    default:
      return v;
  }
}

/** 저장된 값(JSON)을 안전하게 읽습니다. */
export function readChannels(v: unknown): ChannelAccounts {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const out = { ...EMPTY_CHANNELS };
  for (const { key } of CHANNEL_FIELDS) {
    const raw = typeof o[key] === "string" ? (o[key] as string) : "";
    out[key] = normalizeChannel(key, raw) ?? "";
  }
  return out;
}

/** 매일 기록의 채널별 조회수. 키가 있으면 그 채널에 올린 날, 값은 조회수(모르면 null). */
export type ChannelViews = Partial<Record<ChannelKey, number | null>>;

export const CHANNEL_KEYS: ChannelKey[] = [
  "instagram",
  "blog",
  "place",
  "threads",
  "daangn",
];

export function readChannelViews(v: unknown): ChannelViews {
  const src = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const out: ChannelViews = {};
  for (const k of CHANNEL_KEYS) {
    if (!(k in src)) continue;
    const n = src[k];
    out[k] =
      typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 9_999_999
        ? n
        : null;
  }
  return out;
}

export const CHANNEL_LABELS = Object.fromEntries(
  CHANNEL_FIELDS.map((f) => [f.key, f.label.replace(/ (아이디|주소)$/, "")]),
) as Record<ChannelKey, string>;
