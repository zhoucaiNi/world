# Overview ("god's view"): design

Status: **approved 2026-11-30**, with the mockup findings below. Mockups: https://claude.ai/artifact/NenhQjd5sxtZcBJriy4HUP

## Request (your words, tidied)

- A new view of both worlds from a god's perspective instead of first person, like the overview shown by WorldClaw:
  a high, abstract view where you can see the things that move.
- Rendering it with less detail is fine, and wanted.
- The avatar keeps moving, and we show a status of what it is doing.
- The player needs no avatar; showing nothing is fine.
- A control moves the view back and forth.

## How I read it (correct anything wrong)

| Point | Reading |
|---|---|
| "Both worlds" | The town and the Jurassic park each get an overview. One world is shown at a time, as today. |
| "The avatar" | The roaming animal: shiba in town, stegosaurus in the park. |
| The player | Not drawn, not marked. They stay where they were. |
| "Back and forth" | A button (and the V key) flies the camera between walking and overview. In overview you can also rotate and zoom. |
| Status | Shown only in overview, as a tag above the animal. |

## Behaviour

```
 [clock]                              [Overview/Walk  V] [menu]

                 .-~~~~~~~~~~~~~~~~~-.
              .~    trees   houses     ~.
             (        [ Shiba · Wandering ]
             (              (o)          )     (o) = ring under the animal
              ~.        fountain       .~
                 '-._______________.-'

        Drag or A/D to rotate · scroll or W/S to zoom
```

- Camera: tilted 25° down (50° until later on 2026-11-30), narrow lens (30°) for a near-isometric look, framing the whole island on any screen shape.
  You enter from the south-east, looking north-west (north was up until then). Rotate, tilt (25° to 85°, added later on 2026-11-30; drag up or down, or R/F) and zoom
  (0.55x to 1.15x of the fitted distance); no panning.
- Transition: 0.9 s flight; instant when the system asks for reduced motion.
- Returning puts you back exactly where you were, still seated if you were sitting.
- While not walking: no movement, sitting, petting, radio, flashlight, bag or campfire world switching (the menu
  can switch worlds from either view, added later on 2026-11-30).
- Hidden in overview: minimap, affection meter, field notes, bag button, joystick, interaction prompts.
- Less detail: no fog, mist, light shafts or halftone dots (day shading stays); the town hides grass and flowers; park
  plants draw their simplest versions.
- Park only, from above only, eased with the flight: conifers shrink to 45% size, and the
  night fill light is brightened. The town's lighting, and every first-person view, stay as they are.
- Every new control, tag, hint and ring uses the current world's colours, day and night. The ring takes `--title`.
- Moving things stay: the animal, town birds, windmill, fountain or pond, campfire, fireflies.
- Status words: Resting, Wandering, Heading to the water, Drinking, and Enjoying a pet (shiba) or Greeting you
  (stegosaurus). Screen readers hear changes.

## Not included

- Both worlds in one scene (the layout is chosen once when the page loads).
- Panning, following the animal, or switching worlds from overview.
- A player marker, destination or path lines, status history.
- New 3D assets (the generator trial is separate).

## Constraints

- No new dependencies, backend or API keys. React 18, @react-three/fiber 8, three 0.170.
- `AGENTS.md` UI rules: 44 px touch targets, keyboard and touch paths, anchored in-world labels, reduced motion,
  a screenshot in the pull request.

## Approaches

| | What | Trade-off |
|---|---|---|
| **A. Second camera on the same scene** (recommended) | Lift the camera, switch off detail. | Real 3D, nothing to keep in sync. Several first-person systems must be taught to pause. |
| B. Big animated map | Enlarge the minimap and animate dots. | Cheapest, but flat; not the WorldClaw look. |
| C. Separate simplified scene | New low-detail models for overview only. | Most control, but every town change must be made twice. |
