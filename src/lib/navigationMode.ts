// How the visitor moves through a 3D exhibition:
// - "click": click-to-go (click the floor or a painting's floor marker, drag to look) — works with a mouse
//   and with touch, so it's the only mode offered on touch-first devices. The default everywhere.
// - "walk": the original pointer-lock mouse-look + WASD. DEV-ONLY (2026-12-14, user decision): in a production
//   build it can't be entered at all — no switch is rendered and a stored "walk" is ignored.
// The visitor's choice is remembered per browser (localStorage — a per-device convenience, not account data).

export type NavigationMode = "click" | "walk";

const STORAGE_KEY = "vea.navigationMode";

/** Phones/tablets: the primary pointer is a finger, so pointer lock + WASD can't work. */
export function isTouchPrimaryDevice(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(pointer: coarse)").matches;
}

/** Walk (keyboard) mode and its bottom-left switch exist only in dev builds. Read at call time so tests can stub it. */
export function isWalkModeAvailable(): boolean {
  return import.meta.env.DEV;
}

export function loadNavigationMode(): NavigationMode {
  if (!isWalkModeAvailable() || isTouchPrimaryDevice()) return "click";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "click" || stored === "walk") return stored;
  } catch {
    // Storage blocked (private mode etc.) — fall through to the default.
  }
  return "click";
}

export function saveNavigationMode(mode: NavigationMode): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Not persisting is fine; the choice still applies for this session.
  }
}
