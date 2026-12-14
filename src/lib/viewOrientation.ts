// The visitor's chosen screen orientation for the 3D exhibition on phones/tablets ("landscape" | "portrait").
// Asked once on the first exhibition entry (ViewOrientationChooser), changeable any time from the scene's HUD
// (OrientationToggleButton). Remembered per browser (localStorage — a per-device convenience, not account data);
// `null` = not chosen yet. A tiny external store so App, the preview screens and the HUD button share one value
// without threading props through the Canvas tree.

import { useSyncExternalStore } from "react";

export type ViewOrientation = "landscape" | "portrait";

const STORAGE_KEY = "vea.viewOrientation";

function read(): ViewOrientation | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "landscape" || stored === "portrait") return stored;
  } catch {
    // Storage blocked (private mode etc.) — treat as not chosen.
  }
  return null;
}

let current: ViewOrientation | null | undefined;
const listeners = new Set<() => void>();

export function getViewOrientation(): ViewOrientation | null {
  if (current === undefined) current = typeof window === "undefined" ? null : read();
  return current;
}

export function setViewOrientation(orientation: ViewOrientation): void {
  current = orientation;
  try {
    window.localStorage.setItem(STORAGE_KEY, orientation);
  } catch {
    // Not persisting is fine; the choice still applies for this session.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useViewOrientation(): ViewOrientation | null {
  return useSyncExternalStore(subscribe, getViewOrientation, () => null);
}

/** Test-only: forget the cached value so the next read goes back to storage. */
export function resetViewOrientationCache(): void {
  current = undefined;
}
