import { test } from "node:test";
import assert from "node:assert/strict";
import { dinoActivity, shibaActivity } from "../src/activity.ts";

test("stegosaurus", () => {
  assert.equal(dinoActivity("wait", true), "resting");
  assert.equal(dinoActivity("walk", false), "wandering");
  assert.equal(dinoActivity("walk", true), "toWater");
  assert.equal(dinoActivity("face", false), "toWater");
  assert.equal(dinoActivity("drink", false), "drinking");
  assert.equal(dinoActivity("pet", true), "greeting");
});
test("shiba", () => {
  assert.equal(shibaActivity(true, true), "greeting");
  assert.equal(shibaActivity(false, true), "wandering");
  assert.equal(shibaActivity(false, false), "resting");
});
