# Overview View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A switchable overhead view of each world that shows what moves, with a live status above the animal.

**Architecture:** One small store holds the view mode and a 0..1 blend. `Player` keeps writing the first-person camera pose; a new `Overview` component, mounted after it, blends that pose toward the overhead one. Everything else reads the store to pause first-person behaviour or drop detail.

**Tech Stack:** Vite, React 18, @react-three/fiber 8, drei 9, three 0.170, TypeScript. Tests use Node's built-in runner (Node 26 runs `.ts` directly).

**Spec:** `docs/superpowers/specs/2026-11-30-overview-view-design.md`

## Global Constraints

- Branch `feat/overview-view` from up-to-date `origin/main`.
- No new dependencies, backend or API keys.
- `npm test` and `npm run build` pass at the end of every task.
- Modules under test (`overviewMath.ts`, `viewMode.ts`, `activity.ts`) import nothing local and never touch `document` or `window` at load.
- Follow `AGENTS.md`: 44 px touch targets, visible focus, keyboard and touch paths, reduced motion, PR screenshot, report untested cases.
- First-person behaviour must be unchanged when overview is never opened.
- New HTML UI uses the existing world tokens and `interaction-prompt` / `hint` styles; no colour literals (the town already overrides the keycap colour by day and night).
- `isPov()` is the gate for first-person behaviour: true only when mode is `"pov"` **and** blend is `0`.

**Preview URLs** (`npm run dev`, then `http://localhost:5173/`): `?time=12`, `?time=21.5`, `?world=jurassic&debug` (G sends the animal to drink), `?debug&touch`.

## Files

| File | Change |
|---|---|
| `src/overviewMath.ts` | new: framing, orbit and blend maths |
| `src/viewMode.ts` | new: view mode store |
| `src/Overview.tsx` | new: overhead camera and its input |
| `src/activity.ts` | new: animal activity mapping and store |
| `src/AnimalTag.tsx` | new: ring and status tag |
| `src/World.tsx` | mount `Overview`; overview detail level |
| `src/Player.tsx`, `Flashlight.tsx`, `Radio.tsx`, `Shiba.tsx`, `Dino.tsx` | pause first-person behaviour; animals publish activity |
| `src/lod.ts`, `src/Halftone.tsx` | overview detail level |
| `src/App.tsx`, `styles.css`, `worldConfig.ts`, `About.tsx`, `README.md` | button, HUD, copy, docs |

## Review Focus

1. V pressed while seated or mid-sit at the campfire: the same seat on return; F does nothing in overview (Task 2).
2. V pressed with WASD, an arrow or the joystick held: the player does not drift, and no key stays stuck (Task 2).
3. Touch tap on the animal in overview: no pet, affection unchanged (Task 2).
4. Portrait phone, landscape phone, window resized while in overview: whole island in frame, controls reachable (Tasks 1, 5).
5. Park at night with the flashlight on: no beam from the sky, and the animal is still easy to find (Tasks 2, 4).

---

### Task 1: View maths and view store

**Files:**
- Create: `src/overviewMath.ts`, `src/viewMode.ts`, `tests/overview.test.ts`
- Modify: `package.json` (add `"test": "node --test \"tests/*.test.ts\""`)

**Interfaces (Produces):**

```ts
// overviewMath.ts
export const FIT_RADIUS = 31;            // island radius 28 plus rim and margin
export const POV_FOV = 70, OVERVIEW_FOV = 30;
export const ELEVATION = (50 * Math.PI) / 180;
export const ZOOM = { min: 0.55, max: 1.15 };
export const BLEND_SECONDS = 0.9;
export function fitDistance(radius: number, fovDeg: number, aspect: number): number;
export function orbitPosition(yaw: number, elevation: number, distance: number): [number, number, number];
export function stepBlend(blend: number, target: 0 | 1, dt: number, instant: boolean): number;
export function smoothstep(t: number): number;
export function clampZoom(zoom: number): number;

// viewMode.ts
export type ViewMode = "pov" | "overview";
export const viewState: { mode: ViewMode; blend: number };
export function isPov(): boolean;
export function setViewMode(mode: ViewMode): void;
export function toggleView(): void;
export function setViewBlend(blend: number): void;  // notifies subscribers only when isPov() changes
export function useViewMode(): ViewMode;
export function useIsPov(): boolean;
```

- [ ] **Step 1: Write the failing tests** in `tests/overview.test.ts`

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ELEVATION, clampZoom, fitDistance, orbitPosition, stepBlend } from "../src/overviewMath.ts";
import { isPov, setViewBlend, setViewMode } from "../src/viewMode.ts";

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
test("first person resumes only after the camera is back", () => {
  assert.equal(isPov(), true);
  setViewMode("overview");
  assert.equal(isPov(), false);
  setViewBlend(1);
  setViewMode("pov");
  assert.equal(isPov(), false);
  setViewBlend(0);
  assert.equal(isPov(), true);
});
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL, cannot find `src/overviewMath.ts`.
- [ ] **Step 3: Implement both modules.** `fitDistance` fits a sphere in the narrower half-angle: `radius / sin(min(v, atan(tan(v) * aspect)))`, `v` = half the vertical fov. `orbitPosition` is `[sin(yaw)·cos(el), sin(el), cos(yaw)·cos(el)] · distance`. The store follows the `useSyncExternalStore` pattern in `src/aim.ts`.
- [ ] **Step 4: Run** `npm test && npm run build`. Expected: 6 tests pass, build succeeds.
- [ ] **Step 5: Commit** `feat(overview): add view mode store and camera maths`

### Task 2: Overhead camera, toggle and input safety

**Files:**
- Create: `src/Overview.tsx`
- Modify: `src/World.tsx` (mount `<Overview />` directly **after** `<Player />`, so it runs later each frame), `src/Player.tsx`, `src/App.tsx`, `src/Flashlight.tsx`, `src/Radio.tsx`, `src/Shiba.tsx`, `src/Dino.tsx`, `src/styles.css`

**Interfaces:** Consumes all of Task 1. Produces `export default function Overview(): null` and `<html data-view="pov|overview">`.

- [ ] **Step 1: `Overview.tsx` camera.** Each frame: `setViewBlend(stepBlend(...))`, `instant` from `prefers-reduced-motion`. At blend `0`, restore fov `POV_FOV` and near `0.1` once and reset yaw `0`, zoom `1`. Otherwise, with `e = smoothstep(blend)`, lerp position and slerp rotation from the pose `Player` just wrote toward `orbitPosition(...)` looking at the origin, at `fitDistance(FIT_RADIUS, OVERVIEW_FOV, width / height) * zoom`; lerp fov to `OVERVIEW_FOV` and near from `0.1` to `2` (avoids ground flicker at long range); update the projection matrix.
- [ ] **Step 2: Overview input** (active only in overview mode): drag rotates 0.006 rad/px; two-finger pinch multiplies zoom by `previous / current` finger distance; wheel multiplies by `exp(deltaY * 0.001)` (non-passive, prevent default); A/D and left/right rotate at 1.2 rad/s; W/S and up/down zoom by `exp(∓0.8 * dt)`; Esc returns to `"pov"`. Clear held keys on window blur; ignore text inputs.
- [ ] **Step 3: Pause first-person behaviour** when `!isPov()`:
  - `Player.tsx`: keydown, pointerdown (no pointer lock) and pointermove (also drop the drag) return early. At the **top** of the frame loop, before movement is read and before the stick-stands-you-up check, clear `held`, `stick.x`, `stick.y` (an unmounted joystick never fires its release). Keep position, yaw, pitch and seat state, and keep writing the camera pose.
  - `Shiba.tsx`, `Dino.tsx`: `inReach` returns false; the touch `onClick` does not pet.
  - `Flashlight.tsx`: not "nearby"; spotlight intensity `0` (keep the light mounted, so shaders do not recompile).
  - `Radio.tsx`: `near` is false.
- [ ] **Step 4: `App.tsx`.**
  - Button in `.top-buttons`, left of the menu: class `toggle interaction-prompt view-toggle`, `InteractionCue` with control `V` (none on touch) and action `Overview`, or `Walk` while in overview. Blur after click.
  - One toggle function (exit pointer lock, then `toggleView()`) for the button and the V key. V ignores repeat, modifiers, text inputs, `!ready` and the paused state.
  - When `!useIsPov()`: do not render the seat and flashlight prompts, `.seat-actions`, crosshair, pet prompt, walking hint or `Joystick`; ignore F, P, L, I; walking keys do not dismiss the walking hint.
  - In overview mode show a `.hint`: `Drag or A/D to rotate · scroll or W/S to zoom`, touch `Drag to rotate · pinch to zoom`.
  - Set `document.documentElement.dataset.view` from `useIsPov()`.
- [ ] **Step 5: CSS.** Under `:root[data-view="overview"]`, `display: none` for `.minimap`, `.affection`, `.ranger-helper`, `.gear-hud` (hidden, not unmounted, so field notes stay collapsed or open).
- [ ] **Step 6: Run** `npm test && npm run build`. Expected: PASS.
- [ ] **Step 7: Check in the browser,** both worlds:
  - V, button and Esc fly out and back to the same view. With reduced motion, it cuts.
  - Sit at the campfire, press V mid-sit, press F, press V: still seated, world unchanged.
  - Hold W, press V, release, press V: player has not moved and does not walk on.
  - `?debug&touch`: tap the animal in overview, return; affection unchanged.
  - `?debug&touch`: sit, hold the stick, tap Overview, release, tap Walk: still seated.
  - Park, flashlight on, `time=21.5`: no beam in overview, beam back when walking.
  - Open and close the menu in overview: still in overview, Esc closes only the menu.
- [ ] **Step 8: Commit** `feat(overview): switch between walking and an overhead camera`

### Task 3: Clear, lower-detail rendering from above

**Files:**
- Modify: `src/World.tsx`, `src/lod.ts`, `src/Halftone.tsx`, `src/overviewMath.ts`, `src/worldConfig.ts`, `src/Prehistoric.tsx`, `src/Birds.tsx`, `tests/overview.test.ts`

**Interfaces:** Consumes `viewState`, `smoothstep`. Produces `export const halftoneFlat: { value: number }` in `Halftone.tsx` (0 = dots as today, 1 = no dots).

- [ ] **Step 1: Fog.** In the `World` frame loop, lerp fog near and far from the world's values to `600` and `800` by `smoothstep(viewState.blend)`. (The park's fog ends at 46 m; the camera can be about 290 m away.)
- [ ] **Step 2: Dots.** Add a `uFlat` shader uniform bound to `halftoneFlat`; multiply the shader's distance factor `far` by `1.0 - uFlat`. `World` sets it to the same eased blend.
- [ ] **Step 3: Detail.** At `blend >= 0.5`: hide `Mist` and `LightShafts` (wrap in one group), and the town's `Grass` and both `Flowers` layers (bushes stay).
- [ ] **Step 4: `lod.ts`.** With `flat = viewState.blend >= 0.5` (the file already has a local `view`; do not shadow it): skip the fog-depth `cull`, put every instance in the last level, and re-sort when `flat` changes as well as when the camera moves.
- [ ] **Step 5: Park trees and night light.** Test first, in `tests/overview.test.ts`:

```ts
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
```

  `eased(from: number, to: number, blend: number): number` and `nightLift(lift: number, night: number, blend: number): number` (`1 + lift * night * smoothstep(blend)`) go in `overviewMath.ts`. `WorldConfig` gains `overview: { treeScale: number; nightLift: number }`: town `1, 0`, jurassic `0.45, 3.5`. `LodInstances` takes `overviewScale?: number` (set for the conifers), scales each copied instance's basis by `eased(1, overviewScale, blend)`, and re-sorts whenever `blend` changes. `Birds.tsx` multiplies perch and flight height by the same factor. `World` multiplies the hemisphere intensity by `nightLift(...)`.
- [ ] **Step 6: Run** `npm test && npm run build`. Expected: PASS.
- [ ] **Step 7: Check** both worlds at `time=12` and `time=21.5`: island visible to its rim, no fog, dots or ground flicker at maximum zoom-out in a portrait window; walking again looks exactly as before. Record DevTools' FPS meter for walking and overview in both worlds and report both (the whole island is drawn from above, so a drop is possible).
- [ ] **Step 8: Commit** `feat(overview): draw a clear low-detail world from above`

### Task 4: Animal status

**Files:**
- Create: `src/activity.ts`, `src/AnimalTag.tsx`, `tests/activity.test.ts`
- Modify: `src/Shiba.tsx`, `src/Dino.tsx`, `src/worldConfig.ts`, `src/App.tsx`, `src/styles.css`

**Interfaces (Produces):**

```ts
export type Activity = "resting" | "wandering" | "toWater" | "drinking" | "greeting";
export type DinoMode = "wait" | "walk" | "face" | "drink" | "pet";
export function dinoActivity(mode: DinoMode, towardWater: boolean): Activity;
export function shibaActivity(petting: boolean, walking: boolean): Activity;
export function setActivity(next: Activity): void;   // notifies only on change; starts "resting"
export function getActivity(): Activity;
export function useActivity(): Activity;
// WorldConfig additions
marker: { radius: number; height: number };  // ring radius and tag height (m); the ring colour is the --title token
text: { animalName: string; activity: Record<Activity, string> };  // added to existing text
```

| | town | jurassic |
|---|---|---|
| `marker` | 1.6, 2.4 | 2.8, 3.3 |
| `animalName` | Shiba | Stegosaurus |
| resting / wandering | Resting / Wandering | Resting / Wandering |
| toWater / drinking | Heading to the water / Drinking | Heading to the water / Drinking |
| greeting | Enjoying a pet | Greeting you |

- [ ] **Step 1: Write the failing tests** in `tests/activity.test.ts`

```ts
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
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL, cannot find `src/activity.ts`.
- [ ] **Step 3: Implement `activity.ts`,** then publish at the end of each animal's frame loop: dino `dinoActivity(s.mode, s.bank || forceDrink.current)`; shiba `shibaActivity(petting, !!target.current)`.
- [ ] **Step 4: Copy and marker** in `worldConfig.ts`, per the table.
- [ ] **Step 5: `AnimalTag.tsx`.** Render only in overview mode: a group following `live.dog`, a flat ring at `y = 0.08` (basic material, no depth write, inner radius 0.8 of outer, colour read from `--title` with `token()` from `townMap.ts` whenever `data-time` changes), and a drei `Html` at `marker.height` with `zIndexRange={[20, 0]}` (the default would cover the pause menu and About) and `<div className="animal-tag" aria-hidden>` reading `Name · Activity`. Style it like `.interaction-prompt`; `pointer-events: none` so drags pass through. In `App.tsx`, mount `{!paused && <AnimalTag />}` inside the canvas **after** `<World />`, so it reads this frame's camera.
- [ ] **Step 6: Announce** in `App.tsx`: an always-mounted, visually hidden `role="status"` paragraph, empty while walking, `Name: Activity` in overview.
- [ ] **Step 7: Run** `npm test && npm run build`. Expected: 8 tests pass, build succeeds.
- [ ] **Step 8: Check** `?world=jurassic&debug`: in overview press G; the tag goes Heading to the water, Drinking, Resting, and follows the animal. In town it alternates Wandering and Resting. At `time=21.5` the ring and tag are easy to find in both. With the menu or About open in overview, the tag does not show above it.
- [ ] **Step 9: Commit** `feat(overview): show what the animal is doing`

### Task 5: Help text, devices and screenshots

**Files:**
- Modify: `src/About.tsx`, `README.md`, `src/styles.css` (only if a check fails)
- Create: `docs/screenshots/overview-town.png`, `docs/screenshots/overview-jurassic.png`

- [ ] **Step 1: About item** titled `Overview`. Desktop: `Press V to see the world from above. Drag to rotate, scroll to zoom, and press V or Esc to walk again.` Touch: `Tap Overview to see the world from above. Drag to rotate, pinch to zoom, and tap Walk to return.`
- [ ] **Step 2: README:** one line under the intro about V and the Overview button; list the new source files under Edit; add `npm test`.
- [ ] **Step 3: Check layouts** at 1440×900, 390×844 and 844×390, both worlds, overview and walking: whole island in frame (resize while in overview too), no overlap among toggle, clock, menu and hint, toggle at least 44 px with visible keyboard focus.
- [ ] **Step 4: Real touch device** (drag, pinch, tap Walk). If none is available, say so in the PR as untested.
- [ ] **Step 5: Save the two screenshots,** run `npm test && npm run build` (PASS), commit `docs(overview): describe the overhead view`.
