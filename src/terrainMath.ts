// The shape of the ground. No imports, so `npm test` can load it directly.

export const MAX_HEIGHT = 4; // m, the highest a hill can reach (the visitor's eye is 1.2)
const MARGIN = 1; // m kept level round a zone, so the ground mesh never pokes up through paving or water
const EASE = 7; // m over which level ground rises into the hills

/** Ground that must stay level: a circle, or an axis-aligned rectangle from its north-west corner. */
export type Zone = { at: [number, number]; r: number } | { from: [number, number]; to: [number, number] };

const smooth = (lo: number, hi: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

function distanceTo(zone: Zone, x: number, z: number) {
  if ("r" in zone) return Math.max(0, Math.hypot(x - zone.at[0], z - zone.at[1]) - zone.r);
  return Math.hypot(Math.max(zone.from[0] - x, 0, x - zone.to[0]), Math.max(zone.from[1] - z, 0, z - zone.to[1]));
}

/** Rolling hills from a few crossing waves, taller toward the island's edge. */
function hills(x: number, z: number) {
  const wave = 0.5
    + 0.27 * Math.sin(0.27 * x + 1.3) * Math.cos(0.23 * z - 0.4)
    + 0.15 * Math.sin(0.17 * (x + z) + 2.1)
    + 0.08 * Math.sin(0.12 * (x - 2 * z) + 0.5);
  const rim = smooth(8, 26, Math.hypot(x, z));
  return MAX_HEIGHT * (0.65 + 0.35 * rim) * smooth(0.1, 0.9, wave);
}

/** Ground height at (x, z): the hills, eased down to 0 near every level zone. */
export function terrainHeight(x: number, z: number, flats: Zone[]) {
  let near = Infinity;
  for (const f of flats) near = Math.min(near, distanceTo(f, x, z));
  return hills(x, z) * smooth(MARGIN, MARGIN + EASE, near);
}
