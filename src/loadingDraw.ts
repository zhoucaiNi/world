// One frame of the loading screen: the world's island going up on a 2D canvas, from the overview camera's angle.
// Everything comes from the layout data. Colours are the scene's own, lit and tone mapped the way three would, so the
// drawing dissolves into the real thing without a jump. Nothing here waits on a model or a picture.
import { Color } from "three";
import { puff } from "./Backdrop";
import { CLOUD_ASPECT, cloudLayout } from "./cloudMath";
import { buildOrder, popScale, projector, stageAt } from "./loadingMath";
import { ELEVATION, FIT_RADIUS, OVERVIEW_FOV, YAW, fitDistance, nightLift, orbitPosition } from "./overviewMath";
import { groundGeometry, groundRim, heightAt, settle, TREE_FOOT } from "./terrain";
import { mixPair, palette } from "./theme";
import { FACING, ISLAND_RADIUS, MODULE, POND, POND_ROCKS, TOWN, TREES, pondRadius, seeded, type House, type Prop, type Vec2 } from "./town";
import { BOAT, CROSSROADS, DECK_TOP, DOCK, LAKE, ROAD_WIDTH, lakeRadius } from "./townLayout";
import { undersideMesh } from "./undersideMath";
import { WORLD } from "./worldConfig";

const A = WORLD.atmosphere;
const RIM = ISLAND_RADIUS + 2; // the ground disc's radius
const DRIFT = 0.012; // rad/s, as the real clouds
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const dayNight = (day: string, dark: string, t: number) => mixPair([day, dark], t, new Color());

type V3 = [number, number, number];
type Ink = { tone: Color; flat?: boolean; glow?: number; lit?: boolean }; // `flat`: shaded like the halftone view
type Face = Ink & { p: V3[]; n: V3 };
type Solid = Face[];
type Piece = { at: Vec2; solids: () => Solid[] };

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mean = (p: V3[]): V3 => [0, 1, 2].map((k) => p.reduce((s, q) => s + q[k], 0) / p.length) as V3;

// ---- Shapes -------------------------------------------------------------------------------------------------------

/** A convex solid's faces, each with its outward normal. */
function solid(faces: V3[][], ink: Ink): Solid {
  const middle = mean(faces.flat());
  return faces.map((p) => {
    let n = unit(cross(sub(p[1], p[0]), sub(p[2], p[0])));
    if (dot(n, sub(mean(p), middle)) < 0) n = [-n[0], -n[1], -n[2]];
    return { ...ink, p, n };
  });
}

/** A ring of `n` points round the upright axis at (x, z). */
const ring = (x: number, y: number, z: number, r: number, n: number, turn = 0): V3[] =>
  Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + turn; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; });

/** A tapered post from radius `r0` to `r1`; `r1` near 0 makes a cone. */
function frustum(x: number, y: number, z: number, r0: number, r1: number, height: number, n: number, ink: Ink, turn = 0): Solid {
  const low = ring(x, y, z, r0, n, turn);
  const high = ring(x, y + height, z, Math.max(r1, 0.01), n, turn);
  return solid([...low.map((p, i) => [p, low[(i + 1) % n], high[(i + 1) % n], high[i]]), high], ink);
}

/** A point in the frame of something at `at` turned by `yaw` (x to its right, z toward its front). */
const local = (at: Vec2, yaw: number, base: number) => (x: number, y: number, z: number): V3 =>
  [at[0] + x * Math.cos(yaw) + z * Math.sin(yaw), base + y, at[1] - x * Math.sin(yaw) + z * Math.cos(yaw)];

function box(at: Vec2, yaw: number, base: number, w: number, h: number, d: number, ink: Ink): Solid {
  const q = local(at, yaw, base);
  const [x, z] = [w / 2, d / 2];
  const c = [q(-x, 0, -z), q(x, 0, -z), q(x, 0, z), q(-x, 0, z), q(-x, h, -z), q(x, h, -z), q(x, h, z), q(-x, h, z)];
  return solid([[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].map((f) => f.map((i) => c[i])), ink);
}

const hex = (h: string) => new Color(h);

// The town kit's colours as they come out in the real scene, matched by eye against the overview.
const KIT = {
  plaster: "#f2d8b4", timber: "#9a5e34", beam: "#7c3018", chimney: "#8a766a",
  terracotta: "#aa4a36", sage: "#497861", stone: "#cdbfae", sail: "#cfa47c",
};

function house(h: House, t: number): Solid[] {
  const night = dayNight("#ffffff", "#7682ad", t);
  const tint = hex("#ffffff").lerp(hex(h.color), 0.95).multiply(night);
  const wall = (c: string): Ink => ({ tone: hex(c).multiply(tint), flat: true });
  const yaw = FACING[h.facing].yaw;
  const [w, d] = [h.width * MODULE, h.depth * MODULE];
  const eaves = h.floors * MODULE;
  const q = local(h.at, yaw, 0);
  const roof: Ink = { tone: hex(KIT[h.roof]).multiply(night), flat: true };
  const [x, z] = [w / 2 + 0.3, d / 2 + 0.35];
  const top = eaves + 2.3;
  const glass: Ink = { tone: dayNight("#fffaf4", "#ffcf7a", t), glow: t * 1.4, flat: true };
  const frame: Ink = wall(KIT.beam);
  const pane = (px: number, y: number, pz: number, side: boolean, wide: number, tall: number, ink: Ink, out: number): Face => {
    const p: V3[] = side
      ? [q(w / 2 + out, y, pz - wide / 2), q(w / 2 + out, y, pz + wide / 2), q(w / 2 + out, y + tall, pz + wide / 2), q(w / 2 + out, y + tall, pz - wide / 2)]
      : [q(px - wide / 2, y, d / 2 + out), q(px + wide / 2, y, d / 2 + out), q(px + wide / 2, y + tall, d / 2 + out), q(px - wide / 2, y + tall, d / 2 + out)];
    return { ...ink, p, n: unit(sub(q(side ? 1 : 0, 0, side ? 0 : 1), q(0, 0, 0))) };
  };
  const openings: Face[] = [];
  for (let floor = 0; floor < h.floors; floor++) {
    for (let i = 0; i < h.width; i++) {
      const cx = (i - (h.width - 1) / 2) * MODULE;
      const door = floor === 0 && i === Math.floor((h.width - 1) / 2);
      openings.push(pane(cx, floor * MODULE + (door ? 0 : 0.65), 0, false, door ? 1.4 : 1.2, door ? 1.9 : 1.4, frame, 0.02));
      if (!door) openings.push(pane(cx, floor * MODULE + 0.8, 0, false, 0.8, 1.1, glass, 0.04));
    }
    openings.push(pane(0, floor * MODULE + 0.65, -MODULE / 2, true, 1.2, 1.4, frame, 0.02));
    openings.push(pane(0, floor * MODULE + 0.8, -MODULE / 2, true, 0.8, 1.1, glass, 0.04));
  }
  const gable = (side: number) => solid([[q(side * w / 2, eaves, -d / 2), q(side * w / 2, eaves, d / 2), q(side * w / 2, top - 0.2, 0)]], wall(KIT.plaster))
    .map((f): Face => ({ ...f, n: unit(sub(q(side, 0, 0), q(0, 0, 0))) }));
  const slope = (side: number): Face => {
    const p = [q(-x, eaves - 0.1, side * z), q(x, eaves - 0.1, side * z), q(x, top, 0), q(-x, top, 0)];
    let n = unit(cross(sub(p[1], p[0]), sub(p[2], p[0])));
    if (n[1] < 0) n = [-n[0], -n[1], -n[2]];
    return { ...roof, p, n };
  };
  return [
    box(h.at, yaw, 0, w, MODULE, d, wall(KIT.plaster)),
    ...(h.floors === 2 ? [box(h.at, yaw, MODULE, w, MODULE, d, wall(KIT.timber))] : []),
    openings,
    [-w / 2, 0, w / 2].flatMap((px) => box([q(px, 0, d / 2)[0], q(px, 0, d / 2)[2]], yaw, 0, 0.28, eaves, 0.28, frame)),
    gable(-1), gable(1),
    [slope(-1)], [slope(1)],
    box([q(w / 2 - 1, 0, -d / 4)[0], q(w / 2 - 1, 0, -d / 4)[2]], yaw, eaves + 0.6, 0.7, 2.3, 0.7, { tone: hex(KIT.chimney).multiply(night), flat: true }),
  ];
}

function windmill([x, z]: Vec2, t: number): Solid[] {
  const night = dayNight("#ffffff", "#7682ad", t);
  const ink = (c: string): Ink => ({ tone: hex(c).multiply(night), flat: true });
  const turn = Math.PI / 4;
  const hub: V3 = [x, 2.75 * MODULE, z + 2.2];
  const sails = [0, 1, 2, 3].map((k): Face => {
    const a = 0.4 + (k * Math.PI) / 2;
    const at = (r: number, side: number): V3 => [hub[0] + Math.cos(a) * r - Math.sin(a) * side, hub[1] + Math.sin(a) * r + Math.cos(a) * side, hub[2]];
    return { ...ink(KIT.sail), p: [at(0.6, 0), at(4.6, 0), at(4.6, 1.1), at(1.4, 1.1)], n: [0, 0, 1] };
  });
  return [
    frustum(x, 0, z, 1.8, 1.7, MODULE * 1.1, 4, ink(KIT.plaster), turn),
    frustum(x, MODULE * 1.1, z, 1.7, 1.6, MODULE * 1.9, 4, ink(KIT.timber), turn),
    frustum(x, MODULE * 3, z, 2, 0.05, 2.3, 4, ink(KIT.terracotta), turn),
    sails,
  ];
}

function tree(at: Vec2, scale: number, pine: boolean, turn: number, t: number): Solid[] {
  const y = settle(...at, TREE_FOOT);
  const leaf: Ink = { tone: mixPair(palette.leaf, t, new Color()), flat: true };
  const trunk: Ink = { tone: mixPair(palette.trunk, t, new Color()), flat: true };
  const [x, z] = at;
  const k = scale * 0.48;
  const stem = frustum(x, y, z, 0.2 * k, 0.15 * k, 1.1 * k, 5, trunk, turn);
  if (pine) return [stem, ...[0, 1, 2].map((i) => frustum(x, y + (0.8 + i * 0.85) * k, z, (1.1 - i * 0.26) * k, 0.02, 1.35 * k, 6, leaf, turn))];
  return [stem, frustum(x, y + 0.9 * k, z, 0.65 * k, 1.05 * k, 0.8 * k, 6, leaf, turn), frustum(x, y + 1.7 * k, z, 1.05 * k, 0.5 * k, 1.1 * k, 6, leaf, turn)];
}

function campfire([x, z]: Vec2, t: number): Solid[] {
  const flame: Ink = { tone: hex("#ff8a2a"), glow: 1.2 };
  return [frustum(x, 0, z, 0.9, 0.7, 0.2, 8, { tone: mixPair(palette.stone, t, new Color()), flat: true }), frustum(x, 0.2, z, 0.55, 0.02, 1.3, 5, flame)];
}

function prop(p: Prop, t: number): Solid[] | null {
  const night = dayNight("#ffffff", "#7682ad", t);
  const ink = (c: string): Ink => ({ tone: hex(c).multiply(night), flat: true });
  const wood = ink("#a8754f");
  const rot = p.rot ?? 0;
  const [x, z] = p.at;
  const y = heightAt(x, z);
  if (p.kind.includes("rock")) {
    const big = p.kind.endsWith("big") ? 1.9 : p.kind.includes("small") || p.kind === "j-rock" ? 0.85 : 1.4;
    // The park's boulders catch its night light and stand out paler than the rest.
    const stone: Ink = p.kind.startsWith("j-") ? { tone: dayNight("#7f8570", "#8c9c9a", t), flat: true } : ink(KIT.stone);
    return [frustum(x, y - 0.3, z, big, big * 0.75, big * 0.9, 6, stone, rot), frustum(x, y - 0.3 + big * 0.9, z, big * 0.75, big * 0.2, big * 0.6, 6, stone, rot)];
  }
  switch (p.kind) {
    case "stall-red": case "stall-green":
      return [box(p.at, rot, y, 2.2, 0.9, 1.5, wood), ...[-1, 1].map((s) => box([x + s, z - 0.6], rot, y + 0.9, 0.14, 1.4, 0.14, wood)),
        frustum(x, y + 2.2, z, 1.7, 0.15, 0.9, 4, ink(p.kind === "stall-red" ? KIT.terracotta : KIT.sage), Math.PI / 4 + rot)];
    case "bench": return [box(p.at, rot, y, 0.6, 0.55, 2.2, wood)];
    case "log": return [box(p.at, rot, y, 1.5, 0.45, 0.7, wood)];
    case "log-stack": return [box(p.at, rot, y, 1.2, 0.9, 2.1, wood)];
    case "stool": case "stump-round": return [frustum(x, y, z, 0.4, 0.35, 0.5, 7, wood)];
    case "fence": case "fence-gate": return [box(p.at, rot, y, 0.18, 0.8, 2.4, wood)];
    case "cart": case "cart-high":
      return [box(p.at, rot, y + 0.4, 1.5, 0.6, 2.6, wood), ...(p.kind === "cart-high" ? [box(p.at, rot, y + 1, 1.3, 0.8, 1.9, ink("#fff1de"))] : [])];
    case "tent": {
      const q = local(p.at, rot, y);
      const canvas = ink(WORLD.id === "jurassic" ? "#c9a45f" : "#d98276");
      return [solid([
        [q(-1.5, 0, 1.2), q(0, 1.8, 1.2), q(0, 1.8, -1.2), q(-1.5, 0, -1.2)],
        [q(1.5, 0, 1.2), q(0, 1.8, 1.2), q(0, 1.8, -1.2), q(1.5, 0, -1.2)],
        [q(-1.5, 0, -1.2), q(1.5, 0, -1.2), q(0, 1.8, -1.2)],
      ], canvas)];
    }
    default: return null; // pots, crops and the like are too small to miss
  }
}

function lantern([x, z]: Vec2, t: number): Solid[] {
  const y = heightAt(x, z);
  return [
    frustum(x, y, z, 0.18, 0.11, 2.2, 5, { tone: hex("#b8aca2"), flat: true }),
    frustum(x, y + 2.2, z, 0.24, 0.32, 0.45, 6, { tone: dayNight("#fff4e4", "#ffcf7a", t), glow: t * 2, flat: true }),
  ];
}

function dockAndBoat(t: number): Piece[] {
  const wood: Ink = { tone: mixPair(palette.wood, t, new Color()), flat: true };
  const [dx, dz] = [DOCK.to[0] - DOCK.from[0], DOCK.to[1] - DOCK.from[1]];
  const length = Math.hypot(dx, dz);
  const yaw = Math.atan2(-dz, dx);
  const planks = Math.round(length / 0.5);
  return [
    {
      at: DOCK.from,
      solids: () => Array.from({ length: planks }, (_, i) => {
        const k = (i + 0.5) / planks;
        return box([DOCK.from[0] + dx * k, DOCK.from[1] + dz * k], yaw, DECK_TOP - 0.1, (length / planks) * 0.86, 0.1, DOCK.width, wood);
      }),
    },
    {
      at: BOAT.at,
      solids: () => {
        const q = local(BOAT.at, BOAT.rot, 0.1);
        const rim = [q(1.35, 0.35, 0), q(0.7, 0.35, 0.55), q(-0.7, 0.35, 0.55), q(-1.15, 0.35, 0), q(-0.7, 0.35, -0.55), q(0.7, 0.35, -0.55)];
        return [solid([rim], wood), solid([rim.map(([px, py, pz]): V3 => [px, py + 0.02, pz])], { tone: wood.tone.clone().multiplyScalar(0.7), flat: true })];
      },
    },
  ];
}

/** Everything that pops up, for this world. */
function pieces(t: number): Piece[] {
  const park = !!TOWN.pond;
  return [
    ...TOWN.houses.map((h): Piece => ({ at: h.at, solids: () => house(h, t) })),
    ...(TOWN.windmill ? [{ at: TOWN.windmill.at, solids: () => windmill(TOWN.windmill!.at, t) }] : []),
    ...TREES.map(({ at, scale, turn, type }, i): Piece => ({
      at, solids: () => tree(at, park ? scale * 1.25 : scale, park ? i % 8 !== 0 : type === "tree_pineRoundA", turn, t),
    })),
    ...TOWN.props.flatMap((p): Piece[] => {
      const solids = prop(p, t);
      return solids ? [{ at: p.at, solids: () => solids }] : [];
    }),
    ...(park ? POND_ROCKS.map((k): Piece => ({ at: k.at, solids: () => prop({ kind: "j-rock", at: k.at, rot: k.turn }, t)! })) : []),
    ...TOWN.lanterns.map((at): Piece => ({ at, solids: () => lantern(at, t) })),
    ...(TOWN.lake ? dockAndBoat(t) : []),
    { at: TOWN.campfire, solids: () => campfire(TOWN.campfire, t) },
  ];
}

// ---- Light --------------------------------------------------------------------------------------------------------

/** three's ACES filmic curve, then linear to sRGB: the screen colour of a linear one. */
function screen(r: number, g: number, b: number) {
  const k = 1 / 0.6;
  const v = [
    (0.59719 * r + 0.35458 * g + 0.04823 * b) * k,
    (0.076 * r + 0.90834 * g + 0.01566 * b) * k,
    (0.0284 * r + 0.13383 * g + 0.83777 * b) * k,
  ].map((c) => (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.432951) + 0.238081));
  const out = [
    1.60475 * v[0] - 0.53108 * v[1] - 0.07367 * v[2],
    -0.10208 * v[0] + 1.10813 * v[1] - 0.00605 * v[2],
    -0.00327 * v[0] - 0.07276 * v[1] + 1.07602 * v[2],
  ].map((c) => {
    const s = Math.min(1, Math.max(0, c));
    return Math.round(255 * (s <= 0.0031308 ? s * 12.92 : 1.055 * s ** (1 / 2.4) - 0.055));
  });
  return `rgb(${out[0]},${out[1]},${out[2]})`;
}

/** The overhead view's light at night level `t`. */
function lighting(t: number) {
  const sky = mixPair(palette.hemiSky, t, new Color());
  const ground = mixPair(palette.hemiGround, t, new Color());
  const sun = mixPair(palette.sun, t, new Color());
  const hemi = lerp(A.hemi[0], A.hemi[1], t) * nightLift(WORLD.overview.nightLift, t, 1);
  const strength = lerp(A.sun[0], A.sun[1], t);
  const toSun = unit([0, 1, 2].map((k) => lerp(A.sunPos[0][k], A.sunPos[1][k], t)) as V3);
  return ({ tone, flat, glow = 0, lit = false }: Ink, n: V3) => {
    const nl = Math.max(0, dot(n, toSun));
    const up = 0.5 * n[1] + 0.5;
    const channel = (k: "r" | "g" | "b") => {
      let c = (tone[k] * (lerp(ground[k], sky[k], up) * hemi + sun[k] * nl * strength)) / Math.PI;
      // By day the overview draws models in their own colour, shaded by the sun's angle alone.
      if (flat && !lit) c = lerp(tone[k] * lerp(0.82, 1.06, nl), c, t);
      return c + tone[k] * glow;
    };
    return screen(channel("r"), channel("g"), channel("b"));
  };
}

// ---- Frame --------------------------------------------------------------------------------------------------------

type Draw = (width: number, height: number, p: number, t: number, seconds: number, still: boolean) => void;

/** A painter for `canvas`. It rebuilds what depends on the screen's size or the time of day only when those change. */
export function islandPainter(canvas: HTMLCanvasElement): Draw {
  const ctx = canvas.getContext("2d")!;
  const ground = groundGeometry(RIM);
  const rim = groundRim(ground);
  const rock = undersideMesh(rim);
  ground.dispose();
  const cached = document.createElement("canvas");
  const shapes = [0, 1, 2].map(puff);
  let key = "";
  let built: ReturnType<typeof setUp>;

  function setUp(width: number, height: number, t: number) {
    const distance = fitDistance(FIT_RADIUS, OVERVIEW_FOV, width / height);
    const eye = orbitPosition(YAW, ELEVATION, distance);
    const project = projector(width, height, eye, OVERVIEW_FOV);
    const colour = lighting(t);
    const list = buildOrder(pieces(t)).map(({ piece, order }) => ({
      order, at: piece.at, depth: project(piece.at[0], heightAt(...piece.at), piece.at[1])[2], solids: piece.solids(),
    })).sort((a, b) => b.depth - a.depth);
    const clouds = cloudLayout(WORLD.overview.clouds);
    const tinted = shapes.map((shape) => {
      const c = document.createElement("canvas");
      c.width = shape.image.width;
      c.height = shape.image.height;
      const x = c.getContext("2d")!;
      x.drawImage(shape.image, 0, 0);
      x.globalCompositeOperation = "source-in";
      x.fillStyle = mixPair(palette.cloud, t, new Color()).getStyle();
      x.fillRect(0, 0, c.width, c.height);
      return c;
    });
    // The sky behind: the same screen-fixed gradient and scatter of stars as Sky.tsx draws from above.
    const sky = document.createElement("canvas");
    sky.width = width;
    sky.height = height;
    const s = sky.getContext("2d")!;
    const fade = s.createLinearGradient(0, 0, 0, height);
    const top = mixPair(palette.skyTop, t, new Color());
    const low = mixPair(palette.sky, t, new Color());
    for (let i = 0; i <= 12; i++) {
      const up = Math.min(1, Math.max(0, (1 - i / 12 - 0.05) / 0.9));
      fade.addColorStop(i / 12, low.clone().lerp(top, up * up * (3 - 2 * up)).getStyle());
    }
    s.fillStyle = fade;
    s.fillRect(0, 0, width, height);
    if (t > 0.01) {
      const rnd = seeded(19);
      const size = Math.max(1, Math.round(2 * (width / canvas.clientWidth || 1)));
      s.fillStyle = `rgba(191,204,255,${0.65 * t})`;
      const count = Math.round((width * height * 0.00007) / (size * size));
      for (let i = 0; i < count; i++) s.fillRect(Math.floor(rnd() * width), Math.floor(rnd() * height * 0.65), size, size);
    }
    return { project, eye, colour, list, clouds, tinted, sky, distance, cachedIsland: false };
  }

  const fill = (x: CanvasRenderingContext2D, points: V3[], style: string, alpha = 1) => {
    x.beginPath();
    points.forEach((p, i) => {
      const [sx, sy] = built.project(...p);
      if (i) x.lineTo(sx, sy); else x.moveTo(sx, sy);
    });
    x.closePath();
    x.globalAlpha = alpha;
    x.fillStyle = style;
    x.fill();
    if (alpha === 1) { // close the hairlines between neighbouring faces
      x.strokeStyle = style;
      x.lineWidth = 1;
      x.stroke();
    }
    x.globalAlpha = 1;
  };
  const facing = (f: { p: V3[]; n: V3 }) => dot(f.n, sub(built.eye, f.p[0])) > 0;

  function drawRock(x: CanvasRenderingContext2D, t: number, grow: number) {
    const faces: { p: V3[]; n: V3; style: string; depth: number }[] = [];
    for (const tone of ["soil", "rock"] as const) {
      const { positions, shades } = rock[tone];
      const base = mixPair(palette[tone], t, new Color());
      for (let i = 0; i < positions.length; i += 9) {
        const p = [0, 3, 6].map((k): V3 => {
          const [px, py, pz] = [positions[i + k], positions[i + k + 1], positions[i + k + 2]];
          return [px, tone === "rock" && py < -1.3 ? -1.3 + (py + 1.3) * grow : py, pz];
        });
        const n = unit(cross(sub(p[1], p[0]), sub(p[2], p[0])));
        const face = { p, n };
        if (!facing(face)) continue;
        const shade = shades[i / 3];
        // Lit, plus the share of its own colour the real rock shows without light (Backdrop's GLOW).
        const style = built.colour({ tone: base.clone().multiplyScalar(shade), glow: 0.22 / shade }, n);
        faces.push({ ...face, style, depth: built.project(...mean(p))[2] });
      }
    }
    faces.sort((a, b) => b.depth - a.depth).forEach((f) => fill(x, f.p, f.style));
    fill(x, rim, built.colour({ tone: mixPair(palette.soil, t, new Color()) }, [0, 1, 0])); // bare earth, until the grass covers it
  }

  function drawLawn(x: CanvasRenderingContext2D, t: number, spread: number) {
    const tone = mixPair(palette.ground, t, new Color());
    const RINGS = 20;
    const SPOKES = 90;
    const at = (r: number, j: number): V3 => {
      const a = (j / SPOKES) * Math.PI * 2;
      const [px, pz] = [Math.cos(a) * r, Math.sin(a) * r];
      return [px, heightAt(px, pz), pz];
    };
    const quads: { p: V3[]; depth: number }[] = [];
    for (let i = 0; i < RINGS; i++) {
      const inner = (i / RINGS) * RIM;
      if (inner >= RIM * spread) break;
      const outer = Math.min(((i + 1) / RINGS) * RIM, RIM * spread);
      for (let j = 0; j < SPOKES; j++) {
        const p = [at(inner, j), at(outer, j), at(outer, j + 1), at(inner, j + 1)];
        quads.push({ p, depth: built.project(...mean(p))[2] });
      }
    }
    quads.sort((a, b) => b.depth - a.depth).forEach(({ p }) => {
      let n = unit(cross(sub(p[2], p[0]), sub(p[3], p[1])));
      if (n[1] < 0) n = [-n[0], -n[1], -n[2]];
      fill(x, p, built.colour({ tone }, n));
    });
  }

  /** A closed shape lying on the ground, `radius(angle)` round `centre`, kept inside the island. */
  const patch = (centre: Vec2, radius: (a: number) => number, lift: number): V3[] => Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2;
    let px = centre[0] + Math.cos(a) * radius(a);
    let pz = centre[1] + Math.sin(a) * radius(a);
    const cut = Math.min(1, (RIM - 0.02) / Math.hypot(px, pz));
    px *= cut;
    pz *= cut;
    return [px, heightAt(px, pz) + lift, pz];
  });

  /** A strip of the given width along `line`, as far as `part` of its length, laid over the hills. */
  function strip(x: CanvasRenderingContext2D, line: Vec2[], width: number, style: string, part: number, seed: number) {
    const rnd = seeded(seed);
    const points: Vec2[] = [];
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) points.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    const sides = points.map((p, i) => {
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-1, 1].map((s): V3 => {
        const half = (width / 2) * (0.85 + rnd() * 0.35) * s;
        const px = p[0] - ((b[1] - a[1]) / length) * half;
        const pz = p[1] + ((b[0] - a[0]) / length) * half;
        return [px, heightAt(px, pz) + 0.05, pz];
      });
    });
    const shown = Math.ceil((sides.length - 1) * part);
    for (let i = 0; i < shown; i++) fill(x, [sides[i][0], sides[i + 1][0], sides[i + 1][1], sides[i][1]], style);
  }

  function drawGround(x: CanvasRenderingContext2D, t: number, part: number) {
    if (part <= 0) return;
    const up: V3 = [0, 1, 0];
    if (TOWN.pond) {
      const earth = built.colour({ tone: dayNight("#a58558", "#2e261a", t) }, up);
      fill(x, patch(CROSSROADS.at, (a) => 9.5 * part * (1 + 0.12 * Math.sin(3 * a + 1) + 0.08 * Math.sin(5 * a)), 0.05), earth, 0.8);
      for (const { from, to } of TOWN.paths.slice(1)) {
        const mid = (from[0] + to[0]) / 2;
        strip(x, [[mid, from[1]], [mid, to[1]]], (to[0] - from[0]) * 1.1, earth, part, 5);
      }
      const water = mixPair(palette.water, t, new Color());
      fill(x, patch(POND.at, (a) => pondRadius(a) * part, 0.08), built.colour({ tone: water.clone().multiply(new Color(0.8, 0.86, 0.82)), glow: 0.5 * t }, up));
      fill(x, patch(POND.at, (a) => pondRadius(a) * 0.6 * part, 0.09), built.colour({ tone: water.clone().multiply(new Color(0.5, 0.62, 0.6)), glow: 0.5 * t }, up));
      return;
    }
    const night = dayNight("#ffffff", "#5b679c", t); // TownGround's night tint on its painted colours
    const paint = (c: string) => built.colour({ tone: hex(c).multiply(night) }, up);
    for (const [width, c, seed] of [[ROAD_WIDTH * 1.15, "#c7a06c", 3], [ROAD_WIDTH * 0.45, "#b08a5c", 4]] as const) {
      TOWN.roads.forEach((line, i) => strip(x, line, width, paint(c), part, seed + i * 7));
      fill(x, patch(CROSSROADS.at, (a) => CROSSROADS.r * 0.9 * part * (1 + 0.08 * Math.sin(4 * a + seed)) * (width / (ROAD_WIDTH * 1.15)), 0.06), paint(c));
    }
    const water = mixPair(palette.water, t, new Color());
    const lake = (grow: number, k: number, lift: number) => patch(LAKE.at, (a) => (lakeRadius(a) * k + grow) * part, lift);
    fill(x, lake(1.8, 1, 0.07), paint("#e4cc98"));
    fill(x, lake(0.4, 1, 0.08), paint("#baa070"));
    fill(x, lake(0, 1, 0.09), built.colour({ tone: water.clone().multiply(new Color(0.9, 0.93, 0.86)), glow: 0.5 * t }, up));
    fill(x, lake(0, 0.62, 0.1), built.colour({ tone: water.clone().multiply(new Color(0.74, 0.9, 0.98)), glow: 0.5 * t }, up), 0.85);
  }

  /** The warm pool a lamp or fire throws on the ground at night. */
  function glow([x, z]: Vec2, reach: number, strength: number) {
    const [sx, sy] = built.project(x, heightAt(x, z), z);
    const r = Math.abs(built.project(x + reach * Math.SQRT1_2, heightAt(x, z), z - reach * Math.SQRT1_2)[0] - sx);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(1, Math.sin(ELEVATION));
    const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    pool.addColorStop(0, `rgba(255,170,90,${strength})`);
    pool.addColorStop(1, "rgba(255,170,90,0)");
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = pool;
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
    ctx.restore();
  }

  return (width, height, p, t, seconds, still) => {
    const next = `${width}x${height}:${t.toFixed(2)}`;
    if (next !== key) {
      key = next;
      built = setUp(width, height, t);
    }
    ctx.drawImage(built.sky, 0, 0);

    // Clouds behind the island's middle go under it, the nearer ones over its rock (never its top: see cloudMath).
    const turn = still ? 0 : seconds * DRIFT;
    const half = Math.tan((OVERVIEW_FOV * Math.PI) / 360);
    const clouds = (near: boolean) => {
      for (const c of built.clouds) {
        const a = c.angle - turn;
        const [sx, sy, depth] = built.project(Math.cos(a) * c.radius, c.y, Math.sin(a) * c.radius);
        if (depth < 2 || (depth < built.distance) !== near) continue;
        const w = (c.width * height) / 2 / (half * depth);
        ctx.globalAlpha = c.opacity * (1 - 0.4 * t);
        ctx.drawImage(built.tinted[c.shape], sx - w / 2, sy - (w * CLOUD_ASPECT) / 2, w, w * CLOUD_ASPECT);
      }
      ctx.globalAlpha = 1;
    };
    clouds(false);

    const rockUp = stageAt("rock", p);
    const spread = stageAt("ground", p);
    const roads = stageAt("roads", p);
    if (rockUp > 0) {
      // Once the island itself is finished it never changes: paint it once and reuse it.
      const finished = roads >= 1;
      if (finished && !built.cachedIsland) {
        cached.width = width;
        cached.height = height;
        const x = cached.getContext("2d")!;
        drawRock(x, t, 1);
        drawLawn(x, t, 1);
        drawGround(x, t, 1);
        built.cachedIsland = true;
      }
      if (finished) ctx.drawImage(cached, 0, 0);
      else {
        drawRock(ctx, t, still ? 1 : rockUp);
        if (spread > 0) drawLawn(ctx, t, still ? 1 : spread);
        if (roads > 0) drawGround(ctx, t, still ? 1 : roads);
      }
    }

    if (t > 0.01) { // lit as the pieces that carry them finish arriving
      const lit = t * stageAt("lamps", p);
      for (const at of TOWN.lanterns) glow(at, 4.5, 0.22 * lit);
      glow(TOWN.campfire, 5, 0.3 * lit);
    }
    for (const piece of built.list) {
      const size = popScale(p, piece.order, still);
      if (size <= 0) continue;
      const foot: V3 = [piece.at[0], heightAt(...piece.at), piece.at[1]];
      for (const part of piece.solids) {
        for (const face of part) {
          if (!facing(face)) continue;
          const points = size === 1 ? face.p : face.p.map((q): V3 => [0, 1, 2].map((k) => foot[k] + (q[k] - foot[k]) * size) as V3);
          fill(ctx, points, built.colour(face, face.n));
        }
      }
    }
    clouds(true);
  };
}
