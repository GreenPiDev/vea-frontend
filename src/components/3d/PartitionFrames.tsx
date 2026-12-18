import { useEffect, useMemo } from "react";
import { createBrushedSteel } from "./brushedMetal";
import { applyCeilingLight } from "./ceilingLight";
import { useExhibition } from "./ExhibitionContext";
import { PARTITION_FRAME_COLOR, buildPartitionFrames } from "./partitions";

// Brushed steel, lit like the furniture. Shared, never disposed.
const FRAME_MATERIAL = createBrushedSteel(PARTITION_FRAME_COLOR);
applyCeilingLight(FRAME_MATERIAL);

/** Steel frames of the room's free-standing walls (one draw call); the boards are drawn by GalleryRoom. */
export default function PartitionFrames() {
  const { partitions } = useExhibition().layout;
  const geometry = useMemo(() => buildPartitionFrames(partitions ?? []), [partitions]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  return geometry && <mesh geometry={geometry} material={FRAME_MATERIAL} matrixAutoUpdate={false} raycast={() => null} />;
}
