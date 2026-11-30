import { test } from "node:test";
import assert from "node:assert/strict";
import { STICK_TRAVEL, stickInput, stickTurn } from "../src/joystickMath.ts";

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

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
test("a mostly forward push walks straight", () => {
  assert.equal(stickTurn(0), 0);
  assert.equal(stickTurn(0.2), 0);
  assert.equal(stickTurn(-0.2), 0);
});
test("turning ramps from the dead zone to full, either way", () => {
  near(stickTurn(0.6), 0.5);
  near(stickTurn(1), 1);
  near(stickTurn(-1), -1);
});
