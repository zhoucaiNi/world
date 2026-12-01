// Where the overhead view's clouds sit. No imports, so `npm test` can load it directly.

type Range = [low: number, high: number];
/** A ring of clouds round the island: metres out from its centre, below the ground, and across. */
export type CloudRing = { count: number; radius: Range; depth: Range; width: Range; opacity: number };
export type Cloud = { angle: number; radius: number; y: number; width: number; opacity: number; shape: number };

export const CLOUD_ASPECT = 0.4; // height over width

export const CLOUDS: Record<"town" | "jurassic", CloudRing[]> = {
  town: [
    { count: 7, radius: [32, 46], depth: [10, 18], width: [18, 28], opacity: 0.8 },
    { count: 9, radius: [55, 85], depth: [14, 30], width: [22, 38], opacity: 0.55 },
  ],
  // Mist: more of it, tucked in against the rock.
  jurassic: [
    { count: 11, radius: [20, 34], depth: [10, 15], width: [20, 30], opacity: 0.65 },
    { count: 7, radius: [46, 75], depth: [14, 26], width: [24, 40], opacity: 0.5 },
  ],
};

const noise = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }; // 0..1, repeatable
const within = ([low, high]: Range, t: number) => low + (high - low) * t;

export function cloudLayout(rings: CloudRing[]): Cloud[] {
  return rings.flatMap((ring, r) => Array.from({ length: ring.count }, (_, i): Cloud => {
    const roll = (k: number) => noise(r * 101 + i * 13 + k);
    return {
      angle: ((i + 0.6 * roll(1) + 0.5 * r) / ring.count) * Math.PI * 2,
      radius: within(ring.radius, roll(2)),
      y: -within(ring.depth, roll(3)),
      width: within(ring.width, roll(4)),
      opacity: ring.opacity,
      shape: Math.floor(roll(5) * 3),
    };
  }));
}
