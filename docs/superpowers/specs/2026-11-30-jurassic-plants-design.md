# Jurassic plants that match the other models: design

Status: **approved 2026-11-30** (option C).

## Request

The park's twig-like generated plants feel out of place beside the blocky models. Replace them with prehistoric-looking
assets, keeping triangle counts low and licences free.

## Behaviour

| Was | Now |
|---|---|
| Generated fern clumps | Quaternius fern, 288 triangles (CC0) |
| Generated cycads and tree ferns | The same fern as a double crown on a six-sided trunk |
| Generated horsetails and pond reeds | Kenney Nature Kit bamboo (CC0) |

The new ferns are larger, so there are fewer: 380 + 110 ground ferns instead of 950 + 280, which keeps the park
drawing fewer triangles than before (243k from overhead and 373k on foot at the test viewpoints, from 249k and 428k).
The remaining plants stand where they did. Beyond 26 m, and from overhead, every third ground fern is drawn and the trunked plants
keep one crown. Leaves still sway, and take the day and night colours.

## Approaches

| | What | Trade-off |
|---|---|---|
| A | Kenney bushes and palms | Fewest triangles (about 100 a fern), but palms read as tropical. |
| **C** (picked) | Quaternius fern, built cycads | Prehistoric, matches the conifers; 288 triangles a fern. |
| D | Blocky CC-BY frond, arranged in a circle | Blockiest, but about 5,900 triangles a fern and needs credit. |
