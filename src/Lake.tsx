// The town's lake: its water, the dock and rowboat, and the fall where it spills off the island.
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, MeshBasicMaterial, type Material, type MeshStandardMaterial } from "three";
import Water from "./Water";
import { ISLAND_RADIUS } from "./town";
import { BOAT, DECK_TOP, DOCK, LAKE, lakeDistance, lakeRadius } from "./townLayout";
import { mixPair, night, palette } from "./theme";

const EDGE = ISLAND_RADIUS + 1.98; // just inside the ground disc's rim
const DECK = DECK_TOP - 0.05; // the planks' middle: they are 0.1 thick
const CLEAR = [0.74, 0.9, 0.98] as const; // bright water, deeper blue in the middle

function Dock({ wood }: { wood: Material }) {
  const [dx, dz] = [DOCK.to[0] - DOCK.from[0], DOCK.to[1] - DOCK.from[1]];
  const length = Math.hypot(dx, dz);
  const planks = Math.round(length / 0.5);
  return (
    <group position={[DOCK.from[0], 0, DOCK.from[1]]} rotation={[0, Math.atan2(-dz, dx), 0]}>
      {Array.from({ length: planks }, (_, i) => (
        <mesh key={i} material={wood} position={[((i + 0.5) * length) / planks, DECK, 0]} rotation={[0, ((i % 3) - 1) * 0.03, 0]} castShadow receiveShadow>
          <boxGeometry args={[(length / planks) * 0.86, 0.1, DOCK.width]} />
        </mesh>
      ))}
      {[0.12, 0.56, 0.98].flatMap((k) => [-1, 1].map((side) => (
        <mesh key={`${k}${side}`} material={wood} position={[k * length, DECK / 2 + 0.08, (side * DOCK.width) / 2]} castShadow>
          <cylinderGeometry args={[0.1, 0.12, DECK + 0.3, 6]} />
        </mesh>
      )))}
    </group>
  );
}

/** A small open hull, pointed at both ends, along x. */
function hullGeometry() {
  const rim: [number, number][] = [[1.35, 0], [0.7, 0.55], [-0.7, 0.55], [-1.15, 0], [-0.7, -0.55], [0.7, -0.55]];
  const at = (i: number, y: number, k: number) => { const [x, z] = rim[i % rim.length]; return [x * k, y, z * k]; };
  const pos = rim.flatMap((_, i) => [
    ...at(i, 0.42, 1), ...at(i + 1, 0.42, 1), ...at(i, 0.05, 0.68),
    ...at(i + 1, 0.42, 1), ...at(i + 1, 0.05, 0.68), ...at(i, 0.05, 0.68),
    0, 0.12, 0, ...at(i + 1, 0.12, 0.74), ...at(i, 0.12, 0.74), // the floor
  ]);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function Boat({ wood, trim }: { wood: MeshStandardMaterial; trim: Material }) {
  const hull = useMemo(hullGeometry, []);
  const sides = useMemo(() => {
    const m = wood.clone();
    m.side = DoubleSide;
    return m;
  }, [wood]);
  useEffect(() => () => { hull.dispose(); sides.dispose(); }, [hull, sides]);
  useFrame(() => { sides.color.copy(wood.color); }); // the clone follows the day
  return (
    <group position={[BOAT.at[0], 0, BOAT.at[1]]} rotation={[0, BOAT.rot, 0]}>
      <mesh geometry={hull} material={sides} castShadow userData={{ noHalftone: true }} />
      {[-0.45, 0.4].map((x) => (
        <mesh key={x} material={trim} position={[x, 0.32, 0]} castShadow>
          <boxGeometry args={[0.22, 0.06, 0.82]} />
        </mesh>
      ))}
    </group>
  );
}

const DROP = 26; // m the fall is drawn before it has faded away

/** A sheet bending over the rim along the arc where the lake meets it. aAcross, aDown: 0..1. */
function fallGeometry() {
  const wet: number[] = [];
  for (let i = 0; i < 720; i++) {
    const a = (i / 720) * Math.PI * 2;
    if (lakeDistance(Math.cos(a) * EDGE, Math.sin(a) * EDGE) < 0) wet.push(a);
  }
  const [from, to] = [wet[0], wet[wet.length - 1]];
  const COLS = 40;
  const ROWS = 24;
  const pos: number[] = [];
  const across: number[] = [];
  const down: number[] = [];
  const idx: number[] = [];
  for (let r = 0; r <= ROWS; r++) {
    const s = r / ROWS;
    for (let c = 0; c <= COLS; c++) {
      const a = from + ((to - from) * c) / COLS;
      const out = EDGE + 1 * (1 - (1 - s) ** 4); // a short arc, so a narrow screen's framing still holds it
      pos.push(Math.cos(a) * out, 0.07 - DROP * s ** 1.7, Math.sin(a) * out);
      across.push(c / COLS);
      down.push(s);
    }
  }
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const a = r * (COLS + 1) + c;
      const b = a + COLS + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("aAcross", new Float32BufferAttribute(across, 1));
  g.setAttribute("aDown", new Float32BufferAttribute(down, 1));
  g.setIndex(idx);
  return g;
}

const flow = { value: 0 };

function fallMaterial() {
  const m = new MeshBasicMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = flow;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aAcross;\nattribute float aDown;\nvarying vec2 vFall;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFall = vec2(aAcross, aDown);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nvarying vec2 vFall;")
      .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
        {
          // Streaks of different widths, each sliding down at its own pace.
          float lane = floor(vFall.x * 26.0);
          float h = fract(sin(lane * 12.9898) * 43758.5453);
          float streak = smoothstep(0.35, 1.0, sin((vFall.y * (3.0 + 3.0 * h) - uTime * (0.7 + 0.5 * h) + h) * 6.2831853));
          float sides = smoothstep(0.0, 0.12, vFall.x) * smoothstep(0.0, 0.12, 1.0 - vFall.x);
          float foam = 1.0 - smoothstep(0.0, 0.07, vFall.y); // white where it tips over
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.3 + 0.3, max(streak * 0.9, foam));
          diffuseColor.a = (0.85 + 0.15 * streak) * sides * (1.0 - smoothstep(0.5, 1.0, vFall.y));
        }`);
  };
  m.customProgramCacheKey = () => "town-falls";
  return m;
}

function Falls() {
  const geometry = useMemo(fallGeometry, []);
  const material = useMemo(fallMaterial, []);
  const still = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)"), []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame((_, dt) => {
    if (!still.matches) flow.value += Math.min(dt, 0.05);
    mixPair(palette.water, night.value, material.color).multiplyScalar(1 - 0.2 * night.value);
  });
  return <mesh geometry={geometry} material={material} renderOrder={3} frustumCulled={false} />;
}

export default function Lake({ wood, trim }: { wood: MeshStandardMaterial; trim: Material }) {
  return (
    <>
      <Water at={LAKE.at} radius={lakeRadius} limit={EDGE} deep={CLEAR} />
      <Dock wood={wood} />
      <Boat wood={wood} trim={trim} />
      <Falls />
    </>
  );
}
