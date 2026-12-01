import { test } from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { MAX_BEFORE_LOADED, advance, buildOrder, popScale, projector, stageAt } from "../src/loadingMath.ts";
import { ELEVATION, FIT_RADIUS, OVERVIEW_FOV, YAW, fitDistance, orbitPosition } from "../src/overviewMath.ts";
import { HOUSES, ROADS } from "../src/townLayout.ts";

test("draws every point where the overview camera shows it, on any screen shape", () => {
  for (const [width, height] of [[1440, 800], [390, 844], [844, 390]]) {
    const at = orbitPosition(YAW, ELEVATION, fitDistance(FIT_RADIUS, OVERVIEW_FOV, width / height));
    const camera = new PerspectiveCamera(OVERVIEW_FOV, width / height, 2, 2000);
    camera.position.set(...at);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const project = projector(width, height, at, OVERVIEW_FOV);
    for (const point of [[0, 0, 0], [28, 0, 0], [-14.5, 0, 20], [3, 7, -18], [0, -33, 0], [-20, 4, -20]] as const) {
      const real = new Vector3(...point).project(camera);
      const [x, y] = project(...point);
      assert.ok(Math.abs(x - ((real.x + 1) / 2) * width) < 1e-6, `x of ${point} on ${width}x${height}`);
      assert.ok(Math.abs(y - ((1 - real.y) / 2) * height) < 1e-6, `y of ${point} on ${width}x${height}`);
    }
    assert.ok(project(0, 0, 20)[2] < project(0, 0, -20)[2], "depth does not grow away from the camera");
  }
});

/** Seconds to a finished drawing, loading being complete from `loadedAt`, with the load reporting `fraction`. */
function run(loadedAt: number, fraction: (t: number) => number, frame = 1 / 60) {
  let shown = 0;
  let t = 0;
  while (shown < 1 && t < 60) {
    t += frame;
    const next = advance(shown, fraction(t), t >= loadedAt, frame);
    assert.ok(next >= shown, `went back from ${shown} to ${next}`);
    assert.ok(t >= loadedAt || next <= MAX_BEFORE_LOADED, `reached ${next} before loading finished`);
    shown = next;
  }
  return t;
}

test("a world that is already loaded still takes 1.8 to 2.2 s to build", () => {
  const t = run(0, () => 1);
  assert.ok(t >= 1.8 && t <= 2.2, `${t} s`);
});
test("a slow load is followed, holds short of the end, then finishes at once", () => {
  const t = run(10, (s) => (s < 4 ? 0.2 : s < 10 ? 0.6 : 1));
  assert.ok(t >= 10 && t < 10.9, `${t} s`);
});
test("progress that falls back, as streaming models report, never pulls the drawing back", () => {
  run(6, (s) => (Math.floor(s) % 2 ? 0.1 : 0.8));
});
test("slow frames do not stretch the build much", () => {
  const t = run(0, () => 1, 0.2);
  assert.ok(t <= 2.6, `${t} s`);
});
test("the island goes up in the designed order", () => {
  assert.deepEqual(["rock", "ground", "roads"].map((s) => stageAt(s as "rock", 0)), [0, 0, 0]);
  assert.equal(stageAt("rock", 0.28), 1);
  assert.equal(stageAt("ground", 0.12), 0);
  assert.equal(stageAt("ground", 0.45), 1);
  assert.equal(stageAt("roads", 0.4), 0);
  assert.equal(stageAt("roads", 0.62), 1);
});
test("every piece appears, nearest the middle first, none before 52% and all by 93%", () => {
  const trees = Array.from({ length: 52 }, (_, i) => ({ at: [Math.cos(i) * (12 + (i % 14)), Math.sin(i) * (12 + (i % 14))] as [number, number] }));
  const layout = [...HOUSES, ...trees, ...ROADS.map((r) => ({ at: r[0] }))];
  const built = buildOrder(layout);
  assert.equal(built.length, layout.length);
  assert.deepEqual(new Set(built.map((b) => b.piece)), new Set(layout));
  for (const b of built) {
    assert.equal(popScale(0.52, b.order, false), 0);
    assert.equal(popScale(0.93, b.order, false), 1);
    assert.equal(popScale(1, b.order, true), 1);
  }
  const far = (b: (typeof built)[number]) => Math.hypot(...b.piece.at);
  const sorted = [...built].sort((a, b) => a.order - b.order);
  assert.deepEqual(sorted.map(far), [...sorted.map(far)].sort((a, b) => a - b));
});
test("with reduced motion pieces are either there or not", () => {
  for (let p = 0; p <= 1; p += 0.005) assert.ok([0, 1].includes(popScale(p, 0.5, true)));
});
