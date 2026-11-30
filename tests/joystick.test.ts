import { test } from "node:test";
import assert from "node:assert/strict";
import { STICK_TRAVEL, inStickZone, stickInput } from "../src/joystickMath.ts";

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("the left half of the screen walks, the right half looks", () => {
  assert.equal(inStickZone(0, 390), true);
  assert.equal(inStickZone(194, 390), true);
  assert.equal(inStickZone(195, 390), false);
});
test("resting or barely moved gives no input", () => {
  assert.deepEqual(stickInput(0, 0), { x: 0, y: 0, knobX: 0, knobY: 0 });
  const small = stickInput(STICK_TRAVEL * 0.1, 0);
  assert.equal(small.x, 0);
  assert.equal(small.knobX, STICK_TRAVEL * 0.1);
});
test("input ramps from zero at the dead zone", () => near(stickInput(STICK_TRAVEL * 0.56, 0).x, 0.5));
test("pushing past the rim is full speed with the knob held on the rim", () => {
  const s = stickInput(500, 0);
  near(s.x, 1);
  near(s.y, 0);
  near(s.knobX, STICK_TRAVEL);
});
test("up on the screen is forward", () => near(stickInput(0, -STICK_TRAVEL).y, 1));
