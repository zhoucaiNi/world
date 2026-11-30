// The floating joystick's maths. No imports, so `npm test` can load it directly.

export const STICK_BASE = 110; // px, matching .joystick in styles.css
export const STICK_KNOB = 46;
export const STICK_TRAVEL = (STICK_BASE - STICK_KNOB) / 2; // how far the knob moves from the centre
const DEAD = 0.12;
const TURN_DEAD = 0.2; // sideways slack, so a roughly forward push walks straight

/** The stick's sideways input as a turn rate in [-1, 1] (right positive). */
export const stickTurn = (x: number) =>
  Math.abs(x) <= TURN_DEAD ? 0 : (Math.sign(x) * (Math.abs(x) - TURN_DEAD)) / (1 - TURN_DEAD);

/** From the finger's offset to where it landed: input in [-1, 1] (x right, y forward) and where to draw the knob. */
export function stickInput(dx: number, dy: number) {
  const length = Math.hypot(dx, dy);
  const clamp = length > STICK_TRAVEL ? STICK_TRAVEL / length : 1;
  const knobX = dx * clamp;
  const knobY = dy * clamp;
  const m = Math.hypot(knobX, knobY) / STICK_TRAVEL;
  if (m < DEAD) return { x: 0, y: 0, knobX, knobY };
  // Rescale so the output ramps from 0 at the dead zone edge rather than jumping to DEAD.
  const k = (m - DEAD) / (1 - DEAD) / m;
  return { x: (knobX / STICK_TRAVEL) * k, y: (-knobY / STICK_TRAVEL) * k, knobX, knobY };
}
