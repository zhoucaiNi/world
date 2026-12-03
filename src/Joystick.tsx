import { useEffect, useRef } from "react";
import { DEBUG } from "./debug";
import { stickInput } from "./joystickMath";

/** Analogue input in [-1, 1]²: x moves right, y moves forward. Player reads it every frame. */
export const stick = { x: 0, y: 0 };

export const isTouchScreen = () => {
  const params = new URLSearchParams(window.location.search);
  return (params.has("debug") && params.has("touch")) || window.matchMedia("(pointer: coarse)").matches;
};

const TOUCH = isTouchScreen();

let holding = false; // a finger is on the joystick

/** True when a press on the world will become the joystick, so it must not also look around: the first finger,
 *  anywhere. Later fingers look. The mouse only counts with `&debug`, for trying touch controls on a desktop.
 *  Ask from a canvas listener, which runs before the joystick's own window listener takes the press. */
export const startsStick = (e: PointerEvent) => TOUCH && !holding && (e.pointerType !== "mouse" || DEBUG);

/** A floating thumbstick: it forms where the first finger lands on the world, lasts while that finger is down, and
 *  goes away on release. Only presses on the canvas count, so buttons and prompts keep their taps. */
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
      holding = false;
      stick.x = 0;
      stick.y = 0;
      el.hidden = true;
    };
    const down = (e: PointerEvent) => {
      if (held || !(e.target instanceof HTMLCanvasElement) || !startsStick(e)) return;
      held = { id: e.pointerId, x: e.clientX, y: e.clientY };
      holding = true;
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
    window.addEventListener("lostpointercapture", up);
    window.addEventListener("blur", release); // the pause menu and tab switches let go
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("lostpointercapture", up);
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
