// Free-standing walls inside a room (sergi-premium-salonlar.md Adım 5): a white board in a steel frame, works
// on both faces.
//
// A partition is an ordinary WallSegment in RoomLayout.walls, so collisions, routing, clicking, labels, floor
// contact shadows and the light bakes all know it. What's special is here: fitting it into the room, its two
// hanging runs, and its frame. Its shadows are partitionLight.ts (lamps, skylight) and sunOccluders.ts (sun).
//
// Pure; tested in partitions.test.ts.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BRUSHED_TILE } from "./brushedMetal";
import { SweepBuilder, arc, type Profile } from "./profileSweep";
import type { FloorRect } from "./balcony";
import type { ColliderBox, WallRunGeometry, WallSegment } from "./galleryLayout";

export interface PartitionSpec {
  /** Unique within the room; its faces are the wall runs `partition:<id>@a` and `@b`. */
  id: string;
  /** Centre on the floor plan (room-local metres). */
  x: number;
  z: number;
  /** The direction it runs in. */
  axis: "x" | "z";
  length: number;
  height: number;
  /** Board colour; default white. */
  color?: string;
}

export type Partition = Required<PartitionSpec>;

export const MAX_PARTITIONS = 8;
export const PARTITION_THICKNESS = 0.16;
export const PARTITION_COLOR = "#eceae6";
export const PARTITION_FRAME_COLOR = "#8a8c90";
export const PARTITION_LENGTH_MIN = 1;
export const PARTITION_HEIGHT_MIN = 1.8;
/** Passage kept between a partition's ends/faces and the room's walls (m). */
export const PARTITION_PASSAGE = 1;
/** Air kept under the ceiling: it reads as a free-standing board, not as a room divider. */
const CEILING_GAP = 0.4;
const FRAME_WIDTH = 0.05;
/** The frame stands this far proud of the board's faces. */
const FRAME_PROUD = 0.015;
const ID_PREFIX = "partition:";

export const isPartitionWall = (wallId: string) => wallId.startsWith(ID_PREFIX);

/** Footprint as an axis-aligned box, grown by `by`. */
function footprint(p: Partition, by = 0): ColliderBox {
  const hx = (p.axis === "x" ? p.length : PARTITION_THICKNESS) / 2 + by;
  const hz = (p.axis === "x" ? PARTITION_THICKNESS : p.length) / 2 + by;
  return { minX: p.x - hx, maxX: p.x + hx, minZ: p.z - hz, maxZ: p.z + hz };
}

const overlap = (a: ColliderBox, b: ColliderBox) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;

/**
 * Fits partitions into the room: sizes clamped, positions pulled in so a visitor can always walk around, and any
 * that would stand on an earlier one or on the entrance point dropped.
 */
export function resolvePartitions(specs: readonly PartitionSpec[], inner: FloorRect, wallHeight: number, spawn: [number, number]): Partition[] {
  const out: Partition[] = [];
  const clamp = (v: number, lo: number, hi: number) => Math.max(Math.min(v, hi), lo);
  for (const s of specs) {
    if (out.length >= MAX_PARTITIONS) break;
    const run = s.axis === "x" ? inner.maxX - inner.minX : inner.maxZ - inner.minZ;
    const across = s.axis === "x" ? inner.maxZ - inner.minZ : inner.maxX - inner.minX;
    const maxLength = run - 2 * PARTITION_PASSAGE;
    const maxHeight = wallHeight - CEILING_GAP;
    if (maxLength < PARTITION_LENGTH_MIN || maxHeight < PARTITION_HEIGHT_MIN || across < 2 * PARTITION_PASSAGE + PARTITION_THICKNESS) continue;
    const fitted: Partition = {
      ...s,
      color: s.color ?? PARTITION_COLOR,
      length: clamp(s.length, PARTITION_LENGTH_MIN, maxLength),
      height: clamp(s.height, PARTITION_HEIGHT_MIN, maxHeight),
    };
    const box = footprint(fitted, PARTITION_PASSAGE);
    fitted.x = clamp(s.x, inner.minX + (box.maxX - box.minX) / 2, inner.maxX - (box.maxX - box.minX) / 2);
    fitted.z = clamp(s.z, inner.minZ + (box.maxZ - box.minZ) / 2, inner.maxZ - (box.maxZ - box.minZ) / 2);
    const near = footprint(fitted, 0.5);
    if (spawn[0] > near.minX && spawn[0] < near.maxX && spawn[1] > near.minZ && spawn[1] < near.maxZ) continue;
    if (out.some((p) => overlap(footprint(p), footprint(fitted)))) continue;
    out.push(fitted);
  }
  return out;
}

export function partitionWall(p: Partition): WallSegment {
  return {
    id: `${ID_PREFIX}${p.id}`,
    position: [p.x, p.height / 2, p.z],
    size: p.axis === "x" ? [p.length, p.height, PARTITION_THICKNESS] : [PARTITION_THICKNESS, p.height, p.length],
  };
}

export interface PartitionRun extends WallRunGeometry {
  id: string;
  partition: Partition;
}

/**
 * The two hanging runs of a partition: `@a` faces +z / +x, `@b` the other way. `fixed` is where the centre line of
 * a room wall with the same face would be, because placeArtworksAlongWall() measures from that.
 */
export function partitionRuns(p: Partition, wallThickness: number): PartitionRun[] {
  const centre = p.axis === "x" ? p.z : p.x;
  const along = p.axis === "x" ? p.x : p.z;
  const half = p.length / 2 - FRAME_WIDTH;
  return ([1, -1] as const).map((side) => ({
    id: `${ID_PREFIX}${p.id}@${side === 1 ? "a" : "b"}`,
    partition: p,
    orientation: p.axis === "x" ? "horizontal" : "vertical",
    start: along - half,
    end: along + half,
    fixed: centre + side * (PARTITION_THICKNESS / 2 - wallThickness / 2),
    outward: side === 1 ? -1 : 1,
  }));
}

/**
 * The frame's cross-section: r outward from its inner edge, z from the board's middle. From the board outward: a dark
 * shadow gap, a low inner bead, a hairline groove, then the face with rounded edges — each catches its own line of
 * light, where a plain box showed two flat tones (user feedback 2026-12-18). Same on both sides.
 */
export function frameProfile(): Profile {
  const board = PARTITION_THICKNESS / 2;
  const bead = board + 0.008;
  const face = board + FRAME_PROUD;
  const round = 0.007;
  const front: Profile = [
    [0, board + 0.001, 0.1],
    [0.005, board + 0.001, 0.35],
    [0.005, bead - 0.002],
    [0.007, bead],
    [0.015, bead, 0.3],
    [0.015, bead - 0.003, 0.2],
    [0.018, bead - 0.003, 0.45],
    [0.018, face - 0.003],
    [0.021, face],
    [FRAME_WIDTH - round, face],
    ...arc(FRAME_WIDTH - round, face - round, round, Math.PI / 2, 0, 5),
  ];
  // Mirrored, each shade moves to the point its segment now starts at.
  const back = [...front].reverse().map(([r, z], i, all): Profile[number] => [r, -z, all[i + 1]?.[2] ?? 1]);
  return [...front, ...back];
}

/** Steel frames of all partitions, mitred at the corners — one geometry, UVs along the grain (brushedMetal.ts). */
export function buildPartitionFrames(partitions: readonly Partition[]): THREE.BufferGeometry | null {
  if (!partitions.length) return null;
  const profile = frameProfile();
  const white = new THREE.Color(1, 1, 1);
  const parts = partitions.map((p) => {
    const top = p.height + FRAME_PROUD;
    const b = new SweepBuilder();
    b.sweepRect(0, top / 2, p.length / 2 + FRAME_PROUD - FRAME_WIDTH, top / 2 - FRAME_WIDTH, profile, white);
    const g = b.toGeometry();
    // sweepRect emits its four sides in turn: right, top, left, bottom. The grain runs along each.
    const pos = g.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const upright = Math.floor((i / pos.count) * 4) % 2 === 0;
      const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
      uv[i * 2] = ((upright ? x : y) + z) / BRUSHED_TILE[0];
      uv[i * 2 + 1] = (upright ? y : x) / BRUSHED_TILE[1];
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    if (p.axis === "z") g.rotateY(Math.PI / 2);
    return g.translate(p.x, 0, p.z);
  });
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return merged;
}
