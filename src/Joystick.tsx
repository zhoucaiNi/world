import { useEffect, useRef } from "react";
import { DEBUG } from "./debug";
import { inStickZone, stickInput } from "./joystickMath";

/** Analogue walk input in [-1, 1]²: x right, y forward. Player reads it every frame. */
export const stick = { x: 0, y: 0 };

export const isTouchScreen = () => {
  const params = new URLSearchParams(window.location.search);
  return (params.has("debug") && params.has("touch")) || window.matchMedia("(pointer: coarse)").matches;
};

const TOUCH = isTouchScreen();

/** True when a press on the world belongs to the joystick, so it must not also look around.
 *  The mouse only counts with `&debug`, for trying touch controls on a desktop. */
export const startsStick = (e: PointerEvent) =>
  TOUCH && (e.pointerType !== "mouse" || DEBUG) && inStickZone(e.clientX, window.innerWidth);

/** A floating thumbstick: it forms where a finger lands on the left half of the world, lasts while that finger is down,
 *  and goes away on release. Only presses on the canvas count, so buttons and prompts keep their taps. */
export default function Joystick({ onStart }: { onStart: () => void }) {
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const started = useRef(onStart);
  started.current = onStart;

  useEffect(() => {
    const el = base.current!;
    const dot = knob.current!;
    let held: { id: number; x: number; y: number } | null = null;
    const release = () => {
      held = null;
      stick.x = 0;
      stick.y = 0;
      el.hidden = true;
    };
    const down = (e: PointerEvent) => {
      if (held || !(e.target instanceof HTMLCanvasElement) || !startsStick(e)) return;
      held = { id: e.pointerId, x: e.clientX, y: e.clientY };
      el.style.left = `${e.clientX}px`;
      el.style.top = `${e.clientY}px`;
      dot.style.transform = "";
      el.hidden = false;
      started.current();
    };
    const move = (e: PointerEvent) => {
      if (!held || e.pointerId !== held.id) return;
      const { x, y, knobX, knobY } = stickInput(e.clientX - held.x, e.clientY - held.y);
      stick.x = x;
      stick.y = y;
      dot.style.transform = `translate(${knobX}px, ${knobY}px)`;
    };
    const up = (e: PointerEvent) => { if (held && e.pointerId === held.id) release(); };
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("blur", release); // the pause menu and tab switches let go
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("blur", release);
      release();
    };
  }, []);

  return (
    <div ref={base} className="joystick" hidden aria-hidden="true">
      <div ref={knob} className="joystick-knob" />
    </div>
  );
}
