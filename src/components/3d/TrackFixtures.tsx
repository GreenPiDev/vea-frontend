import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { Artwork } from "./artworks";
import { useExhibition } from "./ExhibitionContext";
import StaticInstances from "./StaticInstances";
import { SPOT_LENGTH, trackInstances, type ArtworkLighting } from "./trackLight";

// Shared by every room, never disposed.
const BOX_GEOMETRY = new THREE.BoxGeometry(1, 1, 1);
/** Where the lens sits inside the spot's rim (m). */
const LENS_RECESS = 0.02;
// Spot body turned around its axis: rim and recess at the lens end (y = 0), slightly tapered to the back.
const SPOT_GEOMETRY = new THREE.LatheGeometry(
  [
    [0.04, LENS_RECESS],
    [0.046, 0],
    [0.052, 0],
    [0.052, 0.045],
    [0.047, 0.055],
    [0.043, SPOT_LENGTH - 0.01],
    [0.036, SPOT_LENGTH],
    [0, SPOT_LENGTH],
  ].map(([r, y]) => new THREE.Vector2(r, y)),
  16
);
const LENS_GEOMETRY = new THREE.CircleGeometry(0.041, 16).rotateX(Math.PI / 2).translate(0, LENS_RECESS, 0);

const metal = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide });
const MATERIALS = { black: metal("#17171a"), white: metal("#e4e2de") };

/** Rails and spots over the paintings (trackLight.ts): three instanced draw calls, whatever their number. */
export default function TrackFixtures({ artworks, lighting }: { artworks: Artwork[]; lighting: ArtworkLighting }) {
  const { layout, exhibition } = useExhibition();
  const { boxes, spots } = useMemo(() => trackInstances(artworks, lighting, layout), [artworks, lighting, layout]);
  const { spotColor } = exhibition.theme;
  const lens = useMemo(() => {
    const m = new THREE.MeshBasicMaterial();
    // Above the bloom threshold, so the lens reads as lit from across the room (like the lamps' LED strips).
    m.color.set(spotColor).multiplyScalar(3);
    return m;
  }, [spotColor]);
  useEffect(() => () => lens.dispose(), [lens]);
  const material = MATERIALS[lighting.color ?? "black"];
  return (
    <>
      <StaticInstances geometry={BOX_GEOMETRY} material={material} instances={boxes} />
      <StaticInstances geometry={SPOT_GEOMETRY} material={material} instances={spots} />
      <StaticInstances geometry={LENS_GEOMETRY} material={lens} instances={spots} />
    </>
  );
}
