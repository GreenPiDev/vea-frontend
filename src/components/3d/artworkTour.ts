import type { WallSegment } from "./galleryLayout";
import { isPartitionWall } from "./partitions";

// Visiting order of a room's artworks for the action bar's first / previous / next buttons and the thumbnail
// rail. User decision (2026-12-14): stand at the spawn point facing into the room, turn to the wall on your
// left — the tour starts with the leftmost work on it (the end nearest the entrance side) and runs along the
// walls keeping them on your left: left wall → far wall → right wall → the wall behind the spawn.
//
// Done as a sweep around the spawn point rather than by wall ids, so it works the same for template rooms,
// drawn (L-shaped) rooms and free-standing partitions. The sweep starts at the left wall's rear end: works on
// the back wall that sit just behind-left of the spawn come last, not first. Mezzanine works follow the
// ground floor (gliding up and down the stair between every step would be tiresome).

export interface TourArtwork {
  position: [number, number, number];
  floorY?: number;
}

/** Spawn yaw → forward and right unit vectors on the floor (yaw 0 faces −Z, Three.js's camera convention). */
function spawnFrame(yaw: number) {
  const forward: [number, number] = [-Math.sin(yaw), -Math.cos(yaw)];
  const right: [number, number] = [-forward[1], forward[0]];
  return { forward, right };
}

/** Distance along the ray (x, z) + t·(dx, dz) to the wall box's footprint, or null if it misses. */
function rayHitsWall(x: number, z: number, dx: number, dz: number, wall: WallSegment): number | null {
  const [cx, , cz] = wall.position;
  const [w, , d] = wall.size;
  let tMin = 0;
  let tMax = Infinity;
  for (const [o, dir, lo, hi] of [
    [x, dx, cx - w / 2, cx + w / 2],
    [z, dz, cz - d / 2, cz + d / 2],
  ] as const) {
    if (Math.abs(dir) < 1e-9) {
      if (o < lo || o > hi) return null;
      continue;
    }
    const a = (lo - o) / dir;
    const b = (hi - o) / dir;
    tMin = Math.max(tMin, Math.min(a, b));
    tMax = Math.min(tMax, Math.max(a, b));
    if (tMin > tMax) return null;
  }
  return tMin;
}

/**
 * Angle (radians, in the spawn's frame: 0 = forward, +π/2 = right, −π/2 = left, ±π = behind) where the tour
 * starts: towards the rear end of the wall on the visitor's left. Falls back to behind-left when no wall is
 * hit on the left (e.g. an open side).
 */
export function tourStartAngle(spawn: [number, number], yaw: number, walls: WallSegment[]): number {
  const { forward, right } = spawnFrame(yaw);
  const left: [number, number] = [-right[0], -right[1]];
  let nearest: WallSegment | null = null;
  let nearestT = Infinity;
  for (const wall of walls) {
    if (isPartitionWall(wall.id)) continue; // the tour starts at the room's own left wall
    const t = rayHitsWall(spawn[0], spawn[1], left[0], left[1], wall);
    if (t !== null && t < nearestT) {
      nearestT = t;
      nearest = wall;
    }
  }
  if (!nearest) return (-3 * Math.PI) / 4;
  // The wall footprint's corner furthest behind the spawn, on its room-facing side.
  const [cx, , cz] = nearest.position;
  const [w, , d] = nearest.size;
  let best: [number, number] | null = null;
  let bestAlong = Infinity;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = cx + (sx * w) / 2 - spawn[0];
      const pz = cz + (sz * d) / 2 - spawn[1];
      const along = px * forward[0] + pz * forward[1];
      const side = px * right[0] + pz * right[1];
      // Room-facing side = the corners nearer the spawn sideways (less negative "side").
      if (along < bestAlong - 1e-6 || (Math.abs(along - bestAlong) <= 1e-6 && best && side > best[1])) {
        bestAlong = along;
        best = [along, side];
      }
    }
  }
  const [u, v] = best!;
  // Never start in front of straight-left: a wall reaching behind the spawn only moves the start backwards.
  return Math.min(Math.atan2(v, u), -Math.PI / 2);
}

/** The artworks in visiting order (see the file comment). Returns a new array; the input is left untouched. */
export function orderArtworkTour<T extends TourArtwork>(
  artworks: readonly T[],
  spawn: [number, number],
  yaw: number,
  walls: WallSegment[]
): T[] {
  const { forward, right } = spawnFrame(yaw);
  const start = tourStartAngle(spawn, yaw, walls) - 1e-3;
  const keyed = artworks.map((artwork) => {
    const dx = artwork.position[0] - spawn[0];
    const dz = artwork.position[2] - spawn[1];
    const angle = Math.atan2(dx * right[0] + dz * right[1], dx * forward[0] + dz * forward[1]);
    const sweep = (((angle - start) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    return { artwork, level: artwork.floorY ? 1 : 0, sweep, dist: Math.hypot(dx, dz) };
  });
  keyed.sort((a, b) => a.level - b.level || a.sweep - b.sweep || a.dist - b.dist);
  return keyed.map((k) => k.artwork);
}
