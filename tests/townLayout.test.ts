import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BENCHES, DOCK, FALLS_AT, HOUSES, LAKE, LANTERNS, PROPS_PLACED, ROADS, WINDMILL, deckLift, doorOf, lakeDistance, roadDistance, splashDistance, walkDock, wallDistance,
} from "../src/townLayout.ts";

type V = [number, number];
const CAMPFIRE: V = [12.5, 12.5];
const SPAWN: V = [0, 17.5];
const dist = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Every quarter metre or so along each road. */
const along = ROADS.flatMap((line) => line.slice(1).flatMap((to, i) => {
  const from = line[i];
  const n = Math.ceil(dist(from, to) * 4);
  return Array.from({ length: n + 1 }, (_, k): V => [from[0] + ((to[0] - from[0]) * k) / n, from[1] + ((to[1] - from[1]) * k) / n]);
}));
const ends = ROADS.flatMap((line) => [line[0], line[line.length - 1]]);
const corners = (h: (typeof HOUSES)[number]): V[] => {
  const side = h.facing === "e" || h.facing === "w";
  const w = (side ? h.depth : h.width) * 1.25;
  const d = (side ? h.width : h.depth) * 1.25;
  return [[h.at[0] - w, h.at[1] - d], [h.at[0] + w, h.at[1] - d], [h.at[0] + w, h.at[1] + d], [h.at[0] - w, h.at[1] + d]];
};

test("has the six houses of the design, two of them new one-floor cottages", () => {
  assert.deepEqual(HOUSES.map((h) => [...h.at, h.facing, h.width, h.floors]), [
    [-8.5, -16, "s", 3, 2], [3, -18.5, "s", 3, 2], [17, -3, "w", 3, 2], [-18, -5, "e", 3, 2],
    [14.5, -15.5, "s", 2, 1], [-20.5, 5.5, "s", 2, 1],
  ]);
});
test("houses stand on the island, apart from each other, the windmill, the campfire and the lake", () => {
  HOUSES.forEach((h, i) => {
    for (const [x, z] of corners(h)) {
      assert.ok(Math.hypot(x, z) < 27.5, `house ${i} reaches ${Math.hypot(x, z)}`);
      assert.ok(lakeDistance(x, z) > 1, `house ${i} is ${lakeDistance(x, z)} from the lake`);
    }
    assert.ok(wallDistance(h, ...WINDMILL.at) > 3, `house ${i} crowds the windmill`);
    assert.ok(wallDistance(h, ...CAMPFIRE) > 6, `house ${i} crowds the campfire`);
    HOUSES.slice(i + 1).forEach((o) => {
      const gap = Math.min(...corners(o).map(([x, z]) => wallDistance(h, x, z)), ...corners(h).map(([x, z]) => wallDistance(o, x, z)));
      assert.ok(gap > 1.5, `houses ${i} and ${HOUSES.indexOf(o)} are ${gap} apart`);
    });
  });
});
test("a road reaches every door, the windmill, the campfire, the dock and the entrance", () => {
  const reaches = (to: V, within: number, what: string) =>
    assert.ok(ends.some((e) => dist(e, to) <= within), `no road ends within ${within} m of ${what}`);
  HOUSES.forEach((h, i) => reaches(doorOf(h), 1.6, `door ${i}`));
  reaches([WINDMILL.at[0], WINDMILL.at[1] + 2.5], 1.5, "the windmill door");
  reaches(CAMPFIRE, 3.6, "the campfire");
  reaches(DOCK.from, 0.8, "the dock");
  assert.ok(roadDistance(...SPAWN) < 0, "the entrance is off the road");
});
test("roads keep out of houses and water", () => {
  for (const [x, z] of along) {
    assert.ok(lakeDistance(x, z) > -0.2, `road in the lake at ${x},${z}`);
    HOUSES.forEach((h, i) => {
      const atDoor = dist([x, z], doorOf(h)) < 1.6;
      assert.ok(atDoor || wallDistance(h, x, z) > 0.8, `road hits house ${i} at ${x},${z}`);
    });
  }
});
test("the lake spills over the rim and the dock reaches into it", () => {
  const rim = Array.from({ length: 360 }, (_, i) => lakeDistance(Math.cos((i * Math.PI) / 180) * 30, Math.sin((i * Math.PI) / 180) * 30));
  assert.ok(rim.filter((d) => d < 0).length > 8, "too little water reaches the edge");
  assert.ok(lakeDistance(...DOCK.to) < -1.5, `dock ends ${lakeDistance(...DOCK.to)} from the shore`);
  assert.ok(LAKE.deep < LAKE.r * 0.75, "no shallows to wade");
});
test("benches sit on the shore and lanterns light the roads without standing in them", () => {
  for (const [x, z] of BENCHES) {
    const d = lakeDistance(x, z);
    assert.ok(d > 0.8 && d < 4.5, `bench ${x},${z} is ${d} from the water`);
    assert.ok(roadDistance(x, z) > 0.4, `bench on a road at ${x},${z}`);
  }
  assert.ok(LANTERNS.length <= 8);
  for (const [x, z] of LANTERNS) {
    assert.ok(roadDistance(x, z) > 0.2 && roadDistance(x, z) < 2.5, `lantern ${x},${z} is ${roadDistance(x, z)} from a road`);
    assert.ok(lakeDistance(x, z) > 0.5, `lantern in the lake at ${x},${z}`);
    for (const h of HOUSES) assert.ok(wallDistance(h, x, z) > 0.8, `lantern in a house at ${x},${z}`);
  }
});
test("placed things stay off the roads, out of the water and outside houses", () => {
  for (const p of PROPS_PLACED) {
    const [x, z] = p.at;
    assert.ok(roadDistance(x, z) > 0.3, `${p.kind} on a road at ${x},${z}`);
    assert.ok(lakeDistance(x, z) > 0.5, `${p.kind} in the water at ${x},${z}`);
    assert.ok(Math.hypot(x, z) < 27, `${p.kind} off the island at ${x},${z}`);
    for (const h of HOUSES) assert.ok(wallDistance(h, x, z) > 0.5, `${p.kind} in a house at ${x},${z}`);
  }
});
test("the splash comes from the falls: loudest beside them, faint at the dock, silent at the crossroads", () => {
  assert.ok(lakeDistance(...FALLS_AT) < 0, "the falls are not in the water");
  assert.ok(Math.abs(Math.hypot(...FALLS_AT) - 30) < 0.1, "the falls are not at the rim");
  // The sound is full at 2 or less and silent at 10 or more.
  assert.equal(splashDistance(FALLS_AT[0] + 5, FALLS_AT[1] - 3), 2);
  const dock = splashDistance(...DOCK.from);
  assert.ok(dock > 5 && dock < 9, `dock hears ${dock}`);
  assert.ok(splashDistance(0, 0) >= 10);
});

const LENGTH = dist(DOCK.from, DOCK.to);
const AHEAD: V = [(DOCK.to[0] - DOCK.from[0]) / LENGTH, (DOCK.to[1] - DOCK.from[1]) / LENGTH];
const ASIDE: V = [-AHEAD[1], AHEAD[0]];
/** A point `along` metres out from the dock's shore end and `across` to one side of its middle. */
const dockAt = (along: number, across = 0): V => [DOCK.from[0] + AHEAD[0] * along + ASIDE[0] * across, DOCK.from[1] + AHEAD[1] * along + ASIDE[1] * across];
const measure = (p: { x: number; z: number }) => {
  const [x, z] = [p.x - DOCK.from[0], p.z - DOCK.from[1]];
  return { along: x * AHEAD[0] + z * AHEAD[1], across: x * ASIDE[0] + z * ASIDE[1] };
};
/** One walker's step, the way Player takes it. */
const step = (p: { x: number; z: number }, [dx, dz]: V) => {
  const was: V = [p.x, p.z];
  p.x += dx * 0.15;
  p.z += dz * 0.15;
  return walkDock(was, p);
};

test("you can walk from the shore to the end of the dock, over the water, and no further", () => {
  const [x, z] = dockAt(-1.5);
  const p = { x, z };
  for (let i = 0; i < 100; i++) step(p, AHEAD);
  assert.ok(measure(p).along > LENGTH - 0.6 && measure(p).along <= LENGTH, `stopped ${measure(p).along} along`);
  assert.ok(lakeDistance(p.x, p.z) < -1, "not out over the water");
  assert.equal(step(p, AHEAD), true);
});
test("you cannot step off the dock's sides, and can walk back to the shore", () => {
  const [x, z] = dockAt(3);
  const p = { x, z };
  for (const side of [ASIDE, [-ASIDE[0], -ASIDE[1]] as V]) {
    for (let i = 0; i < 20; i++) assert.equal(step(p, side), true);
    assert.ok(Math.abs(measure(p).across) < DOCK.width / 2, `slid to ${measure(p).across}`);
  }
  let onDock = true;
  for (let i = 0; i < 40; i++) onDock = step(p, [-AHEAD[0], -AHEAD[1]]);
  assert.ok(measure(p).along < -1, "never reached the shore");
  assert.equal(onDock, false);
});
test("the water beside the dock still collides as before", () => {
  for (const [along, across] of [[2.5, 1.4], [4, -1.4]]) {
    const [x, z] = dockAt(along, across);
    assert.equal(walkDock([x, z], { x, z }), false);
  }
});
test("the deck lifts you onto the planks with no jump", () => {
  assert.equal(deckLift(...dockAt(-1.5)), 0);
  assert.equal(deckLift(...dockAt(3, 1.4)), 0);
  assert.ok(Math.abs(deckLift(...dockAt(3)) - 0.33) < 1e-9);
  let last = 0;
  for (let along = -1.5; along < 3; along += 0.15) {
    const lift = deckLift(...dockAt(along));
    assert.ok(lift >= last && lift - last < 0.15, `jumps from ${last} to ${lift} at ${along}`);
    last = lift;
  }
});
