import { WORLD } from "./worldConfig";
import { JURASSIC_TREES, JURASSIC_WOODLAND } from "./jurassicLayout";
import {
  BENCHES, DOCK, HOUSES as TOWN_HOUSES, LAKE, LANTERNS, PROPS_PLACED, ROADS, WINDMILL, doorShift, lakeDistance, roadDistance, splashDistance,
} from "./townLayout";

// World units; x east, z south (so -z is north, up on the minimap).

export const MODULE = 2.5; // world units per kit cell
export const ISLAND_RADIUS = 28; // walkable radius

export type Vec2 = [x: number, z: number];
export type Facing = "n" | "e" | "s" | "w";

/** `yaw` turns a model's local +z (its front) to face `dir`. */
export const FACING: Record<Facing, { yaw: number; dir: Vec2 }> = {
  n: { yaw: Math.PI, dir: [0, -1] },
  e: { yaw: Math.PI / 2, dir: [1, 0] },
  s: { yaw: 0, dir: [0, 1] },
  w: { yaw: -Math.PI / 2, dir: [-1, 0] },
};

export type RoofTone = "terracotta" | "sage";

export type House = {
  color: string; // wall tint
  at: Vec2;
  facing: Facing; // the door's side
  width: number; // cells along the front
  depth: 2; // cells front to back; the gable roof spans exactly two rows
  floors: 1 | 2;
  roof: RoofTone;
  sign: "left" | "right"; // which side of the door the large pot stands, seen from the doorstep
};

export type PropKind =
  | "stall-red" | "stall-green" | "bench" | "stool" | "cart" | "cart-high" | "fence" | "fence-gate"
  | "hedge" | "rock-large" | "rock-wide" | "rock-small" | "log" | "log-stack"
  | "pumpkin" | "melon" | "carrot" | "pot-large" | "pot-small" | "lily-small" | "lily-large"
  | "mushroom-tan" | "mushroom-red" | "stump-old" | "stump-round" | "tent" | "wheel"
  // Jurassic-only dressing (see `dress` below); the default town never uses these.
  | "j-egg" | "j-egg-small" | "j-nest" | "j-bone" | "j-skull" | "j-rock" | "j-rock-2" | "j-rock-big" | "j-amber";

type Footprint = { r: number } | { w: number; d: number };

/** How each kind of prop is drawn and collides. `offset` is the footprint centre in model units, for
 *  kit pieces that sit on a cell edge, so a prop's `at` is always the middle of what you see. */
export const PROPS: Record<PropKind, {
  url: string;
  scale: number;
  offset?: Vec2;
  collider: Footprint | null;
  yaw?: number; // turns the model before it is placed (a fence modelled along x, to run along z like the kit's)
  stretch?: number; // extra height multiplier
  kit: "town" | "nature" | "jurassic";
  map: string; // minimap colour (CSS custom property)
}> = {
  "stall-red": { url: "/models/town/stall-red.glb", scale: MODULE, collider: { w: 2.3, d: 2.3 }, kit: "town", map: "--map-red" },
  "stall-green": { url: "/models/town/stall-green.glb", scale: MODULE, collider: { w: 2.3, d: 2.3 }, kit: "town", map: "--map-sage" },
  bench: { url: "/models/town/stall-bench.glb", scale: MODULE, collider: { w: 0.65, d: 2.35 }, kit: "town", map: "--map-wood" },
  stool: { url: "/models/town/stall-stool.glb", scale: MODULE, collider: { r: 0.35 }, kit: "town", map: "--map-wood" },
  cart: { url: "/models/town/cart.glb", scale: MODULE, collider: { w: 1.6, d: 3.3 }, kit: "town", map: "--map-wood" },
  "cart-high": { url: "/models/town/cart-high.glb", scale: MODULE, collider: { w: 1.6, d: 3.3 }, kit: "town", map: "--map-wood" },
  fence: { url: "/models/town/fence.glb", scale: MODULE, offset: [0.46, 0], collider: { w: 0.2, d: 2.5 }, kit: "town", map: "--map-wood" },
  "fence-gate": { url: "/models/town/fence-gate.glb", scale: MODULE, offset: [0.46, 0], collider: { w: 0.2, d: 2.5 }, kit: "town", map: "--map-wood" },
  hedge: { url: "/models/town/hedge.glb", scale: MODULE, offset: [0.375, 0], collider: { w: 0.63, d: 2.5 }, kit: "town", map: "--map-tree" },
  "rock-large": { url: "/models/town/rock-large.glb", scale: 2.4, collider: { r: 1.8 }, kit: "town", map: "--map-rock" },
  "rock-wide": { url: "/models/town/rock-wide.glb", scale: 2.2, collider: { w: 2.2, d: 3.2 }, kit: "town", map: "--map-rock" },
  "rock-small": { url: "/models/town/rock-small.glb", scale: 1.8, offset: [0, -0.11], collider: { r: 1 }, kit: "town", map: "--map-rock" },
  log: { url: "/models/nature/log_large.glb", scale: 1.5, collider: { w: 1.5, d: 0.8 }, kit: "nature", map: "--map-wood" },
  "log-stack": { url: "/models/nature/log_stack.glb", scale: 3, collider: { w: 1.2, d: 2.1 }, kit: "nature", map: "--map-wood" },
  pumpkin: { url: "/models/nature/crop_pumpkin.glb", scale: 1.5, collider: null, kit: "nature", map: "--map-red" },
  melon: { url: "/models/nature/crop_melon.glb", scale: 1.5, collider: null, kit: "nature", map: "--map-sage" },
  carrot: { url: "/models/nature/crop_carrot.glb", scale: 1.4, collider: null, kit: "nature", map: "--map-red" },
  "pot-large": { url: "/models/nature/pot_large.glb", scale: 2.4, collider: { r: 0.4 }, kit: "nature", map: "--map-wood" },
  "pot-small": { url: "/models/nature/pot_small.glb", scale: 2.6, collider: { r: 0.3 }, kit: "nature", map: "--map-wood" },
  "lily-small": { url: "/models/nature/lily_small.glb", scale: 4.2, collider: null, kit: "nature", map: "--map-tree" },
  "lily-large": { url: "/models/nature/lily_large.glb", scale: 3.8, collider: null, kit: "nature", map: "--map-tree" },
  "mushroom-tan": { url: "/models/nature/mushroom_tanGroup.glb", scale: 4, collider: null, kit: "nature", map: "--map-wood" },
  "mushroom-red": { url: "/models/nature/mushroom_redTall.glb", scale: 4, collider: null, kit: "nature", map: "--map-red" },
  "stump-old": { url: "/models/nature/stump_old.glb", scale: 3, collider: { r: 0.55 }, kit: "nature", map: "--map-wood" },
  "stump-round": { url: "/models/nature/stump_roundDetailed.glb", scale: 3, collider: { r: 0.55 }, kit: "nature", map: "--map-wood" },
  tent: { url: "/models/nature/tent_detailedOpen.glb", scale: 3.4, collider: { w: 2.6, d: 2.0 }, kit: "nature", map: "--map-red" },
  wheel: { url: "/models/town/wheel.glb", scale: 2, collider: null, kit: "town", map: "--map-wood" },
  "j-egg": { url: "/models/jurassic/props/egg.glb", scale: 1.5, collider: null, kit: "jurassic", map: "--map-sage" },
  "j-egg-small": { url: "/models/jurassic/props/egg-2.glb", scale: 3, collider: null, kit: "jurassic", map: "--map-sage" },
  "j-nest": { url: "/models/jurassic/props/nest-stones.glb", scale: 0.6, collider: null, kit: "jurassic", map: "--map-rock" },
  "j-bone": { url: "/models/jurassic/props/bone-large.glb", scale: 0.3, collider: { w: 1.8, d: 1.8 }, kit: "jurassic", map: "--map-rock" },
  "j-skull": { url: "/models/jurassic/props/skull.glb", scale: 3, collider: { r: 0.6 }, kit: "jurassic", map: "--map-rock" },
  "j-rock": { url: "/models/jurassic/props/rock-jagged.glb", scale: 0.5, collider: { r: 1.2 }, kit: "jurassic", map: "--map-rock" },
  "j-rock-2": { url: "/models/jurassic/props/rock-jagged-2.glb", scale: 0.6, collider: { r: 1.4 }, kit: "jurassic", map: "--map-rock" },
  "j-rock-big": { url: "/models/jurassic/props/rock-jagged.glb", scale: 1.1, collider: { r: 2.2 }, kit: "jurassic", map: "--map-rock" },
  "j-amber": { url: "/models/jurassic/props/amber-crystal.glb", scale: 0.8, collider: null, kit: "jurassic", map: "--map-red" },
};

export type Prop = { kind: PropKind; at: Vec2; rot?: number; y?: number }; // `y` lifts a prop onto a counter or the water
export type Rect = { from: Vec2; to: Vec2 }; // axis-aligned, `from` is the north-west corner

/** A model's local point (x right, z toward its front) placed at `at` and turned by `yaw`, in world space. */
export function toWorld([x, z]: Vec2, yaw: number, [lx, lz]: Vec2): Vec2 {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [x + lx * c + lz * s, z - lx * s + lz * c];
}

const DOOR_STEP = 1.6;

export function doorPoint(h: House): Vec2 {
  const [dx, dz] = FACING[h.facing].dir;
  const out = (h.depth * MODULE) / 2 + DOOR_STEP;
  return [h.at[0] + dx * out, h.at[1] + dz * out];
}

const around = ([x, z]: Vec2, r: number, a: number): Vec2 => [x + Math.cos(a) * r, z + Math.sin(a) * r];

const PLAZA = 3.5 * MODULE; // half-width of the 7 x 7 cell plaza

const JURASSIC = WORLD.id === "jurassic";

/** The Jurassic watering hole, in the island's middle. The outline is warped (never a circle); `deep` is the
 *  radius of the centre that blocks walking, so the edge can be waded and the bank is open. */
export const POND = { at: [0, 0] as Vec2, r: 3.4, deep: 1.9 };
export function pondRadius(a: number) {
  return POND.r * (1 + 0.16 * Math.sin(2 * a + 1.3) + 0.11 * Math.sin(3 * a + 0.4) + 0.07 * Math.sin(5 * a + 2.1) + 0.04 * Math.sin(8 * a + 0.7));
}
/** True within `pad` of the pond's shoreline (inside it, or on the near bank). */
export function inPond(x: number, z: number, pad = 0) {
  const dx = x - POND.at[0];
  const dz = z - POND.at[1];
  return Math.hypot(dx, dz) < pondRadius(Math.atan2(dz, dx)) + pad;
}
/** Big mossy rocks round the pond's rim: [angle, distance past the shoreline, scale, turn]. */
export const POND_ROCKS = [[0.3, 0.6, 0.6, 1.2], [2.75, 0.5, 0.55, 3.1], [3.5, 0.5, 0.7, 0.4], [4.3, 0.7, 0.55, 2.2], [4.95, 0.4, 0.72, 5.0], [5.85, 0.6, 0.5, 4.1]]
  .map(([a, d, scale, turn]) => ({ at: around(POND.at, pondRadius(a) + d, a), r: scale * 0.95, scale, turn }));

// The park has no buildings: it is wild ground, a watering hole and the trees.
const HOUSES: House[] = JURASSIC ? [] : TOWN_HOUSES;

const CAMPFIRE: Vec2 = [12.5, 12.5];
export type Seat = { at: Vec2; yaw: number; stand: Vec2 };
// The benches on the lake's north shore face its middle: the long axis runs across that line, `yaw` is the camera yaw
// looking along it (fwd = (-sin yaw, -cos yaw)), and `stand` is a step toward the water, clear of the bench's collider.
const bearing = ([x, z]: Vec2) => Math.atan2(z - LAKE.at[1], x - LAKE.at[0]);
const BENCH_SEATS: Seat[] = BENCHES.map((at) => {
  const a = bearing(at);
  return { at, yaw: Math.atan2(Math.cos(a), Math.sin(a)), stand: around(at, 0.86, a + Math.PI) };
});

// The campfire's three log seats and its stool sit on a ring of radius 2, facing the fire. The side toward the middle stays open.
const FIRE_ANGLES = [-1, 1, 3].map((k) => (k * Math.PI) / 4);
const STOOL_ANGLE = Math.PI;
// `stand` is behind the seat, away from the fire: the log's collider reaches 2.4 from the fire, plus the player's radius.
export const FIRE_SEATS: Seat[] = [...FIRE_ANGLES, STOOL_ANGLE].map((a) => ({
  at: around(CAMPFIRE, 2, a),
  yaw: Math.atan2(Math.cos(a), Math.sin(a)),
  stand: around(CAMPFIRE, 3.05, a),
}));

export const SEATS: Seat[] = JURASSIC ? FIRE_SEATS : [...BENCH_SEATS, ...FIRE_SEATS];

const WATER_Y = 0.16; // clear of the lake's surface, which is drawn pulled toward the camera

// The radio on the red stall's counter, where the middle pumpkin was. `rot` turns it to face the village.
// In the park it stands on the ground at the foot of an old stump by the lane's end, leaning back against it, facing the way
// you come in. The stump is about 0.55 m across from its centre; the radio is 0.18 m deep, so its centre sits 0.55 m out along
// the way it faces and its back overlaps the stump's base by a few cm. `tilt` leans its top back toward the stump (radians).
const RADIO_STUMP: Vec2 = [-3.6, 9.8];
const RADIO_FACING = Math.atan2(3.6, 4.2);
const RADIO_OUT = 0.55;
export const RADIO = JURASSIC
  ? {
      at: [RADIO_STUMP[0] + Math.sin(RADIO_FACING) * RADIO_OUT, RADIO_STUMP[1] + Math.cos(RADIO_FACING) * RADIO_OUT] as Vec2,
      y: 0, rot: RADIO_FACING, tilt: -0.12,
    }
  : { at: [-5.3, 6.1] as Vec2, y: 0.92, rot: Math.atan2(5.3, -6.1), tilt: 0 };

// A large pot on one side of the door and a small one on the other.
function doorPots(h: House): Prop[] {
  const { yaw } = FACING[h.facing];
  const side = h.sign === "right" ? -1 : 1;
  const wall = (h.depth * MODULE) / 2;
  // Each pot stands far enough out to clear the wall's posts; the large one reaches up to 0.68 from its centre.
  return [
    { kind: "pot-large", at: toWorld(h.at, yaw, [doorShift(h) + side * 1.1, wall + 0.72]) },
    { kind: "pot-small", at: toWorld(h.at, yaw, [doorShift(h) - side * 1.1, wall + 0.45]), rot: 0.7 },
  ];
}

// The log seats leave the side facing the village open.
const CAMP_SEATS: Prop[] = [
  ...FIRE_ANGLES.map((a): Prop => ({ kind: "log", at: around(CAMPFIRE, 2, a), rot: -a - Math.PI / 2 })),
  { kind: "stool", at: around(CAMPFIRE, 2, STOOL_ANGLE) },
];

const PROP_LIST: Prop[] = [
  ...BENCHES.map((at): Prop => ({ kind: "bench", at, rot: -bearing(at) })),
  ...PROPS_PLACED,
  ...CAMP_SEATS,
  ...TOWN_HOUSES.flatMap(doorPots),
  { kind: "lily-large", at: [-17.6, 21.6], y: WATER_Y, rot: 0.4 },
  { kind: "lily-small", at: [-16.2, 23], y: WATER_Y, rot: 1.9 },
  { kind: "lily-large", at: [-11.4, 22.4], y: WATER_Y, rot: 3.3 },
  { kind: "tent", at: around(CAMPFIRE, 4.8, Math.PI / 4), rot: -3 * Math.PI / 4 },
];

// What the park is dressed from (see `dress`). It shares the campfire with the town; the rest is its own.
const PARK_BASE: Prop[] = [
  { kind: "log-stack", at: [8, 5] },
  ...CAMP_SEATS,
  { kind: "rock-large", at: [-12.5, -9.5], rot: 0.4 },
  { kind: "rock-small", at: [-10.6, -7.4], rot: 1.2 },
  { kind: "rock-wide", at: [-14.6, -7.6], rot: 0.6 },
  { kind: "rock-large", at: [12.5, -9.5], rot: -0.4 },
  { kind: "rock-small", at: [10.6, -7.4], rot: -1.2 },
  { kind: "rock-wide", at: [14.6, -7.6], rot: -0.6 },
  { kind: "rock-large", at: [-23, 9], rot: 0.9 },
  { kind: "rock-small", at: [-21.2, 11.6], rot: 2.1 },
  { kind: "rock-wide", at: [23.5, 7.5], rot: 1.1 },
  { kind: "rock-large", at: [6, -23.5], rot: 2 },
  { kind: "rock-small", at: [8.6, -22.6], rot: 0.3 },
  { kind: "rock-wide", at: [-7, 23.8], rot: 0.4 },
  { kind: "pumpkin", at: [-9.7, 4.1], rot: 0.5 },
  { kind: "melon", at: [-9.9, 5.3], rot: 2 },
  { kind: "carrot", at: [-9.6, 6.4], rot: 1 },
  { kind: "wheel", at: [-9.4, 2.9], rot: 1.2 },
];

/** Jurassic skin: the park is wild, so the town's built things go and its fossils, eggs, rocks and logs stay. */
function dress(p: Prop): Prop[] {
  const at = (dx: number, dz: number): Vec2 => [p.at[0] + dx, p.at[1] + dz];
  switch (p.kind) {
    case "pumpkin": return [{ ...p, kind: "j-egg" }];
    case "melon": return [{ ...p, kind: "j-amber" }];
    case "carrot": return [{ ...p, kind: "j-egg-small" }];
    case "stool": return [{ ...p, kind: "stump-round" }]; // the campfire's fourth seat
    case "rock-large": return [{ ...p, kind: "j-rock-2" }];
    case "rock-wide": return [{ ...p, kind: "j-rock-2" }];
    case "rock-small": return [{ ...p, kind: "j-rock" }];
    case "log-stack": return [{ ...p, kind: "j-bone" }, { kind: "j-skull", at: at(1.4, 2), rot: 2.2 }];
    case "wheel": return [
      { kind: "j-nest", at: p.at },
      ...[0, 2.1, 4.2].map((a): Prop => ({ kind: "j-egg", at: [p.at[0] + Math.cos(a) * 0.3, p.at[1] + Math.sin(a) * 0.3], rot: a })),
    ];
    case "log": return [p]; // the campfire's seats
    default: return [];
  }
}

// New dressing that only the park has, in open spots clear of the pond, the lane and the existing colliders.
const JURASSIC_EXTRAS: Prop[] = [
  { kind: "stump-old", at: RADIO_STUMP, rot: 0.6 }, // the radio's stump
  { kind: "j-skull", at: [10.4, 8.4], rot: 0.9 },
  { kind: "j-nest", at: [10.8, -3.6] },
  ...[0.3, 1.7, 3, 4.3, 5.5].map((a): Prop => ({ kind: "j-egg", at: [10.8 + Math.cos(a) * 0.38, -3.6 + Math.sin(a) * 0.38], rot: a })),
  // The big jagged rocks round the edge.
  { kind: "j-rock-big", at: [-25.5, -3.5], rot: 1 },
  { kind: "j-rock-big", at: [25, -9], rot: 2.5 },
  { kind: "j-rock-big", at: [-14.5, 22.5], rot: 4 },
  { kind: "j-rock-big", at: [21, 17], rot: 5.2 },
  { kind: "j-rock-big", at: [-3, -26], rot: 0.5 },
  // Fallen logs, scattered bones and rocks where the buildings used to be.
  { kind: "log", at: [-6.2, -14.2], rot: 0.5 },
  { kind: "log", at: [7.4, -15.6], rot: -0.3 },
  { kind: "log", at: [-15.4, 2.6], rot: 1.9 },
  { kind: "log", at: [15.6, 1.8], rot: 1.2 },
  { kind: "log", at: [-17.2, -15.2], rot: -0.8 },
  { kind: "log", at: [-9, 15.6], rot: 2.2 },
  { kind: "j-bone", at: [-7.6, -17.6], rot: 0.9 },
  { kind: "j-bone", at: [16.8, -2.2], rot: 2.6 },
  { kind: "j-skull", at: [-17.6, 4.2], rot: 3.9 },
  { kind: "j-rock", at: [5.6, -9.2], rot: 0.4 },
  { kind: "j-rock", at: [-13.4, -2.2], rot: 2.3 },
  { kind: "j-rock", at: [9.6, 15.8], rot: 4.4 },
  { kind: "j-rock-2", at: [-19.6, -9.6], rot: 1.4 },
  { kind: "j-rock-2", at: [14.4, -14.6], rot: 3.3 },
];

export const TOWN = {
  spawn: [0, 17.5] as Vec2,
  dog: [0.3, 13.5] as Vec2,
  houses: HOUSES,
  props: JURASSIC ? [...PARK_BASE.flatMap(dress), ...JURASSIC_EXTRAS] : PROP_LIST,
  // The town's lanterns line its roads; the campfire has its own glow.
  lanterns: JURASSIC ? [] : LANTERNS,
  // The park's worn earth where a plaza and a lane once were. The town has dirt roads instead.
  paths: (JURASSIC ? [
    { from: [-PLAZA, -PLAZA], to: [PLAZA, PLAZA] },
    { from: [-MODULE / 2, PLAZA], to: [MODULE / 2, PLAZA + 4 * MODULE] }, // lane to the spawn
  ] : []) as Rect[],
  roads: JURASSIC ? [] : ROADS,
  campfire: CAMPFIRE,
  windmill: JURASSIC ? null : WINDMILL,
  pond: JURASSIC ? POND : null,
  lake: JURASSIC ? null : LAKE,
};

export type Collider =
  | { kind: "circle"; at: Vec2; r: number }
  | { kind: "rect"; at: Vec2; w: number; d: number; rot: number };

function footprint(at: Vec2, shape: Footprint, rot: number): Collider {
  return "r" in shape ? { kind: "circle", at, r: shape.r } : { kind: "rect", at, w: shape.w, d: shape.d, rot };
}

function dockCollider(): Collider {
  const [x, z] = [DOCK.to[0] - DOCK.from[0], DOCK.to[1] - DOCK.from[1]];
  return { kind: "rect", at: [DOCK.from[0] + x / 2, DOCK.from[1] + z / 2], w: Math.hypot(x, z), d: DOCK.width, rot: Math.atan2(-z, x) };
}

const BUILT: Collider[] = [
  ...TOWN.houses.flatMap((h): Collider[] => {
    const yaw = FACING[h.facing].yaw;
    return [{ kind: "rect", at: h.at, w: h.width * MODULE + 0.3, d: h.depth * MODULE + 0.3, rot: yaw }];
  }),
  ...TOWN.props.flatMap((p) => {
    const shape = PROPS[p.kind].collider;
    return shape ? [footprint(p.at, shape, p.rot ?? 0)] : [];
  }),
  ...TOWN.lanterns.map((at): Collider => ({ kind: "circle", at, r: 0.3 })),
  { kind: "circle", at: TOWN.campfire, r: 1 },
  ...(TOWN.windmill ? [{ kind: "circle", at: TOWN.windmill.at, r: 1.9 } as Collider] : []),
  // The watering hole blocks only its deep middle; its big rim rocks block where they stand.
  ...(TOWN.pond ? [{ kind: "circle", at: TOWN.pond.at, r: TOWN.pond.deep } as Collider] : []),
  ...(JURASSIC ? POND_ROCKS.map((k): Collider => ({ kind: "circle", at: k.at, r: k.r })) : []),
  // The lake likewise blocks its deep middle. The dock is solid to the dog; the visitor walks it (see `walkDock`).
  ...(TOWN.lake ? [{ kind: "circle", at: TOWN.lake.at, r: TOWN.lake.deep } as Collider, dockCollider()] : []),
];

function contains(c: Collider, x: number, z: number, pad: number) {
  const dx = x - c.at[0];
  const dz = z - c.at[1];
  if (c.kind === "circle") return Math.hypot(dx, dz) < c.r + pad;
  const cos = Math.cos(c.rot);
  const sin = Math.sin(c.rot);
  return Math.abs(dx * cos - dz * sin) < c.w / 2 + pad && Math.abs(dx * sin + dz * cos) < c.d / 2 + pad;
}

/** True within `pad` of the park's worn earth or one of the town's roads. */
export function onPath(x: number, z: number, pad: number) {
  if (TOWN.roads.length && roadDistance(x, z) < pad) return true;
  return TOWN.paths.some(({ from, to }) => x > from[0] - pad && x < to[0] + pad && z > from[1] - pad && z < to[1] + pad);
}

/** True within `pad` of the town lake's shoreline, or on its water. */
export function inLake(x: number, z: number, pad = 0) {
  return !!TOWN.lake && lakeDistance(x, z) < pad;
}

/** How far the water sound's source is: the park's pond, or the town's waterfall. */
export function waterDistance(x: number, z: number) {
  return TOWN.pond ? Math.hypot(x - TOWN.pond.at[0], z - TOWN.pond.at[1]) : splashDistance(x, z);
}

/** Deterministic pseudo-random numbers, so the town looks the same on every visit. */
export function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

export type Tree = { at: Vec2; type: string; scale: number; turn: number };

/** More conifers in the space the buildings left, clear of the pond, lane, plaza, props and the original trees. */
function extraConifers(): Tree[] {
  const out: Tree[] = [];
  const rnd = seeded(71);
  for (let tries = 0; out.length < 18 && tries < 6000; tries++) {
    const a = rnd() * Math.PI * 2;
    const r = 10.5 + rnd() * (ISLAND_RADIUS - 11.5);
    const at: Vec2 = [Math.cos(a) * r, Math.sin(a) * r];
    const scale = 1.8 + rnd() * 1.2;
    const turn = rnd() * Math.PI * 2;
    const near = (o: { at: Vec2 }, d: number) => Math.hypot(o.at[0] - at[0], o.at[1] - at[1]) < d;
    if (onLane(...at, 2) || onPath(...at, 1.5) || [...JURASSIC_TREES, ...out].some((t) => near(t, 3.2))
      || JURASSIC_WOODLAND.some((w) => near(w, 1.6)) || BUILT.some((c) => contains(c, ...at, 1.4))) continue;
    out.push({ at, type: "tree_default", scale, turn });
  }
  return out;
}
/** Where a tree would stand between the arriving camera (south-east) and the campfire, the lake or the entrance. */
function hidesView(x: number, z: number) {
  const front = x + z > 14 && Math.abs(x - z) < 15;
  const beforeLake = x + z > 1 && Math.hypot(x - LAKE.at[0], z - LAKE.at[1]) < LAKE.r * 1.45 + 8;
  return front || beforeLake || Math.hypot(x - CAMPFIRE[0], z - CAMPFIRE[1]) < 6.5 || Math.hypot(x, z - 17.5) < 4;
}

const TREE_TYPES = ["tree_default", "tree_oak", "tree_detailed", "tree_pineRoundA"];

export const TREES: Tree[] = JURASSIC ? [...JURASSIC_TREES, ...extraConifers()] : (() => {
  const out: Tree[] = [];
  const rnd = seeded(7);
  for (let tries = 0; out.length < 52 && tries < 9000; tries++) {
    const a = rnd() * Math.PI * 2;
    const r = 11 + rnd() * (ISLAND_RADIUS - 11.5);
    const at: Vec2 = [Math.cos(a) * r, Math.sin(a) * r];
    const type = TREE_TYPES[Math.floor(rnd() * TREE_TYPES.length)];
    const scale = 1.8 + rnd() * 1.2;
    const turn = rnd() * Math.PI * 2;
    const nearWindmill = !!TOWN.windmill && Math.hypot(at[0] - TOWN.windmill.at[0], at[1] - TOWN.windmill.at[1]) < 5.5; // its sails sweep 3.9 out
    const crowded = out.some((t) => Math.hypot(t.at[0] - at[0], t.at[1] - at[1]) < 2.2);
    if (!nearWindmill && !crowded && !onPath(...at, 1.2) && !inLake(...at, 2.5) && !hidesView(...at) && !BUILT.some((c) => contains(c, ...at, 1.6))) {
      out.push({ at, type, scale, turn });
    }
  }
  return out;
})();

/** The lane from the plaza to the spawn: kept free of plants and trees in the park. */
export function onLane(x: number, z: number, pad: number) {
  return Math.abs(x) < MODULE / 2 + pad && z > PLAZA - 1 && z < PLAZA + 4 * MODULE + 3;
}

const treeColliders = TREES.map((t): Collider => ({ kind: "circle", at: t.at, r: 0.45 }));

// Placed after the trees, since they sit beside them, and pushed into the same list so Props renders them.
const woodland = JURASSIC ? JURASSIC_WOODLAND : (() => {
  const out: Prop[] = [];
  const kinds: PropKind[] = ["mushroom-tan", "stump-old", "mushroom-red", "stump-round", "mushroom-tan", "mushroom-red", "stump-old"];
  const rnd = seeded(23);
  for (const t of TREES) {
    if (out.length >= kinds.length) break;
    const mates = TREES.filter((o) => o !== t && Math.hypot(o.at[0] - t.at[0], o.at[1] - t.at[1]) < 5).length;
    if (mates < 2 || rnd() < 0.5) continue;
    const a = rnd() * Math.PI * 2;
    const at = around(t.at, 0.9 + t.scale * 0.3, a);
    const tooClose = out.some((o) => Math.hypot(o.at[0] - at[0], o.at[1] - at[1]) < 4);
    if (!tooClose && Math.hypot(...at) < ISLAND_RADIUS - 1 && !onPath(...at, 1) && !inLake(...at, 1) && !BUILT.some((c) => contains(c, ...at, 0.7))
      && !treeColliders.some((c) => contains(c, ...at, 0.65))) {
      out.push({ kind: kinds[out.length], at, rot: rnd() * Math.PI * 2 });
    }
  }
  return out;
})();
TOWN.props.push(...woodland);

export const colliders: Collider[] = [
  ...BUILT,
  ...woodland.flatMap((p) => { const shape = PROPS[p.kind].collider; return shape ? [footprint(p.at, shape, p.rot ?? 0)] : []; }),
  ...treeColliders,
];

export function blocked(x: number, z: number, pad: number) {
  return colliders.some((c) => contains(c, x, z, pad));
}

export function keepClear(pos: { x: number; z: number }, radius: number) {
  const r = Math.hypot(pos.x, pos.z);
  if (r > ISLAND_RADIUS) {
    pos.x *= ISLAND_RADIUS / r;
    pos.z *= ISLAND_RADIUS / r;
  }
  for (const c of colliders) {
    const dx = pos.x - c.at[0];
    const dz = pos.z - c.at[1];
    if (c.kind === "circle") {
      const d = Math.hypot(dx, dz);
      const min = c.r + radius;
      if (d < min && d > 0) {
        pos.x = c.at[0] + (dx / d) * min;
        pos.z = c.at[1] + (dz / d) * min;
      }
      continue;
    }
    const cos = Math.cos(c.rot);
    const sin = Math.sin(c.rot);
    let lx = dx * cos - dz * sin;
    let lz = dx * sin + dz * cos;
    const hx = c.w / 2 + radius;
    const hz = c.d / 2 + radius;
    if (Math.abs(lx) >= hx || Math.abs(lz) >= hz) continue;
    // Out through the nearest side, so walkers slide along walls.
    if (hx - Math.abs(lx) < hz - Math.abs(lz)) lx = Math.sign(lx || 1) * hx;
    else lz = Math.sign(lz || 1) * hz;
    pos.x = c.at[0] + lx * cos + lz * sin;
    pos.z = c.at[1] - lx * sin + lz * cos;
  }
}

// Written every frame by Player and Dog, read by the minimap.
export const live = {
  player: { x: TOWN.spawn[0], z: TOWN.spawn[1], yaw: 0 },
  dog: { x: TOWN.dog[0], z: TOWN.dog[1] },
};
