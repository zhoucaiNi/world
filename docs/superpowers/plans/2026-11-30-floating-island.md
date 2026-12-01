# Floating island backdrop: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** in the overview, show each world as an island with a rock underside, over a gradient sky with clouds.

**Architecture:** two import-free maths modules (so `npm test` loads them) shape the underside and place the clouds;
`src/Backdrop.tsx` draws both; `src/Sky.tsx` gains a screen-fixed overview layer. All of it follows `viewState.blend`.

**Tech stack:** three.js, @react-three/fiber. No new dependencies or assets.

**Spec:** `docs/superpowers/specs/2026-11-30-floating-island-design.md`

## Global constraints

- Walking view unchanged: underside and clouds hidden at blend 0, sky layer weighted 0.
- Nothing covers the island's surface, the animal or its tag at any tilt (25° to 85°).
- No change to angle, zoom, framing or the Jurassic trees. Underside tip about 33 m down (corrected from 12 m during the build).
- Clouds hold still under `prefers-reduced-motion`.

## Review focus

- Underside poking up through the ground near the rim, where hills are steep.
- A cloud drawn over the island when zoomed right in, or on a portrait screen.
- Night: underside reading as a black blob.
- A seam between ground rim and underside.
- Walking to the edge: rock or clouds visible on foot.

- [x] **1. Underside shape.** Test first, `tests/underside.test.ts`: top ring equals the given rim; all else lower;
  shows below the front edge in the default view; faces look outward; nothing above the ground over it. Then `src/undersideMath.ts`:
  `undersideMesh(rim: Point[]): { soil: Band; rock: Band }`, `Band = { positions: number[]; shades: number[] }`
  (three vertices per face, one shade per vertex).
- [x] **2. Cloud placement.** Test first, `tests/clouds.test.ts`: below ground; never in front of the island at any
  azimuth, tilt and zoom; same layout every load. Then `src/cloudMath.ts`: `CloudRing`, `CLOUDS.town`,
  `CLOUDS.jurassic`, `cloudLayout(rings): Cloud[]`, `CLOUD_ASPECT`.
- [x] **3. Draw it.** `src/Backdrop.tsx` (underside mesh from the ground's last 180 vertices; sprites orbiting slowly);
  `terrain.ts` exports `groundRim`; palette `rock`, `soil`, `cloud`; `worldConfig.overview.clouds`; mount in `World.tsx`.
- [x] **4. Sky.** `Sky.tsx`: `uOverview` layer, gradient from `skyTop` (top) to `sky` (bottom), stars at night, not
  tone mapped so the palette colours show as chosen.
- [x] **5. Verify.** `npm test`, `npm run build`, real-terrain poke-through check, headless screenshots of both worlds,
  day and night, 25° and 85°, landscape and portrait, walking; reduced motion; README.
