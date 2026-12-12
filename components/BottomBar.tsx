// 엄지가 닿는 화면 아래쪽에 고정되는 버튼 영역
export default function BottomBar({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* 고정 영역만큼 본문 아래 여백 확보 */}
      <div className="h-28" aria-hidden />
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-bg/95 backdrop-blur lg:left-60">
        <div className="mx-auto flex max-w-md gap-3 px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </>
  );
}

export const primaryButton =
  "flex h-14 flex-1 items-center justify-center rounded-2xl bg-navy px-5 text-[19px] font-bold text-white active:opacity-80 disabled:bg-ink/15 disabled:text-ink/40";

export const secondaryButton =
  "flex h-14 items-center justify-center rounded-2xl border border-line bg-white px-5 text-[17px] font-semibold text-ink active:bg-ink/5";
