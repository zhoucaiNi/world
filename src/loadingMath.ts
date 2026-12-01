// The loading drawing's camera, pace and order of building. No imports, so `npm test` can load it directly.

type V3 = readonly [number, number, number];

/** Screen position and depth of a world point, for a camera at `at` looking at the island's middle, as three would
 *  draw it on a `width` x `height` screen. */
export function projector(width: number, height: number, at: V3, fovDeg: number) {
  const length = Math.hypot(...at);
  const [fx, fy, fz] = at.map((v) => -v / length); // forward
  const flat = Math.hypot(fx, fz);
  const [rx, rz] = [-fz / flat, fx / flat]; // right; level, as the camera never rolls
  const [ux, uy, uz] = [-rz * fy, rz * fx - rx * fz, rx * fy]; // up = right x forward
  const half = Math.tan((fovDeg * Math.PI) / 360);
  return (x: number, y: number, z: number): [x: number, y: number, depth: number] => {
    const [dx, dy, dz] = [x - at[0], y - at[1], z - at[2]];
    const depth = dx * fx + dy * fy + dz * fz;
    const k = height / 2 / (half * depth);
    return [width / 2 + (dx * rx + dz * rz) * k, height / 2 - (dx * ux + dy * uy + dz * uz) * k, depth];
  };
}

export const MAX_BEFORE_LOADED = 0.93; // the drawing holds here until everything has loaded
const FASTEST = 1 / 1.8; // per second, so even an instant load shows the island going up

/** The drawing's progress one frame on. It heads for what has loaded, keeps creeping, and never goes back. */
export function advance(shown: number, fraction: number, loaded: boolean, dt: number) {
  const goal = loaded ? 1 : Math.min(fraction, MAX_BEFORE_LOADED);
  if (goal <= shown) return shown;
  const rate = Math.min(FASTEST, Math.max(loaded ? 0.4 : 0.04, (goal - shown) * 6));
  return Math.min(goal, shown + rate * Math.min(dt, 0.25)); // loading makes long frames: count most of each
}

const STAGES = { rock: [0, 0.28], ground: [0.12, 0.45], roads: [0.4, 0.62], lamps: [0.75, 0.93] } as const; // lamps: their glow, at night
const OBJECTS = [0.52, 0.93] as const;
const POP = 0.07; // how much progress one piece takes to pop up

/** How far along a stage is at progress `p`, eased, 0 to 1. */
export function stageAt(stage: keyof typeof STAGES, p: number) {
  const [from, to] = STAGES[stage];
  const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** Pieces in the order they pop up, from the island's middle outward; `order` runs 0 to 1. */
export function buildOrder<T extends { at: readonly [number, number] }>(pieces: readonly T[]) {
  return [...pieces]
    .sort((a, b) => Math.hypot(...a.at) - Math.hypot(...b.at))
    .map((piece, i) => ({ piece, order: i / Math.max(1, pieces.length - 1) }));
}

/** A piece's size at progress `p`: nothing, then a pop with a little overshoot, then full. `still` skips the pop. */
export function popScale(p: number, order: number, still: boolean) {
  const t = (p - (OBJECTS[0] + order * (OBJECTS[1] - OBJECTS[0] - POP))) / POP;
  if (t <= 0) return 0;
  if (still || t >= 1 - 1e-9) return 1;
  return 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
}
