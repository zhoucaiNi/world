# world

A small walkable 3D village with dirt roads, a lake and a waterfall off the edge of its floating island.
Vite + React + TypeScript + three.js (@react-three/fiber, drei). No API keys, no backend.

    npm install
    npm run dev      # http://localhost:5173
    npm run build    # typecheck + production build to dist/
    npm test         # camera, view and status logic

Each visit opens above the world, a floating island with a live status over the roaming animal. Press V (or the Walk button) to go on foot,
and again to come back up.

There are two worlds on the same island shape: the town (default) and a Jurassic park, `?world=jurassic`. Sit at the campfire and press the
button (or F) to switch between them, or switch from the menu anywhere. Add `&debug` for developer controls: in the
Jurassic world a "Go drink · G" button sends the stegosaurus to the pond.

## Edit
- `src/townLayout.ts`: where the town's houses, roads, lake, dock, benches, lanterns and hand-placed props go.
- `src/town.ts`: puts each world's layout together (props, campfire, trees; the park's own paths and pond) and the
  collisions derived from it. The scene, the dog and the minimap all read it.
- `src/buildings.ts`: how houses and the windmill are assembled from kit pieces.
- `src/World.tsx`: ground, materials, lighting; renders what `town.ts` describes.
- `src/terrain.ts`, `src/terrainMath.ts`: the hills, the level ground under built things, and what puts things on the ground.
- `src/Minimap.tsx`: the round map in the corner.
- `src/TownGround.tsx`, `src/Lake.tsx`, `src/Water.tsx`: the town's roads, shore and stones; its lake, dock, boat and
  waterfall; the water surface it shares with the park's pond.
- `CREDITS.md`: asset credits (not shown in the app).
- `src/Player.tsx`: shiba, click-to-walk + WASD/arrows, collisions, follow camera.
- `src/worldConfig.ts`: what differs between the two worlds (fog and light, palette, sounds, birds, plants, text).
- `src/Shiba.tsx` (town) and `src/Dino.tsx` (Jurassic): the roaming animal. They share no code.
- `src/Prehistoric.tsx`, `src/Wild.tsx`, `src/lod.ts`, `src/jurassicStyle.ts`: the Jurassic plants (with distance levels of detail),
  the earth and pond, and the flat look applied to its models.
- `src/App.tsx`: loading veil, HUD, sound mixer.
- `src/LoadingIsland.tsx`, `src/loadingDraw.ts`, `src/loadingMath.ts`: the loading screen, which draws the island going up
  from the same layout data and camera angle as the overview. `index.html` shows the same card before the app arrives,
  repeating the sky colours and words (`tests/boot.test.ts` keeps them in step).
- `src/Overview.tsx`, `src/overviewMath.ts`, `src/viewMode.ts`: the overhead camera, its maths, and which view is on.
- `src/Backdrop.tsx`, `src/undersideMath.ts`, `src/cloudMath.ts`: the rock under the island and the clouds round it, seen
  only from above. The sky behind them is in `src/Sky.tsx`; their colours are `rock`, `soil` and `cloud` in the palette.
- `src/AnimalTag.tsx`, `src/activity.ts`: the ring and status tag over the animal in the overhead view.

## Next
- Swap primitive meshes for Blender `.glb` (Draco/Meshopt) and KTX2 textures; then drive the veil from drei `useProgress`.
- Chunk-split three (bundle is ~1 MB / 311 kB gzip).
- Deploy as a static site on its own subdomain.
