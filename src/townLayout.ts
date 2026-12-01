// The town's own layout: houses, dirt roads, the lake and what stands around them. The park has its own in town.ts.
// Only types are imported, so `npm test` can load it directly.
import type { House, Prop, Vec2 } from "./town";

const CELL = 2.5; // one kit cell; `MODULE` in town.ts

const house = (at: Vec2, facing: House["facing"], color: string, roof: House["roof"], sign: House["sign"], width = 3, floors: 1 | 2 = 2): House =>
  ({ at, facing, color, roof, sign, width, depth: 2, floors });

export const HOUSES: House[] = [
  house([-8.5, -16], "s", "#b8cbe6", "terracotta", "right"),
  house([3, -18.5], "s", "#f3dc9c", "sage", "left"),
  house([17, -3], "w", "#eab3c0", "terracotta", "right"),
  house([-18, -5], "e", "#f2c4a8", "sage", "right"),
  house([14.5, -15.5], "s", "#c9e0c0", "terracotta", "right", 2, 1),
  house([-20.5, 5.5], "s", "#f3dc9c", "sage", "left", 2, 1),
];

export const WINDMILL = { at: [-17, -16] as Vec2, facing: "s" as const };

/** The door's column, in metres to the right of the house's middle (even widths have no middle cell). */
export const doorShift = (h: House) => (Math.floor((h.width - 1) / 2) - (h.width - 1) / 2) * CELL;

const AXES = { s: { out: [0, 1], right: [1, 0] }, n: { out: [0, -1], right: [-1, 0] }, e: { out: [1, 0], right: [0, -1] }, w: { out: [-1, 0], right: [0, 1] } } as const;

/** The middle of the doorway, on the front wall. */
export function doorOf(h: House): Vec2 {
  const { out, right } = AXES[h.facing];
  const front = (h.depth * CELL) / 2;
  const side = doorShift(h);
  return [h.at[0] + out[0] * front + right[0] * side, h.at[1] + out[1] * front + right[1] * side];
}

/** How far (x, z) is from a house's walls; 0 inside. */
export function wallDistance(h: House, x: number, z: number) {
  const side = h.facing === "e" || h.facing === "w";
  const w = ((side ? h.depth : h.width) * CELL) / 2;
  const d = ((side ? h.width : h.depth) * CELL) / 2;
  return Math.hypot(Math.max(Math.abs(x - h.at[0]) - w, 0), Math.max(Math.abs(z - h.at[1]) - d, 0));
}

export const ROAD_WIDTH = 2.6;
export const CROSSROADS = { at: [0, 0] as Vec2, r: 4 };
/** Dirt roads, each a line of points. */
export const ROADS: Vec2[][] = [
  [[0.3, 23], [-0.6, 17], [0.8, 11], [0, 5], [0, 0]], // from the entrance
  [[0, 0], [-1, -5], [1, -9], [3, -12], [3, -15.8]],
  [[1, -9], [-3.5, -11], [-8.5, -11], [-8.5, -13.4]],
  [[-3.5, -11], [-10, -10.5], [-14.5, -12], [-16.8, -13.4]], // the windmill
  [[1, -9], [7, -9.5], [11.5, -10.5], [13.25, -12.8]],
  [[0, 0], [5, -1.5], [10, -2.5], [14.2, -3]],
  [[0, 0], [-5, -1], [-10, -4], [-15.2, -5]],
  [[-10, -4], [-13, 1], [-16.8, 9.8], [-19.8, 10.1], [-21.7, 9.3]], // the lakeside cottage
  [[0.8, 11], [-2.5, 12.5], [-5.7, 14.3]], // the dock
  [[0.4, 8], [5, 8.5], [9.6, 11.2]], // the campfire
];

/** Metres from the edge of the nearest road or the crossroads; negative on it. */
export function roadDistance(x: number, z: number) {
  let near = Math.hypot(x - CROSSROADS.at[0], z - CROSSROADS.at[1]) - CROSSROADS.r;
  for (const line of ROADS) {
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1];
      const dx = line[i][0] - ax;
      const dz = line[i][1] - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      near = Math.min(near, Math.hypot(x - ax - dx * t, z - az - dz * t) - ROAD_WIDTH / 2);
    }
  }
  return near;
}

/** The lake in the south-west, reaching the rim. `deep` is the radius of the middle that blocks walking. */
export const LAKE = { at: [-14.5, 20] as Vec2, r: 8.4, deep: 5.4 };
export function lakeRadius(a: number) {
  return LAKE.r * (1 + 0.13 * Math.sin(2 * a + 1.7) + 0.09 * Math.sin(3 * a + 3.4) + 0.05 * Math.sin(5 * a + 5.1));
}
/** Metres outside the shoreline, measured from the lake's centre outward; negative on the water. */
export function lakeDistance(x: number, z: number) {
  const dx = x - LAKE.at[0];
  const dz = z - LAKE.at[1];
  return Math.hypot(dx, dz) - lakeRadius(Math.atan2(dz, dx));
}

/** The middle of the waterfall: the rim straight out past the lake's centre. */
export const FALLS_AT: Vec2 = [LAKE.at[0] * (30 / Math.hypot(...LAKE.at)), LAKE.at[1] * (30 / Math.hypot(...LAKE.at))];
/** The falls' distance on the water sound's scale (full at 2, silent at 10): full within 6 m, gone beyond 20 m. */
export const splashDistance = (x: number, z: number) => 2 + Math.max(0, Math.hypot(x - FALLS_AT[0], z - FALLS_AT[1]) - 6) * (8 / 14);

export const DOCK = { from: [-5.7, 14.3] as Vec2, to: [-10.4, 17.2] as Vec2, width: 1.7 };
export const DECK_TOP = 0.33; // m, the top of the planks

/** (x, z) measured along the dock from its shore end, and across from its middle line. */
function onDockFrame(x: number, z: number) {
  const length = Math.hypot(DOCK.to[0] - DOCK.from[0], DOCK.to[1] - DOCK.from[1]);
  const [ux, uz] = [(DOCK.to[0] - DOCK.from[0]) / length, (DOCK.to[1] - DOCK.from[1]) / length];
  const [dx, dz] = [x - DOCK.from[0], z - DOCK.from[1]];
  return { along: dx * ux + dz * uz, across: dz * ux - dx * uz, length, ux, uz };
}

const WALK_HALF = DOCK.width / 2 - 0.2; // how far from the middle you can stand
const WALK_ON = -0.9; // where the walkway starts, on the sand
const RAILED = -0.45; // past this you leave only the way you came (it is where the dock's own collider would reach you)
const SLACK = 1e-6; // a step held exactly at an edge is still on it, whatever the rounding says
const walkable = ({ along, across, length }: ReturnType<typeof onDockFrame>) =>
  along >= WALK_ON && along <= length - 0.3 + SLACK && Math.abs(across) <= WALK_HALF + SLACK;

/** One step of the visitor's. True when it is on the dock, where nothing else collides: out on the planks it is
 *  held between the sides and short of the end, moving `to` as needed. */
export function walkDock([fromX, fromZ]: Vec2, to: { x: number; z: number }) {
  const next = onDockFrame(to.x, to.z);
  if (walkable(onDockFrame(fromX, fromZ)) && next.along > RAILED) {
    const along = Math.min(next.along, next.length - 0.3);
    const across = Math.min(WALK_HALF, Math.max(-WALK_HALF, next.across));
    to.x = DOCK.from[0] + next.ux * along - next.uz * across;
    to.z = DOCK.from[1] + next.uz * along + next.ux * across;
    return true;
  }
  return walkable(next);
}

/** How far the planks raise you above the ground at (x, z), easing up over the first step. */
export function deckLift(x: number, z: number) {
  const f = onDockFrame(x, z);
  if (!walkable(f)) return 0;
  const t = Math.min(1, Math.max(0, (f.along - RAILED) / 0.6));
  return DECK_TOP * t * t * (3 - 2 * t);
}

export const BOAT = { at: [-12.4, 16.7] as Vec2, rot: 0.9 };

/** Bench centres on the north shore; they face the water. */
export const BENCHES: Vec2[] = [[-8.5, 9.8], [-13, 9.6]];

// At most 8: with the campfire that is the scene's 9-point-light budget.
export const LANTERNS: Vec2[] = [[2.8, 3.8], [-2.8, -3.8], [5.6, -7.4], [-6, -8.6], [-2.4, 18], [-5, 11.6], [7.4, 6.8]];

// Goods on the stall counters (their tops sit at 0.92).
const COUNTER_GOODS: Prop[] = [
  { kind: "pumpkin", at: [-5.9, 5.3], y: 0.92, rot: 0.3 },
  { kind: "pumpkin", at: [-5.9, 6.8], y: 0.92, rot: 2.6 },
  { kind: "melon", at: [5.1, 5.4], y: 0.92, rot: 0.8 },
  { kind: "carrot", at: [5.9, 6.0], y: 0.92, rot: 2.2 },
  { kind: "carrot", at: [5.1, 6.4], y: 0.92, rot: 4 },
  { kind: "melon", at: [5.9, 6.9], y: 0.92, rot: 5.1 },
];

/** Everything placed by hand apart from the benches, the campfire's seats and tent, and the pots by the doors. */
export const PROPS_PLACED: Prop[] = [
  { kind: "stall-red", at: [-5.5, 6] },
  { kind: "stall-green", at: [5.5, 6] },
  { kind: "cart", at: [-8, 5], rot: 0.2 },
  { kind: "log-stack", at: [8, 4.6] },
  // The cart pen beside the east house.
  { kind: "fence", at: [22.5, -5.5] },
  { kind: "fence-gate", at: [22.5, -3] },
  { kind: "fence", at: [22.5, -0.5] },
  { kind: "fence", at: [21.25, -6.75], rot: Math.PI / 2 },
  { kind: "fence", at: [21.25, 0.75], rot: Math.PI / 2 },
  { kind: "cart-high", at: [21, -4.4] },
  { kind: "rock-large", at: [-23.5, -11], rot: 0.9 },
  { kind: "rock-small", at: [-21.8, -13.2], rot: 2.1 },
  { kind: "rock-wide", at: [23.5, 7.5], rot: 1.1 },
  { kind: "rock-small", at: [21.8, 10.6], rot: 0.5 },
  { kind: "rock-large", at: [9.5, -23], rot: 2 },
  { kind: "rock-small", at: [-3.8, -23.5], rot: 0.3 },
  { kind: "rock-wide", at: [21.5, -13], rot: -0.6 },
  ...COUNTER_GOODS,
  { kind: "pumpkin", at: [-9.7, 4.1], rot: 0.5 },
  { kind: "melon", at: [-9.9, 5.3], rot: 2 },
  { kind: "carrot", at: [-9.6, 6.4], rot: 1 },
  { kind: "wheel", at: [-9.4, 2.9], rot: 1.2 },
];
