import { memo, Suspense, useEffect, useRef, useState } from "react";
import Scene from "../3d/Scene";
import type { ArtworkIconPosition } from "../3d/ArtworkIconProjector";
import type { ArtworkGoToStore } from "../../lib/artworkGoToStore";
import type { Exhibition } from "../3d/exhibitions";
import type { SeatSpot } from "../3d/seating";
import {
  isTouchPrimaryDevice,
  isWalkModeAvailable,
  loadNavigationMode,
  saveNavigationMode,
  type NavigationMode,
} from "../../lib/navigationMode";
import { enterMobileImmersive, exitMobileImmersive } from "../../lib/mobileImmersive";
import { setViewOrientation, useViewOrientation, type ViewOrientation } from "../../lib/viewOrientation";
import ViewOrientationChooser from "../scene/ViewOrientationChooser";
import NavigationModeSwitch from "./NavigationModeSwitch";
import LoadingScreen from "./LoadingScreen";

// Deferred so a StrictMode/dev remount (cleanup immediately followed by a fresh mount) cancels it instead
// of dropping the fullscreen the exhibition card tap just started.
let pendingImmersiveExit: ReturnType<typeof setTimeout> | undefined;

interface GallerySceneCanvasProps {
  exhibition: Exhibition;
  onLockChange: (locked: boolean) => void;
  /** Omitted → no icon projection at all (a screen that shows no "i" icons). */
  onIconPositionsChange?: (positions: ArtworkIconPosition[]) => void;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
  seatedSpot?: SeatSpot | null;
  onNearestSeatChange?: (seat: SeatSpot | null) => void;
  /** Click/tap on a painting (click-to-go mode). Omitted → paintings aren't clickable/highlighted. */
  onArtworkClick?: (artworkId: string) => void;
  /** Click/tap on a painting's wall label. */
  onLabelClick?: (artworkId: string) => void;
  /** Requests to go to a painting chosen outside the Canvas (the thumbnail rail, the action bar). */
  goToStore?: ArtworkGoToStore;
}

// The `#gallery-canvas-wrapper` + Suspense + <Scene> combo — identical across
// every full-bleed 3D scene screen (App.tsx's gallery route, both preview
// pages). There is no "how to move / click to start" card any more (removed
// 2026-12-14, user decision): the scene is usable from the first frame, a
// click on the canvas starts pointer lock in walk mode.
// Also owns the navigation mode (click-to-go vs. WASD walk, bottom-left
// switch) and the mobile fullscreen/landscape lifecycle, so every 3D screen
// gets both without per-caller wiring.
function GallerySceneCanvas({
  exhibition,
  onLockChange,
  onIconPositionsChange,
  onCanvasReady,
  seatedSpot,
  onNearestSeatChange,
  onArtworkClick,
  onLabelClick,
  goToStore,
}: GallerySceneCanvasProps) {
  const [touchDevice] = useState(isTouchPrimaryDevice);
  const [navigationMode, setNavigationMode] = useState<NavigationMode>(loadNavigationMode);
  const immersiveRequestedRef = useRef(false);
  const viewOrientation = useViewOrientation();

  // Leaving the 3D scene (back button, browser back, route change) hands the phone back in portrait.
  useEffect(() => {
    clearTimeout(pendingImmersiveExit);
    return () => {
      pendingImmersiveExit = setTimeout(exitMobileImmersive, 0);
    };
  }, []);

  function changeMode(mode: NavigationMode) {
    setNavigationMode(mode);
    saveNavigationMode(mode);
  }

  // Direct-URL entries (no exhibition-card tap) still need a user gesture for mobile fullscreen + orientation
  // lock: the visitor's first touch on the scene supplies it. Only once, so a visitor who leaves fullscreen
  // isn't pulled back in on every tap. With no orientation chosen yet the chooser's tap does it instead.
  function onFirstTouch() {
    if (!touchDevice || immersiveRequestedRef.current || viewOrientation === null) return;
    immersiveRequestedRef.current = true;
    void enterMobileImmersive(viewOrientation);
  }

  function chooseOrientation(orientation: ViewOrientation) {
    setViewOrientation(orientation);
    immersiveRequestedRef.current = true;
    void enterMobileImmersive(orientation);
  }

  return (
    <>
      {/* id targeted by Player.tsx's PointerLockControls `selector` — scopes
          the "click re-engages pointer lock" behavior to clicks that land on
          the 3D canvas itself, so clicking UI on top (detail card, lightbox,
          HUD buttons) can't silently re-lock the camera behind it. */}
      <div id="gallery-canvas-wrapper" className="gallery-canvas-wrapper" onPointerDownCapture={onFirstTouch}>
        <Suspense fallback={<LoadingScreen />}>
          <Scene
            key={exhibition.id}
            exhibition={exhibition}
            onLockChange={onLockChange}
            onIconPositionsChange={onIconPositionsChange}
            onCanvasReady={onCanvasReady}
            seatedSpot={seatedSpot}
            onNearestSeatChange={onNearestSeatChange}
            navigationMode={navigationMode}
            onArtworkClick={onArtworkClick}
            onLabelClick={onLabelClick}
            goToStore={goToStore}
          />
        </Suspense>
      </div>

      {/* Outside the wrapper, so using the switch never triggers a pointer-lock re-engage. Touch devices
          only get click mode (no keyboard/pointer lock), and walk mode is dev-only (2026-12-14): in a
          production build there is no switch at all, so keyboard mode can't be reached. */}
      {!touchDevice && isWalkModeAvailable() && <NavigationModeSwitch mode={navigationMode} onChange={changeMode} />}

      {/* Phones/tablets, first visit: landscape or portrait? (lib/viewOrientation.ts — remembered, and
          switchable later from the HUD's OrientationToggleButton.) Outside the wrapper, like the switch. */}
      {touchDevice && viewOrientation === null && <ViewOrientationChooser onChoose={chooseOrientation} />}
    </>
  );
}

// Memoised: App's own state (nearest painting, the open card, the seat hint…) changes while the visitor moves,
// and re-rendering the whole Canvas tree for it showed up as hitches in the middle of a glide. Callers pass
// stable callbacks (App.tsx keeps them in a ref).
export default memo(GallerySceneCanvas);
