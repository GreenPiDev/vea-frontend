import { useEffect, useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useTexture } from "@react-three/drei";
import { applyCeilingLight } from "./ceilingLight";
import { useExhibition } from "./ExhibitionContext";
import { RAILING_GLASS_ABSORPTION, balustradeGeometry } from "./glassBalustrade";
import { TERRACE, glassFrontLight, glassPlane, terraceRailings, type GlassFront } from "./glassFront";
import { TERRACE_Y, buildGlassFrontExterior, buildGlassFrontPane, buildGlassFrontPier, buildGlassFrontSteel, buildTerrace } from "./glassFrontGeometry";
import type { Facade } from "./balcony";
import { createGlassMaterial } from "./glassMaterial";
import { applyOutdoorLight, outdoorLightFor, setOutdoorLight, type SpillLight } from "./outdoorLight";
import { findOutdoorPanorama } from "./outdoorPanoramas";
import { FLOOR_TEXTURES, WALL_TEXTURES, findTexture, type SurfaceTexture } from "./surfaceTextures";
import { GLASS_ABSORPTION } from "./windowGeometry";

const PAVING = findTexture(FLOOR_TEXTURES, "PavingStones142")!;
const CONCRETE = findTexture(WALL_TEXTURES, "Concrete014")!;
/** Warm light grey of fair-faced concrete, over the blue-grey scan. */
const CONCRETE_TINT = "#e3dccf";

function useOwnMaps(texture: SurfaceTexture) {
  const [a, b, c] = useTexture([texture.map, texture.roughnessMap, texture.normalMap]);
  // Own clones (same image, one GPU upload): the room may tile the originals.
  const maps = useMemo(() => {
    const own = [a, b, c].map((t) => {
      const copy = t.clone();
      copy.wrapS = copy.wrapT = THREE.RepeatWrapping;
      copy.repeat.set(1, 1);
      copy.anisotropy = 4;
      copy.needsUpdate = true;
      return copy;
    });
    return { map: own[0], roughnessMap: own[1], normalMap: own[2] };
  }, [a, b, c]);
  useEffect(() => () => Object.values(maps).forEach((m) => m.dispose()), [maps]);
  return maps;
}

/** The building as the terrace's sun shadow sees it: an upright wall on the wall line (outdoorLight.ts). */
function facadeOf(f: GlassFront): Facade {
  const alongX = f.along[0] !== 0;
  const middle = alongX ? f.centre[0] : f.centre[1];
  const half = f.half + TERRACE.beyond + 0.5;
  return {
    wallId: f.wallId,
    axis: alongX ? "x" : "z",
    normal: f.out,
    plane: alongX ? f.centre[1] : f.centre[0],
    start: middle - half,
    end: middle + half,
    height: f.height,
  };
}

/** The lit room shining out onto the terrace. */
function spillOf(f: GlassFront): SpillLight {
  const { corners } = glassFrontLight(f, "", 0);
  // Same polygon seen from the other side.
  return { corners: [corners[0], corners[3], corners[2], corners[1]], normal: glassPlane(f).normal.clone().negate() };
}

/**
 * The leaning glass front's structure and the terrace beyond it, reached through its open door (glassFront.ts). The room-side surfaces it stretches —
 * ceiling and side walls — are drawn with the room, in GalleryRoom.
 */
export default function GlassFrontScene({ front }: { front: GlassFront }) {
  const { exhibition, layout } = useExhibition();
  const panorama = findOutdoorPanorama(exhibition.outdoor?.panoramaId);
  const rotationY = exhibition.outdoor?.rotationY ?? 0;
  const hasBalcony = Boolean(layout.windows?.some((w) => w.balcony));
  useLayoutEffect(() => {
    // A balcony elsewhere in the room sets the same light itself, with its facades.
    if (!hasBalcony) setOutdoorLight(outdoorLightFor(panorama.id, rotationY, panorama.intensity, [facadeOf(front)], [spillOf(front)]));
  }, [panorama, rotationY, hasBalcony, front]);

  const paving = useOwnMaps(PAVING);
  const concrete = useOwnMaps(CONCRETE);
  const sky = useTexture(panorama.url);

  const built = useMemo(() => {
    const steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 });
    const pier = new THREE.MeshStandardMaterial({ ...concrete, color: CONCRETE_TINT, roughness: 1, normalScale: new THREE.Vector2(...CONCRETE.normalScale) });
    applyCeilingLight(steel);
    applyCeilingLight(pier);
    const terrace = new THREE.MeshStandardMaterial({ ...paving, roughness: 1, normalScale: new THREE.Vector2(...PAVING.normalScale) });
    const rail = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0 });
    const exterior = new THREE.MeshStandardMaterial({ ...concrete, color: CONCRETE_TINT, roughness: 1, normalScale: new THREE.Vector2(...CONCRETE.normalScale) });
    applyOutdoorLight(exterior);
    applyOutdoorLight(terrace);
    applyOutdoorLight(rail);
    const pane = createGlassMaterial(GLASS_ABSORPTION);
    // Seen from the terrace too.
    pane.side = THREE.DoubleSide;
    const railGlass = createGlassMaterial(RAILING_GLASS_ABSORPTION);
    sky.mapping = THREE.EquirectangularReflectionMapping;
    sky.colorSpace = THREE.SRGBColorSpace;
    for (const m of [rail, railGlass]) {
      m.envMap = sky;
      m.envMapRotation.set(0, rotationY, 0);
      m.envMapIntensity = panorama.intensity;
    }
    const balustrade = balustradeGeometry(terraceRailings(front), { baseY: TERRACE_Y });
    return [
      { key: "steel", geometry: buildGlassFrontSteel(front), material: steel, renderOrder: 0 },
      { key: "pier", geometry: buildGlassFrontPier(front, CONCRETE.tileSize), material: pier, renderOrder: 0 },
      { key: "exterior", geometry: buildGlassFrontExterior(front, CONCRETE.tileSize), material: exterior, renderOrder: 0 },
      { key: "terrace", geometry: buildTerrace(front, PAVING.tileSize), material: terrace, renderOrder: 0 },
      { key: "rail", geometry: balustrade?.solid ?? null, material: rail, renderOrder: 0 },
      // Farther glass first.
      { key: "railGlass", geometry: balustrade?.glass ?? null, material: railGlass, renderOrder: 1 },
      { key: "pane", geometry: buildGlassFrontPane(front), material: pane, renderOrder: 2 },
    ];
  }, [front, concrete, paving, sky, rotationY, panorama.intensity]);
  useEffect(
    () => () => {
      for (const b of built) {
        b.geometry?.dispose();
        b.material.dispose();
      }
    },
    [built]
  );

  return (
    <group>
      {built.map((b) =>
        b.geometry ? <mesh key={b.key} geometry={b.geometry} material={b.material} renderOrder={b.renderOrder} raycast={() => null} /> : null
      )}
    </group>
  );
}
