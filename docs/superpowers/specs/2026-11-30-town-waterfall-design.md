# Town: dirt roads, a lake and a waterfall

Status: **approved and built 2026-11-30.**

## Intent

Make the town feel more like a countryside village (the user's reference picture): winding dirt roads and a water source,
in place of the stone square and fountain. Houses may be moved and added.

## Goals

- Winding dirt roads with stony edges, joining every door, the windmill, the campfire, the lake and the entrance.
- A lake at the south-west edge with a sandy shore, shore stones, a plank dock and a small rowboat. It spills off the
  island as a waterfall.
- Six houses: the four moved, plus two new one-floor cottages.
- Works in the overview and on foot, by day and night.

## Non-goals and anti-goals

- The Jurassic world must not change at all, though the two worlds share layout code today.
- Not included: crop fields, orchard, cows, wooden house style, brighter colours, a square island.
- No rowing, swimming, or the shiba walking the dock or drinking. (Walking the dock was added after the first look.)
- No new downloaded models.

## Approaches

| Water source | Trade-off |
|---|---|
| A. Pond where the fountain was | Least moving around; furthest from the picture. |
| B. Lake at the edge | Close to the picture. |
| **C. Lake with a waterfall** (chosen) | B, and uses the floating island. The falls are extra work. |

| Roads | Trade-off |
|---|---|
| **Winding lines painted on the ground** (my pick, as drawn) | Match the picture. Grass, trees and both maps must follow lines instead of rectangles. |
| Today's straight paths turned to dirt | Little work; still reads as a paved square. |

## Layout

`x` east, `z` south, metres. Checked for clearance in the mockup; the build may nudge things by a metre or two.

| Thing | Where (door side) |
|---|---|
| Houses, two floors | (-8.5, -16) S, (3, -18.5) S, (17, -3) W, (-18, -5) E |
| New cottages, one floor, two cells wide | (14.5, -15.5) S, (-20.5, 5.5) S |
| Lake | centre (-14.5, 20), radius about 8.4, irregular, reaching the rim |
| Dock | from (-5.6, 14.3) toward (-10.2, 17) |
| Benches, facing the water | (-8.5, 9.8), (-13, 9.6) |
| Windmill, campfire, tent, market stalls, entrance | unchanged |

Lanterns line the roads (at most 8, the light budget). The cart pen goes beside the east house; the west pen is removed.
Carts, goods, rocks and trees move out of the way, leaving the view of the lake and campfire open from the default angle.

## Design

- **Own layout:** the town gets its own roads, houses, props and trees. The Jurassic world keeps today's data unchanged.
- **Ground:** roads roll with the hills. Ground stays level under houses, built props and the lake, and at the
  crossroads (added in the build: a hump there hid the houses from the entrance).
- **Lake:** built on the park pond's water surface, in the town's colours. The shallow edge can be waded; the deep part
  and the falls block walking.
- **Waterfall:** an animated sheet falling from the rim past the rock, fading out below. Still under reduced motion.
- **Fountain's old jobs:** benches and their seats move to the shore; the splash sound moves to the falls and its slider
  is renamed "Waterfall"; the fireflies that hovered at the fountain hover at the lake.
- **Maps:** the minimap and the current loading map draw the roads and lake.
- **Copy:** README and About match the new town.

## Checks

- `npm test` (new tests: houses on the island and apart; roads clear of buildings and deep water) and `npm run build`.
- The Jurassic layout data is identical before and after. (Checked: spawn, props, trees, colliders, seats, ground
  heights.)
- Screenshots: overview and on foot, day and night; walk to each seat; walk into the lake and along the rim.

## After this

The approved loading screen (A, the island builds itself) is designed and built next, from the new layout.

## Left to the builder

Road widths and wobble, colours, dock and boat shapes, tree and rock placement.
