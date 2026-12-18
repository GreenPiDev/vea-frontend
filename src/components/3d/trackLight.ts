// Track spotlights over the paintings (sergi-premium-salonlar.md Adım 4) — the alternative to the swing-arm
// picture lamps. Only *where the light comes from* changes: one spot per painting on a rail parallel to its wall.
// The light itself is still pictureLight.ts's designed window, so a canvas gets the same even exposure either
// way; a wider soft edge (TRACK_SPILL) leaves the halo a real spot makes on the wall around the work.
//
// Pure; tested in trackLight.test.ts. Meshes: TrackFixtures.tsx.

import * as THREE from "three";
import type { Artwork } from "./artworks";
import { canvasZ } from "./frameProfile";
import { WALL_THICKNESS, type RoomLayout } from "./galleryLayout";
import { pictureLightPlacement, type PictureLightPlacement } from "./pictureLight";
import type { StaticInstance } from "./instanceMatrices";

export interface ArtworkLighting {
  /** `pictureLamp` = a swing-arm lamp on each painting; `track` = rails on the ceiling; `pendantTrack` = rails hung from it. */
  type: "pictureLamp" | "track" | "pendantTrack";
  /** Rail and spot colour. */
  color?: "black" | "white";
}

/** Rail distance from the hanging plane (m): steep enough to keep the visitor's shadow and glare off the canvas. */
const TRACK_STANDOFF = 1.15;
const TRACK_STANDOFF_MIN = 0.5;
/** The rail keeps this far from a skylight's edge. */
const SOFFIT_EDGE = 0.25;
/** Lens below the rail (m). */
const HEAD_DROP = 0.2;
/** A pendant rail hangs around this height, but at least/most this far below the ceiling. */
const PENDANT_HEIGHT = 3.1;
const PENDANT_DROP = [0.35, 1.4] as const;
/** Soft edge of the light around the canvas (m); the picture lamps' is 0.3. */
export const TRACK_SPILL = 0.5;
const RAIL = { width: 0.035, height: 0.03 };
/** A rail goes at least this far past its outermost spot (m). */
const RAIL_OVERHANG = 0.12;
const ROD_SPACING = 2.5;
/** Length of the spot's body (TrackFixtures.tsx draws it from the lens back). */
export const SPOT_LENGTH = 0.17;

export interface TrackRig {
  /** Underside of the rail (m). */
  railY: number;
  standoff: number;
}

/** Whether this room really gets tracks — works under a mezzanine can't be lit from the ceiling above it. */
export function usesTrack(lighting: ArtworkLighting | undefined, layout: Pick<RoomLayout, "mezzanine">): boolean {
  return !!lighting && lighting.type !== "pictureLamp" && !layout.mezzanine;
}

export function trackRig(lighting: ArtworkLighting, layout: Pick<RoomLayout, "wallHeight" | "skylight">): TrackRig {
  const H = layout.wallHeight;
  const drop = lighting.type === "pendantTrack" ? THREE.MathUtils.clamp(H - PENDANT_HEIGHT, ...PENDANT_DROP) : 0;
  const room = layout.skylight ? layout.skylight.margin - SOFFIT_EDGE : Infinity;
  return { railY: H - drop - RAIL.height, standoff: Math.max(Math.min(TRACK_STANDOFF, room), TRACK_STANDOFF_MIN) };
}

const wallNormal = (a: Artwork) => new THREE.Vector3(Math.round(Math.sin(a.rotationY)), 0, Math.round(Math.cos(a.rotationY)));

/**
 * Whether this work is lit from a track rather than by its own picture lamp. Works on a free-standing wall always
 * have the lamp: there is no ceiling above them to carry a rail (user decision 2026-12-18, over arm-mounted spots).
 */
export function usesSpot(a: Artwork, lighting: ArtworkLighting | undefined, layout: Pick<RoomLayout, "mezzanine">): lighting is ArtworkLighting {
  return !a.partition && usesTrack(lighting, layout);
}

/** A painting's light from its spot: same window as a picture lamp's, emitted from the rail. */
export function trackLightPlacement(a: Artwork, rig: TrackRig): PictureLightPlacement {
  const normal = wallNormal(a);
  const top = a.position[1] + a.height / 2;
  // A very tall work can reach the rail's height: its spot still shines down on it.
  const y = Math.max(rig.railY - HEAD_DROP, top + 0.1);
  const position = new THREE.Vector3(...a.position).addScaledVector(normal, rig.standoff).setY(y);
  const topDepth = y - top;
  return {
    position,
    normal,
    standoff: rig.standoff - canvasZ(a),
    topDepth,
    bottomDepth: topDepth + a.height,
    halfWidth: (a.height * a.aspect) / 2,
    spill: TRACK_SPILL,
  };
}

/** Every painting's light in this room, whichever fixture it comes from. */
export function artworkLights(
  artworks: readonly Artwork[],
  lighting: ArtworkLighting | undefined,
  layout: Pick<RoomLayout, "wallHeight" | "skylight" | "mezzanine">
): PictureLightPlacement[] {
  return artworks.map((a) =>
    usesSpot(a, lighting, layout) ? trackLightPlacement(a, trackRig(lighting, layout)) : pictureLightPlacement(a, layout.wallHeight)
  );
}

export interface TrackInstances {
  /** Unit boxes: rails, spot mounts, pendant rods. */
  boxes: StaticInstance[];
  /** Spot bodies, lens end at the instance's origin, pointing along local −Y. */
  spots: StaticInstance[];
}

/** Rails along every wall with paintings, one spot per painting aimed at its centre. */
export function trackInstances(
  artworks: readonly Artwork[],
  lighting: ArtworkLighting,
  layout: Pick<RoomLayout, "wallHeight" | "skylight" | "room" | "floorCells">
): TrackInstances {
  const rig = trackRig(lighting, layout);
  const boxes: StaticInstance[] = [];
  const spots: StaticInstance[] = [];
  const rails = new Map<string, { alongX: boolean; at: number; min: number; max: number }>();
  for (const a of artworks) {
    const { position: p, normal } = trackLightPlacement(a, rig);
    const aim = new THREE.Vector3(...a.position).sub(p).normalize();
    spots.push({ position: [p.x, p.y, p.z], quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), aim) });
    // The mount drops straight from the rail to the middle of the spot's body.
    const body = p.clone().addScaledVector(aim, -SPOT_LENGTH / 2);
    const length = rig.railY - body.y;
    if (length > 0) boxes.push({ position: [body.x, body.y + length / 2, body.z], scale: [0.022, length, 0.022] });

    const alongX = normal.z !== 0;
    const at = alongX ? p.z : p.x;
    const along = alongX ? p.x : p.z;
    const bodyAt = alongX ? body.z : body.x;
    const key = `${alongX}|${normal.x + normal.z}|${at.toFixed(2)}`;
    const rail = rails.get(key) ?? { alongX, at: bodyAt, min: Infinity, max: -Infinity };
    rail.min = Math.min(rail.min, along - RAIL_OVERHANG);
    rail.max = Math.max(rail.max, along + RAIL_OVERHANG);
    rails.set(key, rail);
  }
  for (const rail of rails.values()) {
    let { min, max } = rail;
    const axis = rail.alongX ? 0 : 1;
    const half = layout.room.size[axis] / 2 - WALL_THICKNESS / 2 - rig.standoff;
    // A rectangle room's rails run the whole wall and end flush with the outer edge of the next wall's rail, so
    // two of them close a clean corner. A drawn room's cover their paintings only: its bounding box says nothing
    // about where a wall ends.
    if (!layout.floorCells) {
      const centre = layout.room.center[axis];
      const across = [...rails.values()].filter((r) => r.alongX !== rail.alongX).map((r) => r.at);
      const low = across.find((at) => at < centre);
      const high = across.find((at) => at > centre);
      min = Math.min(min, low !== undefined ? low - RAIL.width / 2 : centre - half);
      max = Math.max(max, high !== undefined ? high + RAIL.width / 2 : centre + half);
    }
    const length = max - min;
    const centre = (min + max) / 2;
    const place = (along: number, y: number): [number, number, number] => (rail.alongX ? [along, y, rail.at] : [rail.at, y, along]);
    boxes.push({
      position: place(centre, rig.railY + RAIL.height / 2),
      scale: rail.alongX ? [length, RAIL.height, RAIL.width] : [RAIL.width, RAIL.height, length],
    });
    const drop = layout.wallHeight - rig.railY - RAIL.height;
    if (drop > 0.01) {
      const n = Math.max(2, Math.round(length / ROD_SPACING) + 1);
      for (let i = 0; i < n; i++) {
        const along = min + 0.15 + ((length - 0.3) * i) / (n - 1);
        boxes.push({ position: place(along, layout.wallHeight - drop / 2), scale: [0.02, drop, 0.02] });
      }
    }
  }
  return { boxes, spots };
}
