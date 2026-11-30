import { test } from "node:test";
import assert from "node:assert/strict";
import { ELEVATION, TILT, clampElevation, clampZoom, eased, fitDistance, nightLift, orbitPosition, stepBlend } from "../src/overviewMath.ts";
import { isPov, setViewBlend, setViewMode, viewState } from "../src/viewMode.ts";

const near = (a: number, b: number, tol = 0.2) => assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`);

test("fits the island in a landscape window", () => near(fitDistance(31, 30, 16 / 9), 119.77));
test("pulls further back on a portrait phone", () => near(fitDistance(31, 30, 390 / 844), 252.29));
test("north is up at yaw 0", () => {
  const [x, y, z] = orbitPosition(0, ELEVATION, 100);
  assert.equal(x, 0);
  assert.ok(y > 0 && z > 0);
  near(Math.hypot(y, z), 100, 1e-9);
});
test("blend moves both ways, clamps, and can cut", () => {
  near(stepBlend(0, 1, 0.45, false), 0.5, 1e-9);
  near(stepBlend(1, 0, 0.45, false), 0.5, 1e-9);
  assert.equal(stepBlend(0.9, 1, 1, false), 1);
  assert.equal(stepBlend(0, 1, 0.001, true), 1);
});
test("zoom is limited", () => {
  assert.equal(clampZoom(0.1), 0.55);
  assert.equal(clampZoom(9), 1.15);
});
test("opens in the overhead view, already there", () => {
  assert.deepEqual(viewState, { mode: "overview", blend: 1 });
});
test("tilt is limited, short of level and of straight down", () => {
  assert.equal(clampElevation(0), TILT.min);
  assert.equal(clampElevation(2), TILT.max);
  assert.equal(clampElevation(ELEVATION), ELEVATION);
  assert.ok(TILT.min > 0 && TILT.max < Math.PI / 2);
});
test("first person resumes only after the camera is back", () => {
  setViewMode("pov");
  setViewBlend(0);
  assert.equal(isPov(), true);
  setViewMode("overview");
  assert.equal(isPov(), false);
  setViewBlend(1);
  setViewMode("pov");
  assert.equal(isPov(), false);
  setViewBlend(0);
  assert.equal(isPov(), true);
});
test("shrinks toward the target as the camera rises", () => {
  assert.equal(eased(1, 0.45, 0), 1);
  near(eased(1, 0.45, 0.5), 0.725, 1e-9);
  near(eased(1, 0.45, 1), 0.45, 1e-9);
});
test("lifts the park night only from above", () => {
  assert.equal(nightLift(3.5, 1, 0), 1);
  assert.equal(nightLift(3.5, 0, 1), 1);
  near(nightLift(3.5, 1, 1), 4.5, 1e-9);
});
