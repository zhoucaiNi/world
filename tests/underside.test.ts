import { test } from "node:test";
import assert from "node:assert/strict";
import { terrainHeight } from "../src/terrainMath.ts";
import { undersideMesh, type Point } from "../src/undersideMath.ts";
import { ELEVATION, FIT_RADIUS, OVERVIEW_FOV, fitDistance, orbitPosition } from "../src/overviewMath.ts";

// The ground disc's outer ring: radius 30, 180 segments, following the hills.
const RIM: Point[] = Array.from({ length: 180 }, (_, j) => {
  const a = (j / 180) * Math.PI * 2;
  const x = Math.cos(a) * 30;
  const z = Math.sin(a) * 30;
  return [x, terrainHeight(x, z, []), z];
});

const { soil, rock } = undersideMesh(RIM);
const positions = [...soil.positions, ...rock.positions];
const faces: [Point, Point, Point][] = [];
for (let i = 0; i < positions.length; i += 9) {
  const at = (k: number): Point => [positions[i + k], positions[i + k + 1], positions[i + k + 2]];
  faces.push([at(0), at(3), at(6)]);
}
const key = (p: Point) => p.map((v) => v.toFixed(4)).join(",");

test("closes against the ground rim with no gap or hole", () => {
  const uses = new Map<string, number>();
  for (const [a, b, c] of faces) for (const [p, q] of [[a, b], [b, c], [c, a]]) {
    const edge = [key(p), key(q)].sort().join("|");
    uses.set(edge, (uses.get(edge) ?? 0) + 1);
  }
  const open = [...uses].filter(([, n]) => n !== 2).map(([edge]) => edge).sort();
  const rimEdges = RIM.map((p, j) => [key(p), key(RIM[(j + 1) % RIM.length])].sort().join("|")).sort();
  assert.deepEqual(open, rimEdges);
});
test("stays under the ground", () => {
  for (const [a, b, c] of faces) for (let i = 0; i <= 8; i++) for (let j = 0; i + j <= 8; j++) {
    const [x, y, z] = [0, 1, 2].map((k) => a[k] + ((b[k] - a[k]) * i + (c[k] - a[k]) * j) / 8);
    const over = y - terrainHeight(x, z, []);
    assert.ok(over < 0.05, `${over} m above the ground at ${x},${z}`);
  }
});
test("shows well below the island's front edge in the default view, and stays on screen", () => {
  const distance = fitDistance(FIT_RADIUS, OVERVIEW_FOV, 16 / 9);
  const half = Math.tan((OVERVIEW_FOV * Math.PI) / 360);
  for (let yaw = 0; yaw < Math.PI * 2; yaw += Math.PI / 12) {
    const cam = orbitPosition(yaw, ELEVATION, distance);
    const [sin, cos] = [Math.sin(ELEVATION), Math.cos(ELEVATION)];
    // Height on screen, -1 at the bottom edge and 1 at the top.
    const screen = ([px, py, pz]: Point) => {
      const [x, y, z] = [px - cam[0], py - cam[1], pz - cam[2]];
      const ahead = -(x * Math.sin(yaw) + z * Math.cos(yaw)); // horizontal distance along the view
      return (y * cos + ahead * sin) / (ahead * cos - y * sin) / half;
    };
    const edge = Math.min(...RIM.map(screen));
    const tip = Math.min(...faces.flat().map(screen));
    assert.ok(edge - tip > 0.25, `shows only ${((edge - tip) * 50).toFixed(1)}% of the screen height below the edge`);
    assert.ok(tip > -0.9, `reaches ${tip.toFixed(2)}, off the bottom`);
  }
});
test("every face looks outward", () => {
  for (const [a, b, c] of faces) {
    const u = [0, 1, 2].map((k) => b[k] - a[k]);
    const v = [0, 1, 2].map((k) => c[k] - a[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const [x, y, z] = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3);
    assert.ok(n[0] * x + n[1] * (y + 1) + n[2] * z > 0, `face at ${x},${y},${z}`);
  }
});
test("has one shade per vertex, the same on every load", () => {
  for (const band of [soil, rock]) assert.equal(band.shades.length * 3, band.positions.length);
  assert.deepEqual(undersideMesh(RIM), { soil, rock });
});
