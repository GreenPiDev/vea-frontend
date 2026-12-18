import { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useExhibition } from "./ExhibitionContext";
import { ceilingLightsForLayout, MAX_CEILING_LIGHTS, setCeilingBounce, setCeilingLights, setCeilingSlab } from "./ceilingLight";
import { evenCeilingLights } from "./hiddenCeilingLights";
import { ceilingBounceIrradiance } from "./ceilingBounce";
import { HEMISPHERE_INTENSITY, ROOM_FILL_SCALE, SKYLIGHT_FIXTURE_SCALE, SPOT_INTENSITY_SCALE } from "./sceneLighting";
import { setPictureLightColor } from "./pictureLight";
import { setWindowLights, windowLightsFor } from "./windowLight";
import { setSunLight, sunSetupFor } from "./sunLight";
import { daylightFill, linearAlbedo, sunBounceLights } from "./daylightBounce";
import { DEFAULT_OUTDOOR_PANORAMA } from "./outdoorPanoramas";
import { artworkOccluder, removeSunOccluderSource, setSunOccluderSource } from "./sunOccluders";
import { useWallLabels } from "./useWallLabels";
import { FRAME_BORDER } from "./artworkShadow";
import { canvasZ } from "./frameProfile";
import { WALL_CLEARANCE, WALL_THICKNESS } from "./galleryLayout";
import StaticInstances from "./StaticInstances";
import { useSkylightLighting } from "./useSkylightLighting";
import { glassFrontLight } from "./glassFront";
import { setPartitions } from "./partitionLight";
import { PARTITION_THICKNESS } from "./partitions";
import CeilingPanels from "./CeilingPanels";
import type { StaticInstance } from "./instanceMatrices";

// Fill strength is set in sceneLighting.ts (the scene's single exposure dial), not here.

// Every ceiling fixture disc in a given room shares the exact same material (same theme,
// same emissive color) — one per theme color, not one per disc, same reasoning as
// Artwork.tsx's fixture material cache.
// radialSegments 10 (was 20): the disc is small, cosmetic and seen from a few metres away. Shared, never disposed.
const FIXTURE_DISC_GEOMETRY = new THREE.CylinderGeometry(0.18, 0.18, 0.06, 10);

const ceilingFixtureMaterialCache = new Map<string, THREE.MeshStandardMaterial>();
function getCeilingFixtureMaterial(spotColor: string) {
  let material = ceilingFixtureMaterialCache.get(spotColor);
  if (!material) {
    material = new THREE.MeshStandardMaterial({
      color: "#111111",
      emissive: spotColor,
      // Above display white (and Scene.tsx's bloom threshold of 1.0) so the disc reads as an actual light
      // source with a soft glow, now that tone mapping rolls it off instead of hard-clipping it.
      emissiveIntensity: 3,
      roughness: 0.4,
    });
    ceilingFixtureMaterialCache.set(spotColor, material);
  }
  return material;
}

/**
 * Lighting rig for the current exhibition room. Three layers:
 *  1. The ceiling fixtures — emissive discs and rectangular panels that are ALSO the room's main, directional light, through
 *     the analytic downlight term in ceilingLight.ts (floor pools, walls fading in below the ceiling,
 *     a lit and a shaded side on furniture). Not three.js lights: fixed cost, no recompiles.
 *  2. A dim themed ambient/hemisphere fill (sceneLighting.ts) — only there so corners never go black.
 *  3. Per-painting picture lights (pictureLight.ts), the brightest thing in view — always on: baked on the
 *     walls (pictureLightBake.ts), evaluated live only on each painting and its label (pictureLightMaterial.ts).
 *
 * No light in this rig casts real shadows — a one-time baked directional
 * "skylight" shadow was tried and dropped (didn't read as correct gallery
 * lighting), so `shadows`/`castShadow`/`receiveShadow` were also stripped
 * from Scene.tsx/GalleryRoom.tsx/Artwork.tsx — don't
 * re-add shadow flags on a mesh without a shadow-casting light behind them,
 * that only pays the shader cost for nothing.
 *
 * No directionalLights either (2026-11-02). Two shadow-less ones used to
 * live here purely to give normal maps a light direction and to break the
 * equal brightness of a corner's two walls. Their job is now covered by
 * RoomEnvironment.tsx (env map lit from the real ceiling fixtures above)
 * and roomAo.ts (corner/junction occlusion) — and keeping them was actively
 * harmful: a directional light has no visible source in the room, yet a
 * glossy floor (marble, polished concrete) mirrors it as a bright "sun"
 * highlight that matches nothing on the ceiling. Don't re-add a
 * directional/point light without a visible fixture behind it — on glossy
 * floors its specular reflection gives it away.
 */
export default function GalleryLights() {
  const { layout, exhibition } = useExhibition();
  const { theme } = exhibition;
  const skylight = useSkylightLighting();

  // The fixture discs below are also the room's directional light source (ceilingLight.ts): push their
  // positions into the shared uniforms before the first frame. Uniforms are read at draw time, so no
  // material recompiles when the room changes.
  useLayoutEffect(() => {
    const fixtures = ceilingLightsForLayout(
      layout.ceilingSpots,
      theme.ambientIntensity,
      layout.mezzanine,
      layout.ceilingPanels
    );
    // Hidden lamps (template checkbox off): same brightness, spread evenly — no pools under nothing.
    const shown = layout.ceilingFixturesHidden ? evenCeilingLights(layout, fixtures, MAX_CEILING_LIGHTS) : fixtures;
    // Under a skylight the lamps are accents, not the room's main light.
    const lights = skylight ? shown.map((l) => ({ ...l, power: l.power * SKYLIGHT_FIXTURE_SCALE })) : shown;
    setCeilingLights(lights, theme.spotColor);
    // A mezzanine slab shadows the fixtures on its other side (always written: clears the previous room's).
    setCeilingSlab(layout.mezzanine);
    // What floor + walls reflect back onto the ceiling (ceilingBounce.ts) — once per room, a few k samples.
    const bounce = ceilingBounceIrradiance(layout, lights, linearAlbedo(theme.floorColor), linearAlbedo(theme.wallColor));
    // Plus the skylight's. The shader multiplies the sum by the lamps' colour, so that is divided out here.
    const lamp = linearAlbedo(theme.spotColor);
    setCeilingBounce(
      skylight ? (bounce.map((b, i) => b + skylight.ceilingBounce[i] / Math.max(lamp[i], 0.05)) as typeof bounce) : bounce
    );
  }, [layout, skylight, theme.ambientIntensity, theme.spotColor, theme.floorColor, theme.wallColor]);

  // Every picture lamp's colour × intensity — one shared uniform (the wall bake stores light per unit intensity).
  useLayoutEffect(() => {
    setPictureLightColor(theme.spotColor, theme.spotIntensity * SPOT_INTENSITY_SCALE);
  }, [theme.spotColor, theme.spotIntensity]);

  // Daylight through the windows (windowLight.ts), coloured by the view outside. Always written — a room
  // without windows clears the previous room's.
  const panoramaId = exhibition.outdoor?.panoramaId ?? DEFAULT_OUTDOOR_PANORAMA.id;
  const panoramaRotation = exhibition.outdoor?.rotationY ?? 0;
  const daylight = useMemo(() => {
    const windows = windowLightsFor(layout.windows ?? [], panoramaId, panoramaRotation);
    // Sun patches through the same windows, from the panorama's sun (none when overcast).
    const sun = sunSetupFor(layout.windows ?? [], panoramaId, panoramaRotation, layout.skylight, layout.glassFront);
    // The patches' floor bounce rides in the same area-light arrays, after the windows (daylightBounce.ts).
    // Same order as the sun's windows, which start with the skylight and the glass front.
    const overhead = [
      ...(skylight ? [skylight.light] : []),
      ...(layout.glassFront ? [glassFrontLight(layout.glassFront, panoramaId, panoramaRotation)] : []),
    ];
    const sunFirst = [...overhead, ...windows];
    const bounce = sunBounceLights(sunFirst, sun, layout, linearAlbedo(theme.floorColor));
    const fill = daylightFill(sunFirst, sun, layout);
    // The skylight first, so a room full of windows can't push it out of the array.
    return { areaLights: [...sunFirst, ...bounce], sun, fill: new THREE.Color(...fill) };
  }, [layout, skylight, panoramaId, panoramaRotation, theme.floorColor]);
  useLayoutEffect(() => {
    setWindowLights(daylight.areaLights);
    setSunLight(daylight.sun);
  }, [daylight]);

  // Paintings throw sun shadows on their wall (sunOccluders.ts; furniture registers its own in
  // FurnitureInstances.tsx). Packed after the furniture, and only those the sun can reach.
  const fixtureDiscs = useMemo(
    () =>
      layout.ceilingFixturesHidden
        ? []
        : layout.ceilingSpots.map(([x, y, z]): StaticInstance => ({ position: [x, y + 0.05, z] })),
    [layout.ceilingSpots, layout.ceilingFixturesHidden]
  );

  // Free-standing walls: shadows in the bakes (partitionLight.ts), and first in line for the sun's.
  useLayoutEffect(() => {
    const partitions = layout.partitions ?? [];
    setPartitions(partitions);
    if (!partitions.length) return;
    setSunOccluderSource(
      "partitions",
      partitions.map((p) => ({
        center: [p.x, p.height / 2, p.z],
        half: p.axis === "x" ? [p.length / 2, p.height / 2, PARTITION_THICKNESS / 2] : [PARTITION_THICKNESS / 2, p.height / 2, p.length / 2],
        rotationY: 0,
      })),
      -1
    );
    return () => removeSunOccluderSource("partitions");
  }, [layout.partitions]);

  const { artworks } = useWallLabels();
  useLayoutEffect(() => {
    const wallGap = WALL_CLEARANCE - WALL_THICKNESS / 2;
    const occluders = artworks.map((a) => {
      const border = a.frame ? 2 * FRAME_BORDER : 0;
      return artworkOccluder(a.position, a.rotationY, a.height * a.aspect + border, a.height + border, wallGap, a.frame ? 0 : canvasZ(a));
    });
    setSunOccluderSource("artworks", occluders, 1);
    return () => removeSunOccluderSource("artworks");
  }, [artworks]);

  return (
    <>
      {/* Room's own default lighting — the only real three.js lights in the room (the picture lamps aren't any) */}
      <ambientLight color={theme.ambientColor} intensity={theme.ambientIntensity * ROOM_FILL_SCALE} />
      <hemisphereLight
        args={[theme.hemisphereSkyColor, theme.hemisphereGroundColor, HEMISPHERE_INTENSITY * ROOM_FILL_SCALE]}
      />
      {/* Daylight inter-reflected around the room (split-flux estimate, daylightBounce.ts) — zero without windows. */}
      {daylight.fill.r + daylight.fill.g + daylight.fill.b > 0 && <ambientLight color={daylight.fill} intensity={1} />}

      {/* Emissive fixture discs — the visible source of the analytic ceiling light (ceilingLight.ts). One
          instanced draw call for the whole ceiling (was one mesh + one geometry per fixture). */}
      <StaticInstances geometry={FIXTURE_DISC_GEOMETRY} material={getCeilingFixtureMaterial(theme.spotColor)} instances={fixtureDiscs} />
      {/* Hidden fixtures (template checkbox off) still light the room through ceilingLight.ts — only not drawn. */}
      {!layout.ceilingFixturesHidden && <CeilingPanels panels={layout.ceilingPanels} color={theme.spotColor} />}
    </>
  );
}
