// The shape of the rock that hangs under the island in the overhead view. No imports, so `npm test` can load it directly.

export type Point = [x: number, y: number, z: number];
/** Loose triangles (three vertices a face), with one brightness per vertex, the same across a face. */
export type Band = { positions: number[]; shades: number[] };

const FACETS = 18; // rock faces round the island, each spanning a whole number of rim segments
const SOIL = 1.2; // m, the earth band under the grass
// Radius as a share of the rim's. Seen from 25° up, rock shows past the front edge only where it drops faster than it
// narrows by about 1 in 2, so it has to be nearly as deep as the island's radius.
const RINGS: [radius: number, y: number][] = [[0.89, -6], [0.68, -15], [0.38, -24]];
const TIP: Point = [1.5, -33, -1];

const noise = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }; // 0..1, repeatable

function band(faces: Point[][], seed: number): Band {
  return {
    positions: faces.flat(2),
    shades: faces.flatMap((_, i) => { const s = 0.8 + 0.4 * noise(seed + i); return [s, s, s]; }),
  };
}

/** The underside of the ground whose outer ring is `rim`, in order of increasing angle (x toward z). */
export function undersideMesh(rim: Point[]): { soil: Band; rock: Band } {
  const n = rim.length;
  const step = n / FACETS;
  const foot = rim.map(([x, y, z]): Point => [x * 0.99, y - SOIL, z * 0.99]);
  const soil = rim.flatMap((p, j) => {
    const k = (j + 1) % n;
    return [[p, rim[k], foot[j]], [rim[k], foot[k], foot[j]]];
  });

  const rings = RINGS.map(([share, y], r) => Array.from({ length: FACETS }, (_, k): Point => {
    const [x, , z] = rim[k * step];
    const out = share * (0.93 + 0.14 * noise(r * 31 + k));
    return [x * out, y + 2 * (noise(r * 47 + k + 0.5) - 0.5), z * out];
  }));
  const rock: Point[][] = [];
  for (let k = 0; k < FACETS; k++) {
    const next = (k + 1) % FACETS;
    // The fine foot of the soil meets the first coarse ring: half its points fan to each end of the facet.
    const [a, b] = [rings[0][k], rings[0][next]];
    const mid = Math.floor(step / 2);
    for (let i = 0; i < step; i++) rock.push([foot[k * step + i], foot[(k * step + i + 1) % n], i < mid ? a : b]);
    rock.push([foot[k * step + mid], b, a]);
    for (let r = 0; r + 1 < rings.length; r++) {
      rock.push([rings[r][k], rings[r][next], rings[r + 1][k]], [rings[r][next], rings[r + 1][next], rings[r + 1][k]]);
    }
    const last = rings[rings.length - 1];
    rock.push([last[k], last[next], TIP]);
  }
  return { soil: band(soil, 1), rock: band(rock, 500) };
}
