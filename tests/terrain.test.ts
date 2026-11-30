import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_HEIGHT, terrainHeight, type Zone } from "../src/terrainMath.ts";

const FLATS: Zone[] = [{ at: [10, 10], r: 3 }, { from: [-8, -8], to: [8, 8] }];
/** Every half metre of the island. */
const island: [number, number][] = [];
for (let x = -30; x <= 30; x += 0.5) for (let z = -30; z <= 30; z += 0.5) if (Math.hypot(x, z) <= 30) island.push([x, z]);

test("level inside a zone and for a metre round it", () => {
  for (const [x, z] of [[10, 10], [13.9, 10], [0, 0], [8.9, -8], [-8, 8.9]]) assert.equal(terrainHeight(x, z, FLATS), 0, `${x},${z}`);
});
test("stays between level ground and the highest hill", () => {
  for (const [x, z] of island) {
    const h = terrainHeight(x, z, FLATS);
    assert.ok(h >= 0 && h <= MAX_HEIGHT, `${h} at ${x},${z}`);
  }
});
test("has real hills and hollows in open ground", () => {
  const heights = island.map(([x, z]) => terrainHeight(x, z, []));
  assert.ok(Math.max(...heights) > 3.2, `highest ${Math.max(...heights)}`);
  assert.ok(Math.min(...heights) < 0.2, `lowest ${Math.min(...heights)}`);
});
test("rises toward the edge", () => {
  const mean = (lo: number, hi: number) => {
    const band = island.filter(([x, z]) => { const r = Math.hypot(x, z); return r >= lo && r < hi; });
    return band.reduce((sum, [x, z]) => sum + terrainHeight(x, z, []), 0) / band.length;
  };
  assert.ok(mean(20, 30) > mean(0, 10));
});
test("never too steep to walk, including where level ground meets hills", () => {
  const d = 0.1;
  for (const [x, z] of island) {
    const h = terrainHeight(x, z, FLATS);
    const slope = Math.hypot(terrainHeight(x + d, z, FLATS) - h, terrainHeight(x, z + d, FLATS) - h) / d;
    assert.ok(slope < 1, `${slope} at ${x},${z}`); // 45 degrees
  }
});
