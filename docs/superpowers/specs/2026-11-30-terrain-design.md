# Rolling ground, and opening in the overview: design

Status: **approved 2026-11-30**.

## Request

- Load in the overview instead of the walking view.
- Add elevation changes to the ground, so the terrain feels more realistic.

## Behaviour

- A fresh load opens in the overview, with no fly-in. Walk (V or the button) drops you into first person.
- Arriving through the campfire from the other world stays seated in first person (builder's call: the cross-fade
  holds that view).
- Bold rolling hills, at most 4 m, higher toward the island's edge, in both worlds. Eye height is 1.2 m.
  (First approved at 1.5 m; raised the same day when asked for more exaggerated terrain.)
- The hedges along the town's entrance lane are gone (asked as "move the initial hedges", read as remove).
- Level ground, easing into the hills, under: the town's plaza, paths, houses, windmill, fountain, stalls, carts, fences,
  tent and campfire; the park's pond, campfire, nests and radio.
- The park keeps no level plaza or lane, so its open ground is hillier.
- Everything follows the ground: visitor, animal (tilting with the slope), status ring, trees, plants, props, lamps,
  fireflies, birds' perches, flashlight.
- Walking and jumping follow the ground at the same speed. No slope physics.

## Not included

New assets, water other than today's, slopes that slow or block you, hills on the minimap.

## Approaches

| | What | Trade-off |
|---|---|---|
| **A. One height function** (picked) | `heightAt(x, z)`, read by the ground mesh and by everything on it. | No assets, everything agrees. Hills are smooth and regular. |
| B. Sculpted terrain model | A mesh made in Blender, heights found by raycasting. | More character, but a new asset and costlier lookups. |
| C. Visual-only displacement | Bend the ground in a shader. | Cheap, but nothing else knows the height. |
