// Framing, orbit and blend maths for the overhead view. No imports, so `npm test` can load it directly.

export const FIT_RADIUS = 31; // island radius 28 plus its rim and a margin
export const POV_FOV = 70;
export const OVERVIEW_FOV = 30; // narrow, for a near-isometric look
export const ELEVATION = (25 * Math.PI) / 180; // how far the overhead camera looks down on arrival
export const YAW = Math.PI / 4; // and where it arrives from: south-east, looking north-west
export const TILT = { min: (25 * Math.PI) / 180, max: (85 * Math.PI) / 180 }; // straight down would leave "up" undefined
export const ZOOM = { min: 0.55, max: 1.15 }; // multiples of the fitted distance
export const BLEND_SECONDS = 0.9;

/** Camera distance at which a sphere of `radius` fits the narrower side of the screen. */
export function fitDistance(radius: number, fovDeg: number, aspect: number) {
  const vertical = (fovDeg * Math.PI) / 360;
  return radius / Math.sin(Math.min(vertical, Math.atan(Math.tan(vertical) * aspect)));
}

/** Where the camera sits round the island. Yaw 0 is south of the centre, so north is up. */
export function orbitPosition(yaw: number, elevation: number, distance: number): [number, number, number] {
  const ground = Math.cos(elevation) * distance;
  return [Math.sin(yaw) * ground, Math.sin(elevation) * distance, Math.cos(yaw) * ground];
}

/** The next blend value: 0 is first person, 1 is overhead. `instant` is for reduced motion. */
export function stepBlend(blend: number, target: 0 | 1, dt: number, instant: boolean) {
  if (instant) return target;
  const step = dt / BLEND_SECONDS;
  return target > blend ? Math.min(target, blend + step) : Math.max(target, blend - step);
}

export const smoothstep = (t: number) => t * t * (3 - 2 * t);

export const clampZoom = (zoom: number) => Math.min(ZOOM.max, Math.max(ZOOM.min, zoom));

export const clampElevation = (angle: number) => Math.min(TILT.max, Math.max(TILT.min, angle));

/** A value eased from its walking setting to its overhead one as the camera rises. */
export const eased = (from: number, to: number, blend: number) => from + (to - from) * smoothstep(blend);

/** Multiplier for the night fill light, so a dark world can still be read from above. */
export const nightLift = (lift: number, night: number, blend: number) => 1 + lift * night * smoothstep(blend);
