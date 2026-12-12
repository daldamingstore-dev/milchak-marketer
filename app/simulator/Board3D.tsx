"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, RoundedBox } from "@react-three/drei";
import type { Mesh } from "three";
import { DAYS, WEEKS } from "./calendar";

// 4주 달력을 3D 판으로 그립니다. 손가락·마우스로 돌려 볼 수 있습니다.

const CELL = 0.9;
const GAP = 0.18;
const STEP = CELL + GAP;
const POINT = "#10b981";
const OFF = "#e7e5ea";

function Cell({ x, z, lit }: { x: number; z: number; lit: boolean }) {
  const ref = useRef<Mesh>(null);
  // 켜진 칸은 살짝 올라옵니다(부드럽게).
  useFrame((_, delta) => {
    const mesh = ref.current;
    if (!mesh) return;
    const targetY = lit ? 0.32 : 0.12;
    const targetH = lit ? 0.5 : 0.1;
    const k = Math.min(1, delta * 10);
    mesh.position.y += (targetY - mesh.position.y) * k;
    mesh.scale.y += (targetH - mesh.scale.y) * k;
  });
  return (
    <mesh ref={ref} position={[x, 0.12, z]} scale={[1, 0.1, 1]} castShadow>
      <boxGeometry args={[CELL, 1, CELL]} />
      <meshStandardMaterial color={lit ? POINT : OFF} roughness={0.6} />
    </mesh>
  );
}

export default function Board3D({
  lit,
  fallback,
}: {
  /** 한 주 안에서 켜지는 요일(0=월) */
  lit: Set<number>;
  /** WebGL을 만들지 못했을 때 보여 줄 화면 */
  fallback: React.ReactNode;
}) {
  const width = DAYS * STEP;
  const depth = WEEKS * STEP;

  return (
    <Canvas
      className="!h-[320px] w-full touch-none rounded-2xl bg-white"
      dpr={[1, 2]}
      camera={{ position: [0, 8.5, 7.5], fov: 45 }}
      fallback={fallback}
      aria-label="4주 달력 3D 판. 끌어서 돌려 볼 수 있어요."
      role="img"
    >
      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 8, 5]} intensity={1.1} />

      {/* 달력 판 */}
      <RoundedBox args={[width + 0.5, 0.2, depth + 0.5]} radius={0.12} position={[0, -0.05, 0]}>
        <meshStandardMaterial color="#fafafa" roughness={0.9} />
      </RoundedBox>

      {Array.from({ length: WEEKS }, (_, w) =>
        Array.from({ length: DAYS }, (_, d) => (
          <Cell
            key={`${w}-${d}`}
            x={(d - (DAYS - 1) / 2) * STEP}
            z={(w - (WEEKS - 1) / 2) * STEP}
            lit={lit.has(d)}
          />
        )),
      )}

      <OrbitControls
        enablePan={false}
        minDistance={9}
        maxDistance={16}
        maxPolarAngle={Math.PI / 2.2}
      />
    </Canvas>
  );
}
