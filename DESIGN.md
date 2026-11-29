# Interface design

The world has two visual identities. The town retains its existing day and night colors while sharing the boxy control and panel geometry. Jurassic uses a consistent field interface in both lighting conditions, so controls stay readable as the scene changes. The world remains the primary visual; HUD elements should be compact and appear when relevant.

## Jurassic

- Use the Jurassic tokens in `src/styles.css`, scoped by `data-world="jurassic"`. Deep forest surfaces, pale field-paper text, muted green borders, and a warm light accent support the eerie setting. The same surface and text colors apply by day and night.
- Across both worlds, controls and panels have square or nearly square corners, straightforward borders, and restrained shadows. Keep the map and joystick circular where their geometry communicates their purpose.
- Use Instrument Sans, already loaded by the project, for interface text. Make labels direct and use contrast, spacing and weight for hierarchy.
- Interactive controls need visible focus, a minimum 44px touch target, and clear selected, disabled and expanded states. Keep controls clear of safe areas and movement gestures.
- Use short transitions only when they clarify state. Respect reduced-motion settings. Do not add animation to the 3D scene for interface decoration.
- The pause screen holds Sound, About and Credits. Bag opens in its own modal. The world remains visible behind it; keep a clear route back to exploration.

## Scope

These decisions apply to HTML interface surfaces in Jurassic, including prompts, dialogs, the pause screen and map tokens. They do not prescribe the colors of models or lighting in the 3D world.
