import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useTexture } from "@react-three/drei";
import { isTouchPrimaryDevice } from "../../lib/navigationMode";
import { useExhibition } from "./ExhibitionContext";
import { linearAlbedo } from "./daylightBounce";
import { createGlassMaterial } from "./glassMaterial";
import type { Skylight } from "./skylight";
import { buildSkylightGeometry, buildSkylightGlassGeometry } from "./skylightGeometry";
import type { SkylightLighting } from "./skylightLight";
import { CEILING_TEXTURES, DEFAULT_CEILING_TEXTURE, findTexture } from "./surfaceTextures";
import { useSkylightLighting } from "./useSkylightLighting";
import { createVaultMaterial } from "./vaultMaterial";
import { GLASS_ABSORPTION } from "./windowGeometry";

// Shared, never disposed.
const GLASS_MATERIAL = createGlassMaterial(GLASS_ABSORPTION);

/** Everything above the low ceiling band: vault, lattice and glass (skylight.ts). Nothing without a skylight. */
export default function SkylightVault() {
  const { layout } = useExhibition();
  const lighting = useSkylightLighting();
  return layout.skylight && lighting ? <Vault skylight={layout.skylight} lighting={lighting} /> : null;
}

function Vault({ skylight, lighting }: { skylight: Skylight; lighting: SkylightLighting }) {
  const { ceilingColor, ceilingTextureId } = useExhibition().exhibition.theme;
  const chosen = findTexture(CEILING_TEXTURES, ceilingTextureId);
  const { map, normalMap, tileSize } = chosen ?? DEFAULT_CEILING_TEXTURE;
  const [scan, relief] = useTexture([map, normalMap]);
  const ownTone = chosen !== null;
  // Own clones (same image, one GPU upload): the ceiling band sets its repeat on the originals.
  const { material, textures } = useMemo(() => {
    const textures = [scan, relief].map((t) => {
      const own = t.clone();
      own.wrapS = own.wrapT = THREE.RepeatWrapping;
      own.repeat.set(1, 1);
      own.anisotropy = isTouchPrimaryDevice() ? 2 : 8;
      own.needsUpdate = true;
      return own;
    });
    return { material: createVaultMaterial(textures[0], textures[1], ownTone), textures };
  }, [scan, relief, ownTone]);
  useEffect(
    () => () => {
      material.dispose();
      for (const t of textures) t.dispose();
    },
    [material, textures]
  );
  const geometry = useMemo(
    // A chosen scan brings its own colour; the theme's only tints the neutral one (as on the band, GalleryRoom).
    () => buildSkylightGeometry(skylight, lighting, ownTone ? [1, 1, 1] : linearAlbedo(ceilingColor), tileSize),
    [skylight, lighting, ceilingColor, ownTone, tileSize]
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  const glass = useMemo(() => (skylight.glass === "sky" ? buildSkylightGlassGeometry(skylight) : null), [skylight]);
  useEffect(() => () => glass?.dispose(), [glass]);

  // Not clickable: floor/artwork picking never stops at the ceiling.
  return (
    <>
      <mesh geometry={geometry} material={material} matrixAutoUpdate={false} raycast={() => null} />
      {glass && <mesh geometry={glass} material={GLASS_MATERIAL} matrixAutoUpdate={false} raycast={() => null} />}
    </>
  );
}
