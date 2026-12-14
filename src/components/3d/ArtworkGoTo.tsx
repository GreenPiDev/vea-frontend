import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import type { ArtworkGoToStore } from "../../lib/artworkGoToStore";
import { useExhibition } from "./ExhibitionContext";
import { useWallLabels } from "./useWallLabels";
import { EYE_HEIGHT } from "./galleryLayout";
import { clearNavigation, computeArtworkViewpoint, type NavigationRequest } from "./clickNavigationGeometry";
import { fovForAspect } from "./cameraFov";
import { artworkLevel, levelAt, levelNav, startViewpointWalk } from "./levels";
import { keepRendering } from "./FrameScheduler";

/**
 * Teleports the visitor to a painting's viewing spot, facing it — the same spot and facing a floor-marker
 * click walks to (computeArtworkViewpoint). The thumbnail rail teleports (user request, 2026-11-20: the
 * first, slow walk could get lost on the way); the action bar's first/previous/next requests `glide` (user
 * request, 2026-12-14), which reuses the routed floor-marker walk — quick, around furniture, never through
 * walls. Cancels any walk in progress. Renders nothing.
 */
export default function ArtworkGoTo({ store, navigation }: { store: ArtworkGoToStore; navigation: NavigationRequest }) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const { layout } = useExhibition();
  const { artworks } = useWallLabels();

  // Latest values, read only when a request arrives — the subscription below must not be redone whenever the
  // window is resized or the layout object is rebuilt.
  const live = useRef({ camera, aspect, layout, artworks, navigation });
  live.current = { camera, aspect, layout, artworks, navigation };

  useEffect(() => store.subscribe((request) => {
    const { camera, aspect, layout, artworks, navigation } = live.current;
    const artwork = artworks.find((a) => a.id === request.artworkId);
    if (!artwork) return;
    // On the level the work is seen from (a mezzanine work: up on the slab, levels.ts).
    const nav = levelNav(layout);
    const level = artworkLevel(nav, artwork);
    const { colliders, y } = nav.levels[level];
    const viewpoint = computeArtworkViewpoint(artwork, colliders, { verticalFovDeg: fovForAspect(aspect), aspect }, level, y);
    if (request.glide) {
      const here = { x: camera.position.x, z: camera.position.z, level: levelAt(nav, camera.position.x, camera.position.z, camera.position.y) };
      startViewpointWalk(navigation, nav, here, viewpoint);
      // Not just invalidate(): the first frame after idle doesn't move the camera yet (FrameScheduler.keepRendering).
      keepRendering();
      invalidate();
      return;
    }
    clearNavigation(navigation);
    camera.position.set(viewpoint.x, y + EYE_HEIGHT, viewpoint.z);
    camera.rotation.set(viewpoint.pitch, viewpoint.yaw, 0);
    // Moved outside a frame: request one (on-demand loop, FrameScheduler.tsx).
    invalidate();
  }), [store, invalidate]);

  return null;
}
