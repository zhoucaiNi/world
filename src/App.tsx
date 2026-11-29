import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor, useProgress } from "@react-three/drei";
import World from "./World";
import JurassicInventory from "./JurassicInventory";
import Halftone from "./Halftone";
import Minimap from "./Minimap";
import LoadingMap from "./LoadingMap";
import { CHANNELS, getVolumes, isMuted, onMuteChange, setMuted, setVolume, type Channel } from "./Sound";
import { TOWN } from "./town";
import Joystick, { isTouchScreen } from "./Joystick";
import About, { HelpIcon } from "./About";
import { useAim } from "./aim";
import { useAffection } from "./affection";
import { seat, type SeatPrompt } from "./Player";
import { currentHour, nightAt } from "./theme";
import { WORLD } from "./worldConfig";
import { DEBUG, debugActions } from "./debug";
import { arrivalSeat, PORTAL_LABEL, switchWorld, useAtFire } from "./portal";

const TOUCH = isTouchScreen();
document.documentElement.classList.toggle("touch-controls", TOUCH);
const MAX_DPR = Math.min(window.devicePixelRatio || 1, 2);

// Speaker with 0 = X, 1 = one wave, 2 = two waves.
function SoundIcon({ level }: { level: 0 | 1 | 2 }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4z" />
      {level === 0 && <path d="m16 9 5 6m0-6-5 6" />}
      {level >= 1 && <path d="M15.5 8.5a5 5 0 0 1 0 7" />}
      {level === 2 && <path d="M18.5 5.5a9 9 0 0 1 0 13" />}
    </svg>
  );
}

const VOLUME_LABELS: Record<Channel, string> = { master: "Master", music: "Music", fire: "Campfire", fountain: WORLD.text.waterLabel, crickets: "Crickets", birds: WORLD.text.birdsLabel };

const TIP = TOUCH ? "Drag to look around and use the stick to walk." : "Click to look around, WASD or arrows to walk.";

// Same clock and night threshold the world uses (see syncUiTheme).
function Clock() {
  const read = () => {
    const h = currentHour();
    const d = new Date(2000, 0, 1, Math.floor(h), Math.floor((h % 1) * 60));
    return { text: d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }), moon: nightAt(h) > 0.5 };
  };
  const [t, setT] = useState(read);
  useEffect(() => {
    const id = setInterval(() => setT(read()), 15000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="clock" aria-label={t.text} aria-live="off">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {t.moon ? <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /> : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        )}
      </svg>
      <span>{t.text}</span>
    </div>
  );
}

function Veil({ done, progress }: { done: boolean; progress: number }) {
  return (
    <div className={`veil${done ? " done" : ""}`} aria-hidden={done}>
      <LoadingMap progress={progress / 100} done={done} />
      <p>{TIP}</p>
    </div>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [flashlightOwned, setFlashlightOwned] = useState(() => {
    try { return localStorage.getItem("jurassic-flashlight") === "owned"; } catch { return false; }
  });
  const [flashlightOn, setFlashlightOn] = useState(false);
  const [flashlightNearby, setFlashlightNearby] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const pickUpFlashlight = () => {
    if (!flashlightNearby || flashlightOwned) return;
    setFlashlightOwned(true);
    setFlashlightNearby(false);
    try { localStorage.setItem("jurassic-flashlight", "owned"); } catch { /* Still available for this visit. */ }
  };
  useEffect(() => {
    if (WORLD.id !== "jurassic" || !ready) return;
    const key = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || target.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(target.tagName)) return;
      if (e.key.toLowerCase() === "p" && flashlightNearby && !flashlightOwned) pickUpFlashlight();
      if (e.key.toLowerCase() === "l" && flashlightOwned) setFlashlightOn((on) => !on);
      if (e.key.toLowerCase() === "i") {
        if (document.pointerLockElement) document.exitPointerLock();
        setInventoryOpen((open) => !open);
      }
      if (e.key === "Escape") setInventoryOpen(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [ready, flashlightNearby, flashlightOwned]);
  const [sceneReady, setSceneReady] = useState(false);
  const atFire = useAtFire();
  const [seatPrompt, setSeatPrompt] = useState<SeatPrompt>(null);
  const [muted, setMutedState] = useState(isMuted);
  useEffect(() => onMuteChange(setMutedState), []); // the radio can un-mute the world
  const [mixOpen, setMixOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [volumes, setVolumesState] = useState(getVolumes);
  const mixWrap = useRef<HTMLDivElement>(null);
  const [dpr, setDpr] = useState(MAX_DPR);
  const aim = useAim();
  const affection = useAffection();

  // Lift the veil once every model and texture has loaded, not on a timer. Models stream in
  // waves, so wait for loading to stay finished briefly, and keep a short minimum so it never flashes.
  const { active, progress } = useProgress();
  const [minShown, setMinShown] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMinShown(true), arrivalSeat ? 0 : 1200);
    return () => clearTimeout(t);
  }, []);
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    const sync = () => setLocked(document.pointerLockElement !== null);
    document.addEventListener("pointerlockchange", sync);
    return () => document.removeEventListener("pointerlockchange", sync);
  }, []);

  // Seated at the campfire, F presses the world-switch button (the mouse is locked, so the button can't be clicked).
  useEffect(() => {
    if (!atFire) return;
    const key = (e: KeyboardEvent) => { if (e.key.toLowerCase() === "f" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) switchWorld(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [atFire]);

  useEffect(() => {
    if (!mixOpen) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setMixOpen(false); };
    // Outside press closes; presses on the icon button or panel are inside the wrap, so toggle still works.
    const away = (e: PointerEvent) => { if (!mixWrap.current?.contains(e.target as Node)) setMixOpen(false); };
    window.addEventListener("keydown", esc);
    window.addEventListener("pointerdown", away);
    return () => { window.removeEventListener("keydown", esc); window.removeEventListener("pointerdown", away); };
  }, [mixOpen]);

  useEffect(() => {
    if (ready || !sceneReady || !minShown || active || progress < 100) return;
    const t = setTimeout(() => setReady(true), arrivalSeat ? 100 : 300);
    return () => clearTimeout(t);
  }, [ready, sceneReady, minShown, active, progress]);

  useEffect(() => {
    if (!ready || !arrivalSeat) return;
    const cover = document.getElementById("boot");
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => cover?.classList.add("world-cover-done"));
    });
    const timer = setTimeout(() => cover?.remove(), 1000);
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
  }, [ready]);

  return (
    <>
      <div className="canvas-wrap">
        <Canvas shadows dpr={dpr} camera={{ fov: 70, position: [TOWN.spawn[0], 1.2, TOWN.spawn[1]] }}>
          {/* Drop resolution on devices that can't hold the frame rate (phones), restore it when they
              can. Only measured after loading, so the hitches while models stream in don't count. */}
          {ready && (
            <PerformanceMonitor
              onDecline={() => setDpr((d) => Math.max(1, d - 0.5))}
              onIncline={() => setDpr((d) => Math.min(MAX_DPR, d + 0.5))}
            />
          )}
          <Suspense fallback={null}>
            <World onSeat={setSeatPrompt} flashlightOwned={flashlightOwned} flashlightOn={flashlightOn} onFlashlightNearby={setFlashlightNearby} />
            <Halftone />
            <SceneReady onReady={setSceneReady} />
          </Suspense>
        </Canvas>
      </div>
      <div className="vignette" />
      <Minimap />
      {locked && (
        <div className={`crosshair${aim !== "off" ? " aimed" : ""}`}>
          <i className="dot" />
          <svg className="heart" viewBox="-0.6 -0.6 1.2 1.2" aria-hidden>
            <path d="M0 0.5C-0.15 0.35-0.5 0.1-0.5-0.15C-0.5-0.42-0.2-0.5 0-0.28C0.2-0.5 0.5-0.42 0.5-0.15C0.5 0.1 0.15 0.35 0 0.5Z" />
          </svg>
        </div>
      )}
      {(locked || TOUCH) && (
        <div className={`pet-prompt${aim === "aimed" ? " show" : ""}`} aria-hidden>
          {affection.happyToday ? "Happy today ♥" : locked ? "Click to pet" : "Tap to pet"}
        </div>
      )}

      {ready && seatPrompt !== "stand" && <div className={`hint${WORLD.id === "jurassic" && (inventoryOpen || flashlightNearby || seatPrompt) ? " hint-obscured" : ""}`}>{TOUCH ? "Drag to look · use the stick to walk" : "Click to look around · WASD or arrows to walk · Esc frees the mouse"}</div>}
      {ready && TOUCH && <Joystick />}
      {ready && seatPrompt && (
        <button className="toggle seat-prompt" onClick={(e) => { e.currentTarget.blur(); seat.toggle(); }}>
          {seatPrompt === "sit" ? "Sit" : "Stand"}{!TOUCH && " · E"}
        </button>
      )}
      {ready && WORLD.id === "jurassic" && <JurassicInventory
        owned={flashlightOwned} on={flashlightOn} nearby={flashlightNearby} open={inventoryOpen} touch={TOUCH}
        onOpenChange={setInventoryOpen} onToggle={() => setFlashlightOn((on) => !on)} onPickup={pickUpFlashlight}
      />}
      {ready && <Clock />}
      {ready && atFire && (
        <button className="toggle portal-btn" onClick={(e) => { e.currentTarget.blur(); switchWorld(); }}>{PORTAL_LABEL}{!TOUCH && " · F"}</button>
      )}
      {ready && DEBUG && WORLD.id === "jurassic" && (
        <button className="toggle debug-btn" title="Debug: send the animal to the pond to drink (G)" onClick={(e) => { e.currentTarget.blur(); debugActions.drink(); }}>
          Go drink · G
        </button>
      )}
      {ready && (
        <div className="affection" role="status" aria-label={`${WORLD.text.affectionAria} ${affection.value} out of 100${affection.happyToday ? ", petted today" : ""}`} title={WORLD.text.affectionTitle}>
          <svg viewBox="-0.6 -0.6 1.2 1.2" width="14" height="14" aria-hidden><path d="M0 0.5C-0.15 0.35-0.5 0.1-0.5-0.15C-0.5-0.42-0.2-0.5 0-0.28C0.2-0.5 0.5-0.42 0.5-0.15C0.5 0.1 0.15 0.35 0 0.5Z" /></svg>
          <span className="affection-bar"><i style={{ width: `${affection.value}%` }} /></span>
          <b>{affection.value}</b>
          {affection.pets > 0 && <em key={affection.pets} aria-hidden>+5</em>}
        </div>
      )}
      <div className="top-buttons">
        <button className="toggle icon-btn" aria-label="About this world" title="About this world" aria-haspopup="dialog" onClick={() => setAboutOpen(true)}>
          <HelpIcon />
        </button>
        <div className="mix-wrap" ref={mixWrap}>
          <button className="toggle icon-btn" aria-label="Sound settings" title="Sound settings" aria-expanded={mixOpen} aria-controls="mix" onClick={() => setMixOpen((o) => !o)}>
            <SoundIcon level={muted || volumes.master === 0 ? 0 : volumes.master < 0.5 ? 1 : 2} />
          </button>
          {mixOpen && (
            // Keys here must not reach the window-level WASD/arrow/Space/Enter handlers.
            <div id="mix" className={muted ? "mix is-muted" : "mix"} role="group" aria-label="Sound settings" onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") setMixOpen(false); }} onKeyUp={(e) => e.stopPropagation()}>
              <div className="mix-row">
                <span>Sound</span>
                <button type="button" role="switch" aria-checked={!muted} aria-label="Sound" className="switch" onClick={() => { setMuted(!muted); setMutedState(!muted); }} />
              </div>
              {CHANNELS.map((c) => (
                <label key={c}>
                  <span>{VOLUME_LABELS[c]}</span>
                  <input
                    type="range" disabled={muted} min={0} max={100} value={Math.round(volumes[c] * 100)}
                    onChange={(e) => { setVolume(c, +e.target.value / 100); setVolumesState(getVolumes()); }}
                  />
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
      {aboutOpen && <About touch={TOUCH} onClose={() => setAboutOpen(false)} />}

      {!arrivalSeat && <Veil done={ready} progress={progress} />}
    </>
  );
}

function SceneReady({ onReady }: { onReady: (ready: boolean) => void }) {
  useEffect(() => { onReady(true); }, [onReady]);
  return null;
}
