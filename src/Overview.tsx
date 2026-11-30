import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Matrix4, Quaternion, Vector3, type PerspectiveCamera } from "three";
import {
  ELEVATION, FIT_RADIUS, OVERVIEW_FOV, POV_FOV, YAW, clampElevation, clampZoom, fitDistance, orbitPosition, smoothstep, stepBlend,
} from "./overviewMath";
import { setViewBlend, setViewMode, viewState } from "./viewMode";

const POV_NEAR = 0.1;
const OVERVIEW_NEAR = 2; // from far above, a close near plane makes the flat ground layers flicker
const DRAG_TURN = 0.006; // rad per dragged pixel
const KEY_TURN = 1.2; // rad/s
const DRAG_TILT = 0.004; // rad per dragged pixel
const KEY_TILT = 0.8; // rad/s
const KEY_ZOOM = 0.8; // exponent per second
const WHEEL_ZOOM = 0.001; // exponent per wheel unit
const KEYS: Record<string, string> = {
  a: "left", arrowleft: "left", d: "right", arrowright: "right",
  w: "in", arrowup: "in", s: "out", arrowdown: "out",
  r: "higher", f: "lower",
};
const ORIGIN = new Vector3();
const UP = new Vector3(0, 1, 0);

/** The overhead camera. Mounted after Player: each frame it blends the first-person pose Player wrote toward a
 *  tilted view of the whole island. Drag or A/D rotates, drag or R/F tilts, wheel, pinch or W/S zooms, Esc goes back to walking. */
export default function Overview() {
  const canvas = useThree((s) => s.gl.domElement);
  const yaw = useRef(YAW);
  const zoom = useRef(1);
  const elevation = useRef(ELEVATION);
  const held = useRef(new Set<string>());
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)"), []);
  const tmp = useMemo(() => ({ at: new Vector3(), look: new Matrix4(), turn: new Quaternion() }), []);

  useEffect(() => {
    const on = () => viewState.mode === "overview";
    const spread = () => {
      const [a, b] = [...pointers.current.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const down = (e: PointerEvent) => {
      if (on()) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    const move = (e: PointerEvent) => {
      const last = pointers.current.get(e.pointerId);
      if (!last || !on()) return;
      if (e.buttons === 0) { pointers.current.delete(e.pointerId); return; }
      const pinching = pointers.current.size === 2;
      const before = pinching ? spread() : 0;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!pinching) {
        yaw.current -= (e.clientX - last.x) * DRAG_TURN;
        elevation.current = clampElevation(elevation.current + (e.clientY - last.y) * DRAG_TILT); // drag down to look from higher
        return;
      }
      const after = spread();
      if (before > 0 && after > 0) zoom.current = clampZoom((zoom.current * before) / after);
    };
    const up = (e: PointerEvent) => { pointers.current.delete(e.pointerId); };
    const wheel = (e: WheelEvent) => {
      if (!on()) return;
      e.preventDefault();
      zoom.current = clampZoom(zoom.current * Math.exp(e.deltaY * WHEEL_ZOOM));
    };
    const keyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (!on() || e.ctrlKey || e.metaKey || e.altKey || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (e.key === "Escape") { setViewMode("pov"); return; }
      const k = KEYS[e.key.toLowerCase()];
      if (!k) return;
      held.current.add(k);
      if (e.key.startsWith("Arrow")) e.preventDefault();
    };
    const keyUp = (e: KeyboardEvent) => {
      const k = KEYS[e.key.toLowerCase()];
      if (k) held.current.delete(k);
    };
    const release = () => { held.current.clear(); pointers.current.clear(); };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", release);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("wheel", wheel);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", release);
    };
  }, [canvas]);

  useFrame(({ camera, size }, delta) => {
    const cam = camera as PerspectiveCamera;
    const dt = Math.min(delta, 0.05);
    const blend = stepBlend(viewState.blend, viewState.mode === "overview" ? 1 : 0, dt, reduced.matches);
    setViewBlend(blend);
    if (viewState.mode === "pov") { held.current.clear(); pointers.current.clear(); }
    if (blend === 0) {
      if (cam.fov !== POV_FOV) {
        cam.fov = POV_FOV;
        cam.near = POV_NEAR;
        cam.updateProjectionMatrix();
      }
      yaw.current = YAW;
      zoom.current = 1;
      elevation.current = ELEVATION;
      return;
    }
    const h = held.current;
    yaw.current += ((h.has("right") ? 1 : 0) - (h.has("left") ? 1 : 0)) * KEY_TURN * dt;
    zoom.current = clampZoom(zoom.current * Math.exp(((h.has("out") ? 1 : 0) - (h.has("in") ? 1 : 0)) * KEY_ZOOM * dt));
    elevation.current = clampElevation(elevation.current + ((h.has("higher") ? 1 : 0) - (h.has("lower") ? 1 : 0)) * KEY_TILT * dt);

    const e = smoothstep(blend);
    const distance = fitDistance(FIT_RADIUS, OVERVIEW_FOV, size.width / size.height) * zoom.current;
    tmp.at.set(...orbitPosition(yaw.current, elevation.current, distance));
    tmp.turn.setFromRotationMatrix(tmp.look.lookAt(tmp.at, ORIGIN, UP));
    cam.position.lerp(tmp.at, e);
    cam.quaternion.slerp(tmp.turn, e);
    cam.fov = POV_FOV + (OVERVIEW_FOV - POV_FOV) * e;
    cam.near = POV_NEAR + (OVERVIEW_NEAR - POV_NEAR) * e;
    cam.updateProjectionMatrix();
  });

  return null;
}
