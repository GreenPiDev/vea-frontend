import { useMemo } from "react";
import { useExhibition } from "./ExhibitionContext";
import { DEFAULT_OUTDOOR_PANORAMA } from "./outdoorPanoramas";
import { skylightLighting, type SkylightLighting } from "./skylightLight";

/** The current room's skylight light (a few ms, once per room); null without a skylight. */
export function useSkylightLighting(): SkylightLighting | null {
  const { layout, exhibition } = useExhibition();
  return useMemo(
    () =>
      layout.skylight
        ? skylightLighting(
            layout.skylight,
            layout,
            exhibition.theme,
            exhibition.outdoor?.panoramaId ?? DEFAULT_OUTDOOR_PANORAMA.id,
            exhibition.outdoor?.rotationY ?? 0
          )
        : null,
    [layout, exhibition]
  );
}
