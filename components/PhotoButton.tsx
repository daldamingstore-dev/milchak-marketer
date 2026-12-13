"use client";

// 사진 고르기 버튼. 같은 파일을 다시 골라도 동작하도록 값을 비웁니다.
export default function PhotoButton({
  label,
  busy = false,
  busyLabel = "사진 읽는 중…",
  onPick,
  className = "",
}: {
  label: string;
  busy?: boolean;
  busyLabel?: string;
  onPick: (file: File) => void;
  className?: string;
}) {
  return (
    <label
      className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-mint bg-mint-soft px-4 py-2 text-[14px] font-semibold text-mint-strong focus-within:ring-2 focus-within:ring-mint ${busy ? "pointer-events-none opacity-60" : "hover:brightness-95"} ${className}`}
    >
      <span aria-hidden>📷</span>
      <span aria-live="polite">{busy ? busyLabel : label}</span>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onPick(file);
        }}
      />
    </label>
  );
}
