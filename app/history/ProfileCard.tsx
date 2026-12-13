"use client";

import PhotoButton from "@/components/PhotoButton";
import { readCaptureFile } from "@/lib/photo";

import { useEffect, useState } from "react";
import { STORAGE_KEYS } from "@/lib/brand";
import {
  CHANNEL_ERRORS,
  CHANNEL_FIELDS,
  channelLink,
  EMPTY_CHANNELS,
  normalizeChannel,
  readChannels,
  type ChannelAccounts,
  CHANNEL_LABELS,
  type ChannelKey,
} from "@/lib/channels";
import { normalizeBrand } from "@/lib/questions";
import { authHeader } from "@/lib/supabase/client";

// 내 정보·채널 계정: 가게/브랜드명·업종·지역과 채널 5곳을 바로 고치고, 채널은 눌러서 새 탭으로 엽니다.
// 데이터: GET/PATCH /api/profile. 못 읽으면 빈 칸으로 그리고 저장 때 다시 시도합니다.

export interface BrandBasics {
  name: string;
  industry: string;
  area: string;
}

const card = "rounded-2xl border border-line bg-white shadow-sm";
const inputClass =
  "h-11 w-full rounded-xl border border-line bg-white px-3 text-[15px] outline-none focus:border-navy";

const ICON: Record<keyof ChannelAccounts, string> = {
  instagram: "📸",
  blog: "📝",
  place: "📍",
  threads: "🧵",
  daangn: "🥕",
};

/** 인터뷰 답 초안의 가게 이름·업종·지역도 같은 값으로 맞춥니다(초안이 있을 때만). */
function syncDraft(b: BrandBasics) {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.interviewDraft);
    if (!raw) return;
    const draft = normalizeBrand(JSON.parse(raw));
    localStorage.setItem(
      STORAGE_KEYS.interviewDraft,
      JSON.stringify({ ...draft, ...b }),
    );
  } catch {
    // 저장 공간이 없어도 서버 저장은 그대로
  }
}

export default function ProfileCard({
  onSaved,
}: {
  onSaved?: (b: BrandBasics) => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const [brand, setBrand] = useState<BrandBasics>({
    name: "",
    industry: "",
    area: "",
  });
  const [channels, setChannels] = useState<ChannelAccounts>(EMPTY_CHANNELS);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ brand, channels });
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [notice, setNotice] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let alive = true;
    authHeader()
      .then((headers) => fetch("/api/profile", { headers, cache: "no-store" }))
      .then((res) => res.json())
      .then(
        (d: {
          ok?: boolean;
          brand?: Partial<BrandBasics> | null;
          channels?: unknown;
        }) => {
          if (!alive) return;
          if (d.ok) {
            const s = (v: unknown) => (typeof v === "string" ? v : "");
            setBrand({
              name: s(d.brand?.name),
              industry: s(d.brand?.industry),
              area: s(d.brand?.area),
            });
            setChannels(readChannels(d.channels));
          }
          setLoaded(true);
        },
      )
      .catch(() => {
        if (alive) setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  function startEdit() {
    setForm({ brand, channels });
    setNotice(null);
    setEditing(true);
  }

  async function fillFromCapture(file: File) {
    setReading(true);
    setNotice(null);
    const r = await readCaptureFile<{
      channel: ChannelKey | null;
      value: string;
      businessName: string;
    }>("profile", file);
    setReading(false);
    if (!r.ok) {
      setNotice({ kind: "error", text: r.message });
      return;
    }
    const { channel, value, businessName } = r.reading;
    if (!(channel && value) && !businessName) {
      setNotice({
        kind: "error",
        text: "캡처에서 아이디·주소·업체명을 찾지 못했어요. 직접 적어 주세요.",
      });
      return;
    }
    const base = editing ? form : { brand, channels };
    const found: string[] = [];
    const next = { brand: { ...base.brand }, channels: { ...base.channels } };
    if (channel && value) {
      next.channels[channel] = value;
      found.push(`${CHANNEL_LABELS[channel]} ${value}`);
    }
    if (businessName) {
      if (!next.brand.name.trim()) next.brand.name = businessName;
      found.push(`업체명 ${businessName}`);
    }
    setForm(next);
    setEditing(true);
    setNotice({
      kind: "ok",
      text: `읽은 값: ${found.join(" · ")}. 맞는지 확인한 뒤 [저장]을 눌러 주세요.`,
    });
  }

  async function save() {
    if (!form.brand.name.trim() || !form.brand.industry.trim()) {
      setNotice({
        kind: "error",
        text: "가게/브랜드명과 업종은 꼭 적어 주세요.",
      });
      return;
    }
    for (const { key } of CHANNEL_FIELDS) {
      if (normalizeChannel(key, form.channels[key]) === null) {
        setNotice({ kind: "error", text: CHANNEL_ERRORS[key] });
        return;
      }
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          ...(await authHeader()),
        },
        body: JSON.stringify(form),
      });
      const d = (await res.json()) as {
        ok?: boolean;
        message?: string;
        channels?: unknown;
      };
      if (!d.ok) {
        setNotice({
          kind: "error",
          text: d.message || "지금은 저장하지 못했어요.",
        });
        return;
      }
      const next = {
        name: form.brand.name.trim(),
        industry: form.brand.industry.trim(),
        area: form.brand.area.trim(),
      };
      setBrand(next);
      setChannels(readChannels(d.channels));
      syncDraft(next);
      onSaved?.(next);
      setEditing(false);
      setNotice({ kind: "ok", text: d.message || "저장했어요." });
    } catch {
      setNotice({
        kind: "error",
        text: "연결이 끊겨 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      });
    } finally {
      setBusy(false);
    }
  }

  const linked = CHANNEL_FIELDS.filter(({ key }) => channels[key]).length;

  return (
    <section aria-labelledby="my-info" className={`${card} p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="my-info" className="text-[17px] font-bold">
          내 정보 · 채널 계정
        </h2>
        {!editing && (
          <button
            type="button"
            onClick={startEdit}
            disabled={!loaded}
            className="h-9 rounded-lg border border-line bg-white px-3 text-[14px] font-semibold shadow-sm hover:bg-bg disabled:opacity-40"
          >
            수정
          </button>
        )}
      </div>

      <div className="mt-3">
        <PhotoButton
          label="프로필 캡처 사진으로 자동 채우기"
          onPick={fillFromCapture}
          busy={reading || !loaded}
          busyLabel={reading ? "사진 읽는 중…" : "불러오는 중…"}
        />
        <p className="mt-1 text-[12px] text-ink/45">
          인스타·블로그·플레이스 프로필 화면을 올리면 아이디·주소·업체명을 읽어
          채워요.
        </p>
      </div>

      {notice && (
        <p
          role={notice.kind === "error" ? "alert" : "status"}
          className={`mt-3 rounded-xl px-3 py-2 text-[14px] ${notice.kind === "error" ? "bg-red-50 text-red-800" : "bg-mint-soft text-mint-strong"}`}
        >
          {notice.text}
        </p>
      )}

      {!editing ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <dl className="grid grid-cols-3 gap-2 lg:grid-cols-1">
            {(
              [
                ["가게/브랜드명", brand.name],
                ["업종", brand.industry],
                ["지역", brand.area],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-xl bg-bg px-3 py-2">
                <dt className="text-[12px] text-ink/50">{label}</dt>
                <dd
                  className={`truncate text-[15px] font-semibold ${value ? "" : "text-ink/35"}`}
                  title={value || undefined}
                >
                  {loaded ? value || "미입력" : "…"}
                </dd>
              </div>
            ))}
          </dl>
          <div>
            <p className="text-[13px] text-ink/50">
              연결된 채널 {linked} / {CHANNEL_FIELDS.length} · 눌러서 새 탭으로
              열어 보세요
            </p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {CHANNEL_FIELDS.map(({ key, label }) => {
                const href = channelLink(key, channels[key]);
                const name = label.replace(/ (아이디|주소)$/, "");
                return (
                  <li key={key}>
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-12 items-center gap-2 rounded-xl border border-line bg-white px-3 shadow-sm hover:border-navy"
                      >
                        <span aria-hidden>{ICON[key]}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[12px] text-ink/50">
                            {name}
                          </span>
                          <span className="block truncate text-[14px] font-semibold">
                            {key === "instagram" || key === "threads"
                              ? `@${channels[key]}`
                              : channels[key].replace(/^https:\/\//, "")}
                          </span>
                        </span>
                        <span className="text-[13px] font-semibold text-navy">
                          열기 ↗
                        </span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={startEdit}
                        disabled={!loaded}
                        className="flex h-12 w-full items-center gap-2 rounded-xl border border-dashed border-line px-3 text-left text-ink/45 hover:border-navy disabled:opacity-40"
                      >
                        <span aria-hidden>{ICON[key]}</span>
                        <span className="text-[14px]">{name} 추가</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : (
        <form
          className="mt-4 flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <fieldset className="grid gap-3 sm:grid-cols-3">
            <legend className="mb-2 text-[14px] font-semibold text-ink/60">
              가게 정보
            </legend>
            {(
              [
                ["name", "가게/브랜드명", "예) 모퉁이 커피", 50],
                ["industry", "업종", "예) 카페", 30],
                ["area", "지역", "예) 구미 신평동", 50],
              ] as const
            ).map(([key, label, placeholder, max]) => (
              <label key={key} className="flex flex-col gap-1">
                <span className="text-[14px] font-semibold">{label}</span>
                <input
                  value={form.brand[key]}
                  maxLength={max}
                  placeholder={placeholder}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      brand: { ...form.brand, [key]: e.target.value },
                    })
                  }
                  className={inputClass}
                />
              </label>
            ))}
          </fieldset>
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 text-[14px] font-semibold text-ink/60">
              채널 계정 (비워 두면 연결 안 함)
            </legend>
            {CHANNEL_FIELDS.map(({ key, label, placeholder, hint }) => {
              const bad =
                form.channels[key].trim() !== "" &&
                normalizeChannel(key, form.channels[key]) === null;
              return (
                <label key={key} className="flex flex-col gap-1">
                  <span className="text-[14px] font-semibold">
                    <span aria-hidden>{ICON[key]} </span>
                    {label}
                  </span>
                  <input
                    value={form.channels[key]}
                    placeholder={placeholder}
                    maxLength={300}
                    inputMode="url"
                    autoCapitalize="off"
                    spellCheck={false}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        channels: { ...form.channels, [key]: e.target.value },
                      })
                    }
                    aria-invalid={bad}
                    className={`${inputClass} ${bad ? "border-red-400" : ""}`}
                  />
                  <span
                    className={`text-[12px] ${bad ? "text-red-700" : "text-ink/45"}`}
                  >
                    {bad ? CHANNEL_ERRORS[key] : hint}
                  </span>
                </label>
              );
            })}
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy}
              className="h-11 rounded-xl bg-navy px-5 text-[15px] font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {busy ? "저장하는 중…" : "저장"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setEditing(false);
                setNotice(null);
              }}
              className="h-11 rounded-xl border border-line bg-white px-5 text-[15px] font-semibold"
            >
              취소
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
