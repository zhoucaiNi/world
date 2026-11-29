# Project guidance

## Design and UI

- Preserve the established visual language and behavior when refining an existing interface. Let the world and its atmosphere lead; controls should support exploration without obscuring it. The Jurassic setting should feel eerie.
- Design for the actual task and input: keep controls understandable, provide clear feedback and focus states, and make important actions available to keyboard and touch users. Do not rely on hover alone.
- Use the existing typography, colors, spacing, and components as the starting point. Make changes intentionally and keep the interface restrained; avoid adding decorative effects or repeated cards without a purpose.
- Maintain readable contrast, visible keyboard focus, and comfortable touch targets. Account for safe areas, small screens, landscape orientation, and overlays when placing controls.
- Keep interface copy concise and accurate. Name actions clearly and do not invent product claims or capabilities.
- Verify changes at the sizes and input modes they affect, including open and closed states and nearby controls. Test actual gestures when possible; a resized desktop browser or screenshot alone does not verify touch behavior. Report any untested cases.
- Include a representative screenshot in the pull request for every frontend change.
- Respect reduced-motion preferences and avoid motion that interferes with interaction. Keep interactions responsive and avoid unnecessary work in the 3D scene.
