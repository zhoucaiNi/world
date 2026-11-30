import { useSyncExternalStore } from "react";

export type ViewMode = "pov" | "overview";

/** Shared, mutable: `blend` runs from 0 (first person) to 1 (overhead) and is read every frame. */
export const viewState: { mode: ViewMode; blend: number } = { mode: "overview", blend: 1 };

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => { listeners.delete(l); };
};

/** The gate for first-person behaviour: walking is chosen and the camera is fully back. */
export const isPov = () => viewState.mode === "pov" && viewState.blend === 0;

export function setViewMode(mode: ViewMode) {
  if (mode === viewState.mode) return;
  viewState.mode = mode;
  emit();
}

export const toggleView = () => setViewMode(viewState.mode === "pov" ? "overview" : "pov");

/** Set every frame by the overhead camera; React hears about it only when `isPov()` flips. */
export function setViewBlend(blend: number) {
  const was = isPov();
  viewState.blend = blend;
  if (isPov() !== was) emit();
}

export const useViewMode = () => useSyncExternalStore(subscribe, () => viewState.mode);
export const useIsPov = () => useSyncExternalStore(subscribe, isPov);
