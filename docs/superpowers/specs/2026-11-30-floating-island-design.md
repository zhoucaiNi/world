# Floating island backdrop for the overview

Status: **approved 2026-11-30.**

## Intent

In the overview, each world sits on one flat colour and the ground ends in a paper-thin edge, so the island looks pasted
on. Make it read as a small floating world seen from above.

## Goals

- A low-poly rock underside hanging from the island's edge, turning and tilting with the camera.
- A backdrop with depth: a sky gradient, soft clouds below the island, stars at night.
- Both worlds, day and night. Town: blue fading to peach, soft white clouds. Jurassic: darker mossy rock and low, murky
  mist round it, to stay eerie.

## Non-goals and anti-goals

- No change to the walking view.
- No change to the default angle, zoom, framing, or the Jurassic trees.
- Nothing may cover the island's surface, the animal or its tag, at any tilt.
- No downloaded textures or models.

## Approaches

Visual direction, chosen from mockups on captures of both worlds:

| Option | Trade-off |
|---|---|
| **A. Floating island** (chosen) | Most depth; the rock mostly hides when tilted toward top-down. |
| B. Island in the sea | Grounded, but visible from the ground too. |
| C. Sky and clouds only | Quickest, but the thin edge stays. |

How the rock is made:

| Approach | Trade-off |
|---|---|
| **Built in code from the ground's rim** (my pick) | Meets the hills exactly; no asset to load. |
| A Blender model | Richer shape, but must be redone whenever the terrain changes, or the seam shows. |
| A painted flat image | Cheap, but does not turn with the camera. |

## Design

- **Underside:** its top ring is the ground disc's own rim (same radius, segments and heights, from `terrain.ts`). Below
  it, a short soil band, then rings that shrink and drop to a ragged point about 33 m down, which stays inside the
  current framing. (The approved design said 12 m: at 25° that hides behind the island's front edge, found in the build.) Flat shaded with varied tones per face, readable at night. It casts and receives no shadows.
- **Sky:** the camera only looks below the horizon, where `Sky.tsx` draws one colour. Add an overview layer to that
  shader: a top-to-bottom gradient fixed to the screen (so it looks the same at every tilt), from the existing
  `skyTop` and `sky` colours, plus stars at night.
- **Clouds:** a few soft billboards in 3D, all well below ground level, drifting slowly. The Jurassic ones are lower,
  closer to the rock and murkier.
- **Per world:** rock, soil and cloud colours are day and night pairs in the palette, like every other colour; cloud
  placement goes in `worldConfig.overview`.
- **Transition:** sky and clouds fade in with the existing 0.9 s flight. Rock and clouds are hidden once the camera is
  fully on foot, so walking looks as it does now.
- **Reduced motion:** clouds hold still.

## Checks

- `npm test` (new tests: the underside's top ring matches the ground rim; everything else is below it) and
  `npm run build`.
- Screenshots: both worlds, day and night, at 25° and 85°, on a landscape and a portrait screen; walking view unchanged.
- Judge on screen whether the island plus rock sits too low in the frame; report it rather than silently reframing.

## Left to the builder

Facet count, jitter, exact colours, cloud count and drift speed, matched to the approved mockup.
