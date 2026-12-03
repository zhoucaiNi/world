import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { PerformanceMonitor, useProgress } from "@react-three/drei";
import World from "./World";
import JurassicInventory from "./JurassicInventory";
import Halftone from "./Halftone";
import Minimap from "./Minimap";
import LoadingIsland from "./LoadingIsland";
import { CHANNELS, getVolumes, isMuted, onMuteChange, setMuted, setVolume, setPausedAudio, type Channel } from "./Sound";
import { TOWN } from "./town";
import Joystick, { isTouchScreen, stick } from "./Joystick";
import About from "./About";
import credits from "../CREDITS.md?raw";
import { useAim } from "./aim";
import InteractionCue from "./InteractionCue";
import { useAffection } from "./affection";
import { seat, type SeatPrompt } from "./Player";
import { PICKUP } from "./Flashlight";
import { currentHour, nightAt } from "./theme";
import { WORLD } from "./worldConfig";
import { DEBUG, debugActions } from "./debug";
import { arrivalSeat, PORTAL_LABEL, switchWorld, useAtFire, visitOtherWorld } from "./portal";
import { isPov, toggleView, useIsPov, useViewMode } from "./viewMode";
import AnimalTag from "./AnimalTag";
import { useActivity } from "./activity";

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

// The button and the V key. Leaving the mouse locked would hide it from the button.
function flipView() {
  if (document.pointerLockElement) document.exitPointerLock();
  toggleView();
}

const OVERVIEW_TIP = TOUCH ? "Drag to rotate and tilt · pinch to zoom · tap Walk to explore" : "Drag or A/D to rotate · drag or R/F to tilt · scroll or W/S to zoom · V to walk";

const VOLUME_LABELS: Record<Channel, string> = { master: "Master", music: "Music", fire: "Campfire", fountain: WORLD.text.waterLabel, crickets: "Crickets", birds: WORLD.text.birdsLabel };

const TIP = TOUCH ? "Tap Walk, then drag one finger to move and a second to look." : "Press V to walk, click to look around, WASD or arrows to move.";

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

function Veil({ done, progress, loaded, onBuilt }: { done: boolean; progress: number; loaded: boolean; onBuilt: () => void }) {
  const [gone, setGone] = useState(false); // once dissolved, drop it and its full-window canvases
  if (gone) return null;
  return (
    <div className={`veil${done ? " done" : ""}`} aria-hidden={done} onTransitionEnd={(e) => { if (done && e.target === e.currentTarget) setGone(true); }}>
      <LoadingIsland progress={progress / 100} loaded={loaded} tip={TIP} onBuilt={onBuilt} />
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
  const [movementHint, setMovementHint] = useState(true);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (isPov() && /^(w|a|s|d|ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/i.test(e.key)) setMovementHint(false); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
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
      if (!isPov() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || target.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(target.tagName)) return;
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
  const [aboutOpen, setAboutOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pauseSection, setPauseSection] = useState<"sound" | "credits" | null>(null);
  const paused = menuOpen || inventoryOpen;
  const pauseRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    setPausedAudio(paused);
    if (!paused) { returnFocus.current?.focus(); returnFocus.current = null; return; }
    if (!returnFocus.current) returnFocus.current = document.activeElement as HTMLElement;
    if (document.pointerLockElement) document.exitPointerLock();
    window.dispatchEvent(new Event("blur"));
    stick.x = 0; stick.y = 0;
    if (!aboutOpen) pauseRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const block = (e: KeyboardEvent) => {
      if (aboutOpen) return;
      if (e.key === "Tab") {
        const items = Array.from(pauseRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), a[href]") ?? []);
        if (items.length && (e.shiftKey ? document.activeElement === items[0] : document.activeElement === items[items.length - 1])) { e.preventDefault(); (e.shiftKey ? items[items.length - 1] : items[0]).focus(); }
      }
      if (inventoryOpen && e.key.toLowerCase() === "i" && !(e.target instanceof HTMLInputElement) && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); setInventoryOpen(false); return; }
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); setMenuOpen(false); setInventoryOpen(false); setPauseSection(null); }
      else if (!(e.target as HTMLElement).closest(".pause-screen")) e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", block, true);
    return () => window.removeEventListener("keydown", block, true);
  }, [paused, aboutOpen, inventoryOpen]);
  const viewMode = useViewMode();
  const pov = useIsPov(); // walking HUD shows only once the camera is fully back
  const activity = useActivity();
  useEffect(() => { document.documentElement.dataset.view = pov ? "pov" : "overview"; }, [pov]);
  useEffect(() => {
    if (!ready || paused) return;
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (e.key.toLowerCase() === "v") flipView();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [ready, paused]);
  const [volumes, setVolumesState] = useState(getVolumes);
  const [dpr, setDpr] = useState(MAX_DPR);
  const aim = useAim();
  const affection = useAffection();

  // Lift the veil once every model and texture has loaded and the loading screen has finished drawing the island
  // (which takes a moment even when all is cached, so it never flashes). Models stream in waves, so wait for loading
  // to stay finished briefly. The drawing starts its last stretch sooner, so it is done by the time that wait is over.
  const { active, progress } = useProgress();
  const settled = sceneReady && !active && progress >= 100;
  const loaded = useStayed(settled, 100);
  const calm = useStayed(settled, arrivalSeat ? 100 : 300);
  const [built, setBuilt] = useState(!!arrivalSeat); // arriving by the campfire shows a still instead
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    const sync = () => setLocked(document.pointerLockElement !== null);
    document.addEventListener("pointerlockchange", sync);
    return () => document.removeEventListener("pointerlockchange", sync);
  }, []);

  // Seated at the campfire, F presses the world-switch button (the mouse is locked, so the button can't be clicked).
  useEffect(() => {
    if (!atFire) return;
    const key = (e: KeyboardEvent) => { if (e.key.toLowerCase() === "f" && isPov() && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) switchWorld(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [atFire]);


  useEffect(() => {
    if (calm && built) setReady(true);
  }, [calm, built]);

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
          <PauseScene paused={paused} />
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
            {ready && !paused && <AnimalTag />} {/* after World, so it follows this frame's camera */}
            {ready && !paused && pov && seatPrompt?.action === "sit" && <Html position={[seatPrompt.seat.at[0], 0.65, seatPrompt.seat.at[1]]} center zIndexRange={[20, 0]}>
              <button type="button" className="world-action interaction-prompt" onClick={(e) => { e.currentTarget.blur(); seat.toggle(); }}><InteractionCue control={TOUCH ? undefined : "E"} action="Sit" /></button>
            </Html>}
            {ready && !paused && pov && flashlightNearby && !flashlightOwned && <Html position={[PICKUP[0], PICKUP[1] + 0.45, PICKUP[2]]} center zIndexRange={[20, 0]}>
              <button type="button" className="world-action interaction-prompt" onClick={pickUpFlashlight}><InteractionCue control={TOUCH ? undefined : "P"} action="Pick up flashlight" /></button>
            </Html>}
            <Halftone />
            <SceneReady onReady={setSceneReady} />
          </Suspense>
        </Canvas>
      </div>
      <div className="vignette" />
      <p className="visually-hidden" role="status">{viewMode === "overview" ? `${WORLD.text.animalName}: ${WORLD.text.activity[activity]}` : ""}</p>
      {ready && !paused && pov && (seatPrompt?.action === "stand" || atFire) && <div className="seat-actions">
        {seatPrompt?.action === "stand" && <button type="button" className="world-action interaction-prompt" onClick={(e) => { e.currentTarget.blur(); seat.toggle(); }}><InteractionCue control={TOUCH ? undefined : "E"} action="Stand" /></button>}
        {atFire && <button type="button" className="world-action interaction-prompt" onClick={(e) => { e.currentTarget.blur(); switchWorld(); }}><InteractionCue control={TOUCH ? undefined : "F"} action={PORTAL_LABEL} /></button>}
      </div>}
      <Minimap />
      {locked && pov && (
        <div className={`crosshair${aim !== "off" ? " aimed" : ""}`}>
          <i className="dot" />
          <svg className="heart" viewBox="-0.6 -0.6 1.2 1.2" aria-hidden>
            <path d="M0 0.5C-0.15 0.35-0.5 0.1-0.5-0.15C-0.5-0.42-0.2-0.5 0-0.28C0.2-0.5 0.5-0.42 0.5-0.15C0.5 0.1 0.15 0.35 0 0.5Z" />
          </svg>
        </div>
      )}
      {(locked || TOUCH) && pov && (
        <div className={`pet-prompt interaction-prompt${aim === "aimed" ? " show" : ""}`} aria-hidden>
          {affection.happyToday ? "Happy today ♥" : <InteractionCue control={locked ? "Click" : undefined} action="Pet" />}
        </div>
      )}

      {ready && pov && movementHint && seatPrompt?.action !== "stand" && <div className={`hint${WORLD.id === "jurassic" && (inventoryOpen || flashlightNearby || seatPrompt) ? " hint-obscured" : ""}`}>{TOUCH ? "One finger to move · second finger to look" : "Click to look around · WASD or arrows to walk · Esc frees the mouse"}</div>}
      {ready && viewMode === "overview" && <div className="hint">{OVERVIEW_TIP}</div>}
      {ready && pov && TOUCH && <Joystick onStart={() => setMovementHint(false)} />}
      {ready && WORLD.id === "jurassic" && <JurassicInventory
        owned={flashlightOwned} on={flashlightOn} nearby={flashlightNearby} open={inventoryOpen} touch={TOUCH}
        onOpenChange={setInventoryOpen}
      />}
      {ready && <Clock />}
      {ready && DEBUG && WORLD.id === "jurassic" && (
        <button className="toggle debug-btn" title="Debug: send the animal to the pond to drink (G)" onClick={(e) => { e.currentTarget.blur(); debugActions.drink(); }}>
          Go drink · G
        </button>
      )}
      {ready && (WORLD.id !== "jurassic" || aim !== "off") && (
        <div className="affection" role="status" aria-label={`${WORLD.text.affectionAria} ${affection.value} out of 100${affection.happyToday ? ", petted today" : ""}`} title={WORLD.text.affectionTitle}>
          <svg viewBox="-0.6 -0.6 1.2 1.2" width="14" height="14" aria-hidden><path d="M0 0.5C-0.15 0.35-0.5 0.1-0.5-0.15C-0.5-0.42-0.2-0.5 0-0.28C0.2-0.5 0.5-0.42 0.5-0.15C0.5 0.1 0.15 0.35 0 0.5Z" /></svg>
          <span className="affection-bar"><i style={{ width: `${affection.value}%` }} /></span>
          <b>{affection.value}</b>
          {affection.pets > 0 && <em key={affection.pets} aria-hidden>+5</em>}
        </div>
      )}
      <div className="top-buttons">{ready && <button type="button" className="toggle interaction-prompt view-toggle" onClick={(e) => { e.currentTarget.blur(); flipView(); }}><InteractionCue control={TOUCH ? undefined : "V"} action={viewMode === "overview" ? "Walk" : "Overview"} /></button>}<button type="button" className="toggle icon-btn menu-trigger" aria-label="Open menu" onClick={() => { setPauseSection(null); setMenuOpen(true); }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></button></div>
      {menuOpen && <div className="pause-screen" ref={pauseRef} role="dialog" aria-modal="true" aria-label="Paused" onKeyDown={(e) => { if (e.key !== "Escape") e.stopPropagation(); }} onKeyUp={(e) => e.stopPropagation()}>
        <div className="pause-content">
          <div className="pause-header"><p className="pause-title">Paused</p><button type="button" className="pause-close" aria-label="Close menu and return to world" onClick={() => { setMenuOpen(false); setInventoryOpen(false); setPauseSection(null); }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg></button></div>
          <nav className="pause-nav" aria-label="Pause menu">
            <button type="button" onClick={visitOtherWorld}>{PORTAL_LABEL}</button>
            <button type="button" className={pauseSection === "sound" ? "selected" : ""} onClick={() => setPauseSection(pauseSection === "sound" ? null : "sound")}>Sound</button>
            <button type="button" onClick={() => setAboutOpen(true)}>About</button>
            <button type="button" className={pauseSection === "credits" ? "selected" : ""} onClick={() => setPauseSection(pauseSection === "credits" ? null : "credits")}>Credits</button>
          </nav>
          {pauseSection && <div className="pause-detail">

            {pauseSection === "sound" && <><h2>Sound</h2><div className={muted ? "pause-mix is-muted" : "pause-mix"}><div className="mix-row"><span>Sound</span><button type="button" role="switch" aria-checked={!muted} aria-label="Sound" className="switch" onClick={() => { setMuted(!muted); setMutedState(!muted); }} /></div>{CHANNELS.map((c) => <label key={c}><span>{VOLUME_LABELS[c]}</span><input type="range" disabled={muted} min={0} max={100} value={Math.round(volumes[c] * 100)} onChange={(e) => { setVolume(c, +e.target.value / 100); setVolumesState(getVolumes()); }} /></label>)}</div></>}
            {pauseSection === "credits" && <><h2>Credits</h2><p>Models, sounds, fonts and libraries made by the creators listed below.</p><pre className="pause-credits">{credits}</pre></>}
          </div>}
        </div>
      </div>}
      {inventoryOpen && <div className="bag-backdrop pause-screen" ref={pauseRef} onPointerDown={(e) => { if (e.target === e.currentTarget) setInventoryOpen(false); }} onKeyDown={(e) => { if (e.key !== "Escape") e.stopPropagation(); }} onKeyUp={(e) => e.stopPropagation()}>
        <section className="bag-modal" role="dialog" aria-modal="true" aria-labelledby="bag-title" id="jurassic-bag">
          <div className="bag-header"><h2 id="bag-title">Bag</h2><button type="button" className="pause-close" aria-label="Close bag" onClick={() => setInventoryOpen(false)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg></button></div>
          <div className="bag-grid" aria-label="Bag slots">{Array.from({ length: 12 }, (_, index) => index === 0 && flashlightOwned ? <button key={index} type="button" className="bag-slot bag-slot-item" aria-label={`Flashlight ${flashlightOn ? "on; turn off" : "off; turn on"}`} aria-pressed={flashlightOn} onClick={() => setFlashlightOn((on) => !on)}><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="m6 11 8 2 9-2v10l-9-2-8 2V11Zm8 2v6m9-6h3v6h-3M8 14v4" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" /></svg></button> : <span key={index} className="bag-slot" aria-hidden="true" />)}</div>
        </section>
      </div>}
      {aboutOpen && <About touch={TOUCH} onClose={() => setAboutOpen(false)} />}

      {!arrivalSeat && <Veil done={ready} progress={progress} loaded={loaded} onBuilt={() => setBuilt(true)} />}
    </>
  );
}

/** True once `value` has stayed true for `ms`. */
function useStayed(value: boolean, ms: number) {
  const [stayed, setStayed] = useState(false);
  useEffect(() => {
    if (!value) { setStayed(false); return; }
    const t = setTimeout(() => setStayed(true), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return stayed;
}

function SceneReady({ onReady }: { onReady: (ready: boolean) => void }) {
  useEffect(() => { onReady(true); }, [onReady]);
  return null;
}

function PauseScene({ paused }: { paused: boolean }) {
  const get = useThree((state) => state.get);
  useEffect(() => {
    const state = get();
    const elapsed = state.clock.elapsedTime;
    state.setFrameloop(paused ? "never" : "always");
    state.clock.elapsedTime = elapsed;
  }, [paused, get]);
  return null;
}
