import { useSyncExternalStore } from "react";
import { WORLD } from "./worldConfig";
import { FIRE_SEATS, live } from "./town";
import { setViewBlend, setViewMode } from "./viewMode";

// The campfire is a door between the two worlds: sit down at it and a button offers the other one. The menu offers it from
// anywhere. The world is chosen once when the page loads (`?world=jurassic`), so switching navigates to the other value; the
// campfire also holds its view across that navigation.

let atFire = false;
let switching = false;
const listeners = new Set<() => void>();
export const transitionView = { capture: (): string | null => null };

// Use the shared fire-seat order: the town also has lakeside benches, so SEATS indices differ.
const arrival = new URLSearchParams(location.search).get("campfireSeat");
export const arrivalSeat = arrival !== null && /^[0-3]$/.test(arrival) ? FIRE_SEATS[Number(arrival)] : null;
// A visit opens in the overview, but coming through the campfire stays seated on foot.
if (arrivalSeat) {
  setViewMode("pov");
  setViewBlend(0);
}
// Arrival is a one-time handoff; later reloads and copied URLs use the normal entrance.
if (arrival !== null) {
  const url = new URL(location.href);
  url.searchParams.delete("campfireSeat");
  history.replaceState(history.state, "", url.toString());
}

/** Set by the player every frame: is it fully seated at one of the campfire's seats. */
export function setAtFire(next: boolean) {
  if (next === atFire) return;
  atFire = next;
  listeners.forEach((l) => l());
}

export const useAtFire = () =>
  useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    () => atFire,
  );

/** What the button offers: the other world. */
export const PORTAL_LABEL = WORLD.id === "jurassic" ? "Return to the town" : "Step into the Jurassic";

function otherWorldUrl() {
  const url = new URL(location.href);
  if (WORLD.id === "jurassic") url.searchParams.delete("world");
  else url.searchParams.set("world", "jurassic");
  return url;
}

/** The menu's way over: an ordinary visit to the other world, which opens in its overview. */
export const visitOtherWorld = () => location.assign(otherWorldUrl().toString());

/** Carry the campfire view across navigation, then dissolve into the destination once it is rendered. */
export function switchWorld() {
  if (!atFire || switching) return;
  const seatIndex = FIRE_SEATS.findIndex((s) => Math.hypot(s.at[0] - live.player.x, s.at[1] - live.player.z) < 0.1);
  if (seatIndex < 0) return;
  switching = true;
  const url = otherWorldUrl();
  url.searchParams.set("campfireSeat", String(seatIndex));
  let image: string | null = null;
  try {
    image = transitionView.capture();
    if (image) sessionStorage.setItem("world-transition", JSON.stringify({ image, to: url.toString(), at: Date.now() }));
  } catch { /* a quiet fade still works if capture or storage is unavailable */ }
  const cover = document.createElement("div");
  cover.className = "world-cover";
  if (image) {
    const still = document.createElement("img");
    still.src = image;
    still.alt = "";
    cover.append(still);
  }
  document.body.append(cover);
  // Give the browser a frame to paint the held view before leaving.
  requestAnimationFrame(() => requestAnimationFrame(() => location.assign(url.toString())));
}
