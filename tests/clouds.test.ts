import { test } from "node:test";
import assert from "node:assert/strict";
import { CLOUDS, CLOUD_ASPECT, cloudLayout } from "../src/cloudMath.ts";
import { FIT_RADIUS, OVERVIEW_FOV, TILT, ZOOM, fitDistance, orbitPosition } from "../src/overviewMath.ts";

type V = [number, number, number];
const TURN = Math.PI * 2;

// The island as seen: the ground disc up to hill height, and the taller things standing near its middle.
const ISLAND: V[] = [[30, 0], [30, 4], [22, 0], [22, 12], [12, 0], [12, 12], [0, 0]].flatMap(([r, y]) =>
  Array.from({ length: 60 }, (_, i): V => [Math.cos((i / 60) * TURN) * r, y, Math.sin((i / 60) * TURN) * r]));

// Every zoom limit, on a wide screen and a tall phone.
const DISTANCES = [16 / 9, 390 / 844].flatMap((aspect) =>
  [ZOOM.min, 1, ZOOM.max].map((z) => fitDistance(FIT_RADIUS, OVERVIEW_FOV, aspect) * z));

test("both worlds have clouds, all below the island, laid out the same on every load", () => {
  for (const rings of [CLOUDS.town, CLOUDS.jurassic]) {
    const clouds = cloudLayout(rings);
    assert.equal(clouds.length, rings.reduce((n, r) => n + r.count, 0));
    assert.ok(clouds.length > 0);
    for (const c of clouds) assert.ok(c.y <= -6, `cloud at height ${c.y}`);
    assert.deepEqual(cloudLayout(rings), clouds);
  }
});

for (const world of ["town", "jurassic"] as const) {
  test(`no ${world} cloud is ever drawn over the island, wherever it drifts`, () => {
    for (let deg = 25; deg <= 85; deg += 5) {
      const e = Math.max(TILT.min, Math.min(TILT.max, (deg * Math.PI) / 180));
      for (const d of DISTANCES) {
        const cam = orbitPosition(0, e, d);
        const view = (p: V) => {
          const [x, y, z] = [p[0] - cam[0], p[1] - cam[1], p[2] - cam[2]];
          return { x, y: y * Math.cos(e) - z * Math.sin(e), depth: -y * Math.sin(e) - z * Math.cos(e) };
        };
        const island = ISLAND.map(view);
        for (const c of cloudLayout(CLOUDS[world])) {
          for (let a = 0; a < TURN; a += TURN / 36) {
            const s = view([Math.cos(a) * c.radius, c.y, Math.sin(a) * c.radius]);
            if (s.depth <= 2) continue; // behind the camera
            const [hw, hh] = [c.width / 2 / s.depth, (c.width * CLOUD_ASPECT) / 2 / s.depth];
            const over = island.find((p) => p.depth > s.depth
              && ((p.x / p.depth - s.x / s.depth) / hw) ** 2 + ((p.y / p.depth - s.y / s.depth) / hh) ** 2 < 1);
            assert.ok(!over, `radius ${c.radius.toFixed(1)}, height ${c.y.toFixed(1)}, width ${c.width.toFixed(1)} at ${deg}°, ${d.toFixed(0)} m`);
          }
        }
      }
    }
  });
}
