# Loading screen: the island builds itself

Status: **approved 2026-11-30.**

## Intent

The loading screen is a flat round map on a plain page, which no longer fits a world that opens as a floating island.
Show the island being put together, in the same place and from the same angle as the view you are about to get, so
loading flows into arriving.

## Goals

- Over the overview's sky and clouds, the island assembles as loading progresses: rock, then ground, then roads and
  water, then trees and buildings popping up, then a dissolve into the real world.
- The drawing lines up with the real overview on any screen shape.
- Both worlds, day and night. The Jurassic one builds its own island: pond, worn earth, conifers, no buildings.
- It reads the world's own layout, so moving a house or a road changes the loading screen too.
- The small card shown before the app starts uses the same sky and words, replacing "The town is waking up…", which
  Jurassic shows too.

## Non-goals and anti-goals

- Arriving through the campfire keeps its current still-image transition.
- It must not make loading slower, or wait on any model, texture or picture to start drawing.
- No saved screenshots of the world, which would go out of date.
- The in-game minimap does not change.

## Approaches

| How the island is drawn | Trade-off |
|---|---|
| **A 2D drawing from the layout data, using the overview camera's maths** (my pick) | Starts at once and follows the layout. Shapes are simpler than the real ones, so they sharpen during the dissolve, and a new kind of landmark needs a drawing of its own. |
| Simple 3D shapes in a second scene | Closer in look; a second 3D renderer competes with the one that is loading. |
| Pictures of the finished world | Exact; go out of date with every change. |

## Design

- **Order, by progress:** rock grows downward (0 to 28%), ground spreads from the middle (12 to 45%), roads, shore and
  water (40 to 62%), then trees, houses, windmill and campfire pop up one after another (52 to 93%). At 100% the real
  world dissolves in over the existing 0.9 s fade; the lake's waterfall arrives with it.
- **Pace:** progress never goes backward and keeps creeping between large steps, as today. The screen stays at least
  1.8 s (today 1.2 s), so a quick load still shows the island being built.
- **Words:** "Loading the town" or "Loading the Jurassic", the percentage and a thin bar, in the world's fonts and
  panel colours, with the controls tip kept underneath.
- **Look:** flat-shaded shapes in the palette's day and night colours, over the same sky gradient, stars and clouds.
- **Small screens:** the words and tip stay clear of the island and the safe areas. (In the build they sit at the top:
  the island and its rock reach almost to the bottom of the window.)
- **Reduced motion:** pieces appear in place without popping or drifting.
- **Cleanup:** the old map reveal (`LoadingMap.tsx`) is removed.
- **One screen from the start** (added after the first look): the card in `index.html` uses the loading card's markup and
  stylesheet, and stays until the drawing has painted its first frame.

## Checks

- `npm test` (new tests: the drawing's projection matches the overview camera; every house, road and tree in the layout
  appears by 100%) and `npm run build`.
- Screenshots on a slowed connection at several points: both worlds, day and night, desktop, portrait and landscape
  phone sizes; the last frame laid over the real view to check alignment.

## Left to the builder

Shape detail, easing and the exact order within each stage, matched to the approved mockup.
