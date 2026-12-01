// What the town paints and scatters on its lawn: dirt roads with stony edges, and the lake's sandy shore and bed.
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, Color, IcosahedronGeometry, Matrix4, MeshStandardMaterial, Quaternion, SRGBColorSpace, Vector3, type InstancedMesh, type Material } from "three";
import { ISLAND_RADIUS, seeded, type Vec2 } from "./town";
import { CROSSROADS, DOCK, LAKE, ROADS, ROAD_WIDTH, lakeDistance, lakeRadius, roadDistance } from "./townLayout";
import { groundGeometry, heightAt } from "./terrain";
import { night } from "./theme";

const SPAN = (ISLAND_RADIUS + 2) * 2;
const RES = 2048;
const NIGHT_TINT = new Color("#5b679c"); // the paint carries its day colours; night multiplies them

/** Points a step apart along a road. */
function walk([ax, az]: Vec2, [bx, bz]: Vec2, step: number): Vec2[] {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / step);
  return Array.from({ length: n + 1 }, (_, i): Vec2 => [ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n]);
}

function paint() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = RES;
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(RES / SPAN, 0, 0, RES / SPAN, RES / 2, RES / 2); // draw in metres
  const rnd = seeded(41);
  const blob = (x: number, z: number, r: number, colour: string, alpha: number, soft = 0.6) => {
    const g = ctx.createRadialGradient(x, z, 0, x, z, r);
    g.addColorStop(0, `rgba(${colour},${alpha})`);
    g.addColorStop(soft, `rgba(${colour},${alpha * 0.85})`);
    g.addColorStop(1, `rgba(${colour},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, z - r, r * 2, r * 2);
  };
  const dot = (x: number, z: number, r: number, colour: string) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(x, z, r, r * (0.6 + rnd() * 0.4), rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  };
  const shore = (grow: number) => {
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * Math.PI * 2;
      const r = lakeRadius(a) + grow;
      const x = LAKE.at[0] + Math.cos(a) * r;
      const z = LAKE.at[1] + Math.sin(a) * r;
      if (i) ctx.lineTo(x, z); else ctx.moveTo(x, z);
    }
    ctx.closePath();
  };

  // Roads: a ragged wide band of dirt, then the darker worn track down its middle.
  const bands: [width: number, colour: string, alpha: number][] = [[ROAD_WIDTH * 0.64, "199,160,108", 0.95], [ROAD_WIDTH * 0.3, "172,132,86", 0.55]];
  for (const [width, colour, alpha] of bands) {
    for (const line of ROADS) {
      for (let i = 1; i < line.length; i++) {
        for (const [x, z] of walk(line[i - 1], line[i], 0.35)) blob(x + (rnd() - 0.5) * 0.25, z + (rnd() - 0.5) * 0.25, width * (0.85 + rnd() * 0.35), colour, alpha);
      }
    }
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * CROSSROADS.r * 0.8;
      blob(CROSSROADS.at[0] + Math.cos(a) * r, CROSSROADS.at[1] + Math.sin(a) * r, width * (1 + rnd() * 0.6), colour, alpha);
    }
  }
  for (let i = 0; i < 1400; i++) { // grit
    const x = (rnd() - 0.5) * SPAN;
    const z = (rnd() - 0.5) * SPAN;
    if (roadDistance(x, z) < -0.15) dot(x, z, 0.05 + rnd() * 0.09, rnd() < 0.5 ? "rgba(140,108,74,0.8)" : "rgba(222,192,148,0.8)");
  }

  // The lake: soft sand, a wet line at the water's edge, and a bed that darkens toward the middle.
  ctx.save();
  ctx.shadowColor = "rgba(226,201,148,1)";
  ctx.shadowBlur = 14;
  ctx.fillStyle = "rgb(228,204,152)";
  shore(1.7);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "rgb(186,160,112)";
  shore(0.35);
  ctx.fill();
  ctx.save();
  shore(-0.4);
  ctx.clip();
  ctx.fillStyle = "rgb(132,160,140)";
  ctx.fillRect(-SPAN / 2, -SPAN / 2, SPAN, SPAN);
  blob(LAKE.at[0], LAKE.at[1], LAKE.r * 1.1, "62,128,150", 1, 0.45);
  ctx.restore();
  for (let i = 0; i < 700; i++) { // pebbles on the sand
    const a = rnd() * Math.PI * 2;
    const r = lakeRadius(a) + rnd() * 1.7;
    dot(LAKE.at[0] + Math.cos(a) * r, LAKE.at[1] + Math.sin(a) * r, 0.025 + rnd() * 0.045, rnd() < 0.5 ? "rgba(176,154,116,0.7)" : "rgba(244,230,192,0.8)");
  }
  return canvas;
}

/** Stones along the road edges and round the shore, as [x, z, size, turn]. */
function stones() {
  const rnd = seeded(83);
  const out: [number, number, number, number][] = [];
  const clearOfDock = (x: number, z: number) => Math.hypot(x - DOCK.from[0], z - DOCK.from[1]) > 2.2;
  const put = (x: number, z: number, size: number) => {
    if (Math.hypot(x, z) < ISLAND_RADIUS && clearOfDock(x, z)) out.push([x, z, size, rnd() * Math.PI * 2]);
  };
  for (const line of ROADS) {
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1];
      const [bx, bz] = line[i];
      const length = Math.hypot(bx - ax, bz - az);
      for (const [x, z] of walk(line[i - 1], line[i], 0.9)) {
        if (rnd() > 0.45) continue;
        const side = (rnd() < 0.5 ? -1 : 1) * (ROAD_WIDTH / 2 + 0.1 + rnd() * 0.35);
        const px = x - ((bz - az) / length) * side;
        const pz = z + ((bx - ax) / length) * side;
        if (roadDistance(px, pz) > 0.02 && lakeDistance(px, pz) > 1.8) put(px, pz, 0.08 + rnd() * 0.13);
      }
    }
  }
  for (let a = 0; a < Math.PI * 2; a += 0.11) {
    if (rnd() > 0.7) continue;
    const r = lakeRadius(a) + 0.5 + rnd() * 1.4;
    const x = LAKE.at[0] + Math.cos(a) * r;
    const z = LAKE.at[1] + Math.sin(a) * r;
    if (roadDistance(x, z) > 0.2) put(x, z, 0.13 + rnd() * 0.27);
  }
  return out;
}

function Stones({ material }: { material: Material }) {
  const list = useMemo(stones, []);
  const geometry = useMemo(() => new IcosahedronGeometry(1, 0), []);
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = ref.current;
    if (!im) return;
    const m = new Matrix4();
    const turn = new Quaternion();
    const up = new Vector3(0, 1, 0);
    list.forEach(([x, z, s, a], i) => {
      m.compose(new Vector3(x, heightAt(x, z) + s * 0.25, z), turn.setFromAxisAngle(up, a), new Vector3(s, s * 0.6, s * 0.85));
      im.setMatrixAt(i, m);
    });
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
  }, [list]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <instancedMesh ref={ref} args={[geometry, material, list.length]} castShadow receiveShadow />;
}

/** One transparent decal draped over the lawn, plus the stones. */
export default function TownGround({ stone }: { stone: Material }) {
  const [map, material] = useMemo(() => {
    const tex = new CanvasTexture(paint());
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    const m = new MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.userData.noHalftone = true;
    return [tex, m] as const;
  }, []);
  const geometry = useMemo(() => groundGeometry(SPAN / 2), []);
  useEffect(() => () => { map.dispose(); material.dispose(); geometry.dispose(); }, [map, material, geometry]);
  useFrame(() => { material.color.set("#ffffff").lerp(NIGHT_TINT, night.value); });
  return (
    <>
      <mesh geometry={geometry} position={[0, 0.02, 0]} material={material} receiveShadow renderOrder={1} userData={{ noHalftone: true }} />
      <Stones material={stone} />
    </>
  );
}
