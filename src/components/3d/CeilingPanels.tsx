import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { buildCeilingPanelGeometry } from "./ceilingPanelGeometry";
import type { CeilingPanel } from "./galleryLayout";
import { CEILING_PANEL_EMISSIVE_INTENSITY } from "./sceneLighting";

// Dark anodised aluminium rim. Shared, never disposed.
const HOUSING_MATERIAL = new THREE.MeshStandardMaterial({ color: "#4a4a4d", metalness: 0.6, roughness: 0.45 });

const diffuserMaterialCache = new Map<string, THREE.MeshBasicMaterial>();
/** Unlit (the face *is* the light): theme colour above display white in the middle, so only that part blooms. */
function getDiffuserMaterial(spotColor: string) {
  let material = diffuserMaterialCache.get(spotColor);
  if (!material) {
    material = new THREE.MeshBasicMaterial({ vertexColors: true });
    material.color.set(spotColor).multiplyScalar(CEILING_PANEL_EMISSIVE_INTENSITY);
    diffuserMaterialCache.set(spotColor, material);
  }
  return material;
}

/** The room's rectangular ceiling light panels (see ceilingPanelGeometry.ts) — their light is ceilingLight.ts's. */
export default function CeilingPanels({ panels, color }: { panels: readonly CeilingPanel[] | undefined; color: string }) {
  const geometry = useMemo(() => buildCeilingPanelGeometry(panels ?? []), [panels]);
  useEffect(
    () => () => {
      geometry?.housing.dispose();
      geometry?.diffuser.dispose();
    },
    [geometry]
  );

  if (!geometry) return null;
  // Not clickable: floor/artwork picking must never stop at a ceiling fixture.
  return (
    <>
      <mesh geometry={geometry.housing} material={HOUSING_MATERIAL} matrixAutoUpdate={false} raycast={() => null} />
      <mesh geometry={geometry.diffuser} material={getDiffuserMaterial(color)} matrixAutoUpdate={false} raycast={() => null} />
    </>
  );
}
