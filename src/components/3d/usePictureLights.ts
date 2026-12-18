import { useMemo } from "react";
import type { Artwork } from "./artworks";
import { useExhibition } from "./ExhibitionContext";
import type { Exhibition } from "./exhibitions";
import type { RoomLayout } from "./galleryLayout";
import type { PictureLightPlacement } from "./pictureLight";
import { artworkLights } from "./trackLight";

export interface RoomPictureLights {
  /** One lamp per painting, in collection order. */
  lights: PictureLightPlacement[];
  /** Painting id → its lamp's index in `lights`. */
  index: Map<string, number>;
}

// Shared by the wall bake (GalleryRoom) and every painting/label material (Artwork, WallLabel), which mount
// separately — so one cached computation per exhibition + layout, like useWallLabels.
const cache = new WeakMap<Exhibition, { layout: RoomLayout; value: RoomPictureLights }>();

/** The current room's picture lamps (pictureLight.ts), always on. */
export function usePictureLights(): RoomPictureLights {
  const { exhibition, layout } = useExhibition();
  return useMemo(() => {
    const hit = cache.get(exhibition);
    if (hit && hit.layout === layout) return hit.value;
    const artworks: Artwork[] = exhibition.artworks ?? [];
    const lights = artworkLights(artworks, exhibition.artworkLighting, layout);
    const value = { lights, index: new Map(artworks.map((a, i) => [a.id, i])) };
    cache.set(exhibition, { layout, value });
    return value;
  }, [exhibition, layout]);
}
