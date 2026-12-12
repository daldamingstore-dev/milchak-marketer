import SimulatorClient from "./SimulatorClient";

// 3D 체험: 한 달(4주) 동안 얼마나 자주 올리는지 달력으로 미리 봅니다.
// 로그인 없이 볼 수 있습니다. 매출·효과 숫자는 보여 주지 않습니다.
export default function SimulatorPage() {
  return (
    <>
      <section className="pt-8">
        <h1 className="text-[26px] leading-snug font-bold">한 달 발행 달력 미리 보기</h1>
        <p className="mt-2 text-[17px] leading-relaxed text-ink/60">
          일주일에 몇 번 올릴지 정하면, 4주 달력에 올리는 날이 켜져요.
        </p>
      </section>
      <SimulatorClient />
    </>
  );
}
