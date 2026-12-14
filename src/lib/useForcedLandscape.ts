import { useEffect, useState } from "react";
import { isTouchPrimaryDevice } from "./navigationMode";
import { useViewOrientation } from "./viewOrientation";

const PORTRAIT_QUERY = "(orientation: portrait)";

function isPortraitViewport(): boolean {
  return window.matchMedia?.(PORTRAIT_QUERY).matches ?? false;
}

function usePortraitViewport(): boolean {
  const [portrait, setPortrait] = useState(isPortraitViewport);

  useEffect(() => {
    const query = window.matchMedia?.(PORTRAIT_QUERY);
    if (!query) return;
    const onChange = () => setPortrait(isPortraitViewport());
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return portrait;
}

/**
 * True while a phone/tablet whose visitor chose landscape (lib/viewOrientation.ts) shows the 3D exhibition in
 * portrait. The scene root then rotates itself 90° with CSS (`.app-root.force-landscape`, App.css), so the
 * exhibition is laid out landscape — the visitor just turns the phone. This is the path that works everywhere:
 * Android also gets a real orientation lock (mobileImmersive.ts), after which the viewport is landscape and this
 * turns false, but iPhone Safari has no orientation/fullscreen API for pages at all. A visitor who chose portrait
 * (or hasn't chosen yet) gets the natural, unrotated layout.
 *
 * Everything inside the rotated root (canvas, HUD, the artwork card's fixed overlay) rotates along, since
 * a transformed ancestor becomes the containing block for its `position: fixed` children. Pointer input
 * stays correct because the canvas measures itself with offsetWidth/Height (Scene.tsx's `resize`) and
 * ClickNavigation reads `offsetX/Y`, which browsers map through CSS transforms.
 */
export function useForcedLandscape(): boolean {
  const preferred = useViewOrientation();
  const portrait = usePortraitViewport();
  const [touchDevice] = useState(isTouchPrimaryDevice);
  return preferred === "landscape" && portrait && touchDevice;
}

/**
 * True when the exhibition is actually laid out taller than wide: a portrait viewport that isn't being
 * CSS-rotated to landscape (a phone in portrait mode, or a narrow desktop window). HUD pieces that sit on a
 * side edge in landscape (ArtworkThumbnailRail) move to a horizontal strip along the top then.
 */
export function usePortraitLayout(): boolean {
  const portrait = usePortraitViewport();
  const forced = useForcedLandscape();
  return portrait && !forced;
}
