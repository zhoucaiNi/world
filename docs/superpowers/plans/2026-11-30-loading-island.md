# Loading screen island: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** the loading screen draws the world's island assembling, from the overview's angle, and dissolves into it.

**Architecture:** `src/loadingMath.ts` (no imports, so `npm test` loads it) holds the camera projection, the pace and the
order things appear. `src/loadingDraw.ts` paints one frame on a 2D canvas from the layout data, lit and tone mapped
like the real scene. `src/LoadingIsland.tsx` runs the frames and shows the words.

**Tech stack:** canvas 2D, React. No new dependencies or assets.

**Spec:** `docs/superpowers/specs/2026-11-30-loading-island-design.md`

## Global constraints

- Order by progress: rock 0 to 28%, ground 12 to 45%, roads, shore and water 40 to 62%, objects 52 to 93%.
- At least 1.8 s on screen; progress never goes back. Dissolve is the existing 0.9 s fade.
- Words: "Loading the town" / "Loading the Jurassic", percentage, thin bar, controls tip underneath.
- Reduced motion: no popping or drifting. Campfire arrivals unchanged.

## Review focus

- The screen never lifting: a stalled build, a background tab, models streaming in waves.
- Drawing misaligned with the real view on portrait or after a resize.
- Words covering the island on a landscape phone.
- A flash of a different colour between the first card, the drawing and the world.
- Drawing slowing the real load down.

- [x] **1. Maths.** Test first (`tests/loading.test.ts`): `projector` agrees with three's camera; `advance` takes 1.8 to
  2.2 s when everything is already loaded, never goes back, holds below 100% until loaded; `buildOrder` includes every
  piece and all are full size at 100%.
- [x] **2. First card.** Test first (`tests/boot.test.ts`): `index.html` carries the same sky colours and words as the
  app. Then the inline script.
- [x] **3. Draw.** `loadingDraw.ts`, `LoadingIsland.tsx`, App wiring (screen lifts when loaded and built), styles;
  remove `LoadingMap.tsx` and the map layers only it used.
- [x] **4. Verify.** Tests, build, slowed-connection screenshots (both worlds, day and night, desktop and phone sizes),
  overlay of the last frame on the real view, timing against today's, reduced motion, README.
