import { useEffect, useRef } from "react";
import { islandPainter } from "./loadingDraw";
import { advance } from "./loadingMath";
import { currentHour, nightAt } from "./theme";
import { WORLD } from "./worldConfig";

/** The loading screen: the world's island going up as it loads. `progress` is 0 to 1; `loaded` says everything is in;
 *  `onBuilt` fires once the drawing is complete. */
export default function LoadingIsland({ progress, loaded, tip, onBuilt }: { progress: number; loaded: boolean; tip: string; onBuilt: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const percent = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLElement>(null);
  const target = useRef({ progress, loaded, onBuilt });
  target.current = { progress, loaded, onBuilt };

  useEffect(() => {
    const canvas = canvasRef.current!;
    let paint: ReturnType<typeof islandPainter> | undefined;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let shown = 0;
    let last = performance.now();
    const start = last;
    let raf = 0;
    // The card from index.html looks just like this screen and covers it until there is something painted here.
    const uncover = () => document.querySelector("#boot:not(.world-cover)")?.remove();

    const frame = (now: number) => {
      const dt = Math.max(0, now - last) / 1000;
      last = now;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(canvas.clientWidth * dpr);
      const height = Math.round(canvas.clientHeight * dpr);
      if (width && height) {
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        shown = advance(shown, target.current.progress, target.current.loaded, dt);
        try {
          paint ??= islandPainter(canvas);
          paint(width, height, shown, nightAt(currentHour()), (now - start) / 1000, still);
        } catch (error) { // the drawing is only decoration: a fault in it must never keep anyone out of the world
          console.error(error);
          uncover();
          target.current.onBuilt();
          return;
        }
        const whole = Math.floor(shown * 100);
        percent.current!.textContent = `${whole}%`;
        bar.current!.setAttribute("aria-valuenow", String(whole));
        fill.current!.style.width = `${shown * 100}%`;
        uncover();
        if (shown >= 1) { // the last frame stays up while the screen dissolves
          target.current.onBuilt();
          return;
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="veil-island" aria-hidden="true" />
      <div className="veil-card">
        <p className="veil-title">{WORLD.text.loading} <span ref={percent}>0%</span></p>
        <div ref={bar} className="veil-bar" role="progressbar" aria-label={WORLD.text.loading} aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}><i ref={fill} /></div>
        <p className="veil-tip">{tip}</p>
      </div>
    </>
  );
}
