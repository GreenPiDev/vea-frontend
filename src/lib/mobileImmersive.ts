// Mobile "immersive" exhibition view: fullscreen + an orientation lock (the visitor's choice,
// lib/viewOrientation.ts) on entry, both released on exit.
//
// Browser support is uneven, so every step is best-effort and silent on failure:
// - Fullscreen needs a user gesture — callers invoke enterMobileImmersive() from a tap/click handler.
// - Screen orientation lock only works while fullscreen (Android Chrome/Firefox). iPhone Safari has
//   neither API for pages; there useForcedLandscape.ts rotates the scene with CSS instead.
// Desktop is never touched: there the existing fullscreen button stays the visitor's own choice.

import { isTouchPrimaryDevice } from "./navigationMode";
import type { ViewOrientation } from "./viewOrientation";

type OrientationLockType = "landscape" | "portrait" | "any";
interface LockableOrientation {
  lock?: (orientation: OrientationLockType) => Promise<void>;
  unlock?: () => void;
}
interface WebkitFullscreenElement {
  webkitRequestFullscreen?: () => void;
}

function screenOrientation(): LockableOrientation | undefined {
  return (screen as unknown as { orientation?: LockableOrientation }).orientation;
}

export async function enterMobileImmersive(orientation: ViewOrientation): Promise<void> {
  if (!isTouchPrimaryDevice()) return;
  const root = document.documentElement as HTMLElement & WebkitFullscreenElement;
  try {
    if (!document.fullscreenElement) {
      if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: "hide" });
      else root.webkitRequestFullscreen?.();
    }
  } catch {
    return;
  }
  await lockMobileOrientation(orientation);
}

/**
 * Re-locks to the visitor's newly chosen orientation (the scene's orientation toggle). Best-effort: the lock
 * only exists in fullscreen on Android; elsewhere useForcedLandscape.ts handles landscape with CSS and a
 * portrait choice simply follows how the phone is held.
 */
export async function lockMobileOrientation(orientation: ViewOrientation): Promise<void> {
  if (!isTouchPrimaryDevice()) return;
  try {
    await screenOrientation()?.lock?.(orientation);
  } catch {
    // Unsupported here — useForcedLandscape.ts rotates the scene with CSS instead.
  }
}

export function exitMobileImmersive(): void {
  if (!isTouchPrimaryDevice()) return;
  try {
    screenOrientation()?.unlock?.();
  } catch {
    // ignore
  }
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
