// DEV ONLY (main.tsx mounts /dev/rooms/:id behind import.meta.env.DEV) — the ready-made rooms (3d/roomPresets.ts) hung
// with sample paintings, viewable without a backend. Never import from app code. Rooms: isiklik, lacivert, beyaz, cephe.
import type { Artwork } from "../components/3d/artworks";
import { adaptExhibitionTemplate, buildTemplateTheme, templateWallRuns } from "../components/3d/backendAdapter";
import type { Exhibition } from "../components/3d/exhibitions";
import { WALL_THICKNESS, placeArtworksAlongWall } from "../components/3d/galleryLayout";
import { partitionRuns } from "../components/3d/partitions";
import { ROOM_PRESETS } from "../components/3d/roomPresets";
import { paintSample } from "./sampleArt";

/** Works per wall: [aspect, height in m]. */
const HANG: Record<string, [number, number][]> = {
  north: [[1.4, 1.1], [0.72, 1.5], [1.4, 1.1]],
  west: [[1.3, 1.3], [0.6, 1.5]],
  east: [[0.85, 1.2], [0.7, 1.6]],
  south: [[1.6, 1.2], [1, 1.2]],
};
/** Faces of a free-standing wall: one large work in front, two small ones behind. */
const PARTITION_HANG: [number, number][][] = [[[0.8, 1.6]], [[0.8, 0.9], [0.8, 0.9]]];

export function buildDevRoom(id: string): Exhibition | null {
  const preset = ROOM_PRESETS.find((p) => p.id === id);
  if (!preset) return null;
  const { roomShape, wallHeight } = preset;
  const room = adaptExhibitionTemplate({
    ...preset,
    id: `dev-${id}`,
    organizationId: "",
    name: id,
    theme: buildTemplateTheme({
      ...preset,
      textureIds: { floor: preset.floorTextureId, wall: preset.wallTextureId, ceiling: preset.ceilingTextureId },
    }),
    createdAt: "",
  });
  const canvas = roomShape.look?.canvas;
  const runs = [
    ...templateWallRuns([roomShape.width, roomShape.depth])
      .filter((run) => run.id !== roomShape.glassFront?.wallId)
      .map((run) => ({ run, hang: HANG[run.id], height: wallHeight, partition: undefined })),
    ...(room.customLayout?.partitions ?? []).flatMap((p) =>
      partitionRuns(p, WALL_THICKNESS).map((run, side) => ({
        run,
        hang: PARTITION_HANG[side],
        height: p.height,
        partition: { top: p.height, from: run.start, to: run.end },
      }))
    ),
  ];
  const artworks = runs.flatMap(({ run, hang, height, partition }, wall) => {
    const items = hang.map(([aspect, h]) => ({ aspect, height: h, heightYOverride: 1.6 }));
    return placeArtworksAlongWall(run, height, items).map((placement, i): Artwork => {
      const seed = wall * 10 + i + 1;
      return {
        id: `${run.id}-${i}`,
        title: `Örnek ${seed}`,
        artist: "VEA",
        year: "2026",
        exhibitionId: id,
        image: paintSample(seed, items[i].aspect),
        aspect: items[i].aspect,
        frame: null,
        partition,
        stretcher: canvas,
        ...placement,
      };
    });
  });
  return { ...room, artworks };
}
