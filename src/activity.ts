// What the roaming animal is doing, published by Shiba.tsx or Dino.tsx and shown in the overhead view.
import { useSyncExternalStore } from "react";

export type Activity = "resting" | "wandering" | "toWater" | "drinking" | "greeting";
export type DinoMode = "wait" | "walk" | "face" | "drink" | "pet";

export function dinoActivity(mode: DinoMode, towardWater: boolean): Activity {
  if (mode === "walk") return towardWater ? "toWater" : "wandering";
  if (mode === "face") return "toWater"; // at the bank, turning to the water
  if (mode === "drink") return "drinking";
  return mode === "pet" ? "greeting" : "resting";
}

export function shibaActivity(petting: boolean, walking: boolean): Activity {
  if (petting) return "greeting";
  return walking ? "wandering" : "resting";
}

let current: Activity = "resting";
const listeners = new Set<() => void>();

/** Called every frame; listeners hear only about changes. */
export function setActivity(next: Activity) {
  if (next === current) return;
  current = next;
  listeners.forEach((l) => l());
}

export const getActivity = () => current;

export const useActivity = () =>
  useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    getActivity,
  );
