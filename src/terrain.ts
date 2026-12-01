// The ground of the current world: which parts stay level, and the helpers that put things on it.
import { BufferGeometry, Float32BufferAttribute, Quaternion, Vector3 } from "three";
import { FACING, MODULE, PROPS, RADIO, TOWN, pondRadius, type PropKind } from "./town";
import { CROSSROADS, lakeRadius } from "./townLayout";
import { terrainHeight, type Zone } from "./terrainMath";
import type { Point } from "./undersideMath";

/** Built things, which need level ground. Rocks, logs, stumps and bones settle into the slopes instead. */
const LEVEL_PROPS: PropKind[] = [
  "stall-red", "stall-green", "bench", "stool", "cart", "cart-high", "fence", "fence-gate", "hedge",
  "pumpkin", "melon", "carrot", "pot-large", "pot-small", "wheel", "tent", "j-nest",
];

/** How far a prop's footprint reaches from its centre. */
export function reach(kind: PropKind) {
  const c = PROPS[kind].collider;
  if (!c) return 0.6;
  return "r" in c ? c.r : Math.hypot(c.w, c.d) / 2;
}

/** The widest a stretch of water reaches from its centre. */
const widest = (radius: (a: number) => number) => Math.max(...Array.from({ length: 90 }, (_, i) => radius((i / 90) * Math.PI * 2)));

const FLATS: Zone[] = [
  // Roads and worn earth roll with the hills, but the town's crossroads is level so the houses show from the entrance.
  // Water needs level ground, and the town lake its sandy shore too.
  ...(TOWN.pond ? [{ at: TOWN.pond.at, r: widest(pondRadius) * 1.12 + 0.8 }] : []),
  ...(TOWN.lake ? [{ at: TOWN.lake.at, r: widest(lakeRadius) + 2.2 }, CROSSROADS] : []),
  ...TOWN.houses.map((h): Zone => {
    const [dx] = FACING[h.facing].dir;
    const w = (dx ? h.depth : h.width) * MODULE / 2 + 0.3;
    const d = (dx ? h.width : h.depth) * MODULE / 2 + 0.3;
    return { from: [h.at[0] - w, h.at[1] - d], to: [h.at[0] + w, h.at[1] + d] };
  }),
  ...(TOWN.windmill ? [{ at: TOWN.windmill.at, r: 2.5 }] : []),
  { at: TOWN.campfire, r: 3.5 },
  { at: RADIO.at, r: 1.2 },
  ...TOWN.props.filter((p) => LEVEL_PROPS.includes(p.kind)).map((p): Zone => ({ at: p.at, r: reach(p.kind) })),
];

export const heightAt = (x: number, z: number) => terrainHeight(x, z, FLATS);

/** The lowest ground under a footprint of radius `r`: stand a thing here and no edge of it floats. */
export function settle(x: number, z: number, r: number) {
  let low = heightAt(x, z);
  for (let k = 0; k < 8; k++) low = Math.min(low, heightAt(x + Math.cos((k * Math.PI) / 4) * r, z + Math.sin((k * Math.PI) / 4) * r));
  return low;
}

/** Where and how a thing lies flat on the slope: its height, and the turn from upright to the ground's normal.
 *  It sinks by whatever would otherwise leave an edge of its footprint (radius `r`) in the air. */
export function restOn(x: number, z: number, r: number) {
  const y = heightAt(x, z);
  const gx = (heightAt(x + r, z) - heightAt(x - r, z)) / (2 * r);
  const gz = (heightAt(x, z + r) - heightAt(x, z - r)) / (2 * r);
  let sink = 0;
  for (let k = 0; k < 8; k++) {
    const dx = Math.cos((k * Math.PI) / 4) * r;
    const dz = Math.sin((k * Math.PI) / 4) * r;
    sink = Math.min(sink, heightAt(x + dx, z + dz) - (y + gx * dx + gz * dz));
  }
  const tilt = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(-gx, 1, -gz).normalize());
  return { y: y + sink, tilt };
}

export const TREE_FOOT = 0.5; // m, the trunk's footprint (the birds' perches must use the same base as the trees)

/** The nose-down tilt (rotation about the local x axis) of a body `2 * half` long facing `yaw`. */
export function slopePitch(x: number, z: number, yaw: number, half: number) {
  const dx = Math.sin(yaw) * half;
  const dz = Math.cos(yaw) * half;
  return Math.atan2(heightAt(x - dx, z - dz) - heightAt(x + dx, z + dz), 2 * half);
}

const STEP = 0.6; // m between rings
const SEGMENTS = 180;

/** The outer ring of a `groundGeometry` disc: its last `SEGMENTS` vertices, in order. */
export function groundRim(ground: BufferGeometry): Point[] {
  const at = ground.getAttribute("position");
  return Array.from({ length: SEGMENTS }, (_, j): Point => {
    const i = at.count - SEGMENTS + j;
    return [at.getX(i), at.getY(i), at.getZ(i)];
  });
}

/** A disc following the ground, with UVs mapping the square round it as seen from above (north at the top). */
export function groundGeometry(radius: number) {
  const rings = Math.ceil(radius / STEP);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const r = (i / rings) * radius;
    for (let j = 0; j < SEGMENTS; j++) {
      const a = (j / SEGMENTS) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      pos.push(x, heightAt(x, z), z);
      uv.push(0.5 + x / (2 * radius), 0.5 - z / (2 * radius));
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < SEGMENTS; j++) {
      const a = i * SEGMENTS + j;
      const b = i * SEGMENTS + ((j + 1) % SEGMENTS);
      const c = a + SEGMENTS;
      const d = b + SEGMENTS;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
