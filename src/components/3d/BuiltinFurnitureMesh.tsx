import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useTexture } from "@react-three/drei";
import { buildBuiltinParts, parseBuiltin, type BuiltinMaterial, type BuiltinPiece } from "./builtinFurniture";
import { applyCeilingLight } from "./ceilingLight";
import { FurnitureParts, type FurniturePlacementTransform } from "./FurnitureInstances";

const SURFACES: Record<BuiltinMaterial, { texture: string; color: [number, number, number]; roughness: number; linear?: boolean }> = {
  // The marble scan is near mirror-smooth; a honed finish keeps its reflections calm.
  marble: { texture: "Marble016", color: [0.8, 0.8, 0.8], roughness: 1.9 },
  // Read the way the room's floor reads its scans (no sRGB decode), so the deck matches a floor of the same parquet.
  oak: { texture: "WoodFloor051", color: [1, 1, 1], roughness: 1, linear: true },
  // Dark warm concrete, a platform deck that stands apart from a light parquet floor.
  concrete: { texture: "Concrete033", color: [1.2, 1.2, 1.2], roughness: 1 },
  // The scan is nearly black; lifted to walnut (linear multipliers).
  walnut: { texture: "Wood051", color: [3.1, 2.35, 1.8], roughness: 1 },
};
const materialsOf = ({ kind, deck }: BuiltinPiece): BuiltinMaterial[] =>
  kind === "bench" ? ["walnut"] : deck === "marble" ? ["marble"] : ["marble", deck];

/** A piece made in code (builtinFurniture.ts), however many times it's placed: one draw call per material. */
export default function BuiltinFurniture({ url, placements }: { url: string; placements: FurniturePlacementTransform[] }) {
  const piece = useMemo(() => parseBuiltin(url), [url]);
  return piece && <Piece id={url} piece={piece} placements={placements} />;
}

function Piece({ id, piece, placements }: { id: string; piece: BuiltinPiece; placements: FurniturePlacementTransform[] }) {
  const names = useMemo(() => materialsOf(piece), [piece]);
  const maps = useTexture(names.flatMap((n) => ["color", "roughness", "normal"].map((m) => `/textures/${SURFACES[n].texture}/${m}.jpg`)));
  // useTexture returns a fresh array per render; the textures themselves are cached.
  const materials = useMemo(
    () =>
      new Map(
        names.map((name, i) => {
          const { color, roughness, linear } = SURFACES[name];
          // Clones (same image, same GPU upload): the room's floor sets its own repeat on the originals.
          const [map, roughnessMap, normalMap] = maps.slice(i * 3, i * 3 + 3).map((t) => {
            const own = t.clone();
            own.wrapS = own.wrapT = THREE.RepeatWrapping;
            own.repeat.set(1, 1);
            own.anisotropy = 4;
            own.needsUpdate = true;
            return own;
          });
          if (!linear) map.colorSpace = THREE.SRGBColorSpace;
          const material = new THREE.MeshStandardMaterial({ map, roughnessMap, normalMap, roughness, metalness: 0 });
          material.color.setRGB(...color);
          applyCeilingLight(material);
          return [name, material] as const;
        })
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [names, ...maps]
  );
  useEffect(
    () => () => {
      for (const m of materials.values()) {
        for (const t of [m.map, m.roughnessMap, m.normalMap]) t?.dispose();
        m.dispose();
      }
    },
    [materials]
  );
  const geometries = useMemo(() => buildBuiltinParts(piece), [piece]);
  useEffect(() => () => geometries.forEach((p) => p.geometry.dispose()), [geometries]);
  const parts = useMemo(() => geometries.map((p) => ({ geometry: p.geometry, material: materials.get(p.material)! })), [geometries, materials]);
  return <FurnitureParts id={id} parts={parts} placements={placements} />;
}
