// Pure geometry behind the click-to-go navigation mode (ClickNavigation.tsx renders/wires it, Player.tsx
// moves the camera). Kept free of React/R3F so it can be unit-tested like galleryLayout.ts.
//
// Everything works on the floor plane (x/z): walls are full height, so "can the visitor see this floor
// point" and "can they walk there in a straight line" both reduce to 2D segment-vs-box tests.

import { glassFrontBarriers } from "./glassFront";
import type { Artwork as ArtworkData } from "./artworks";
import { EYE_HEIGHT, PLAYER_RADIUS, type ColliderBox, type RoomLayout } from "./galleryLayout";
import { balconyGeometries, doorLeafColliders, railingColliders, solidWallBoxes } from "./balcony";
import { blockedBefore, type SolidBox } from "./mezzanine";

export interface FloorPoint {
  x: number;
  z: number;
}

/** Where to stand to look at a painting, and which way to face. */
export interface ArtworkViewpoint extends FloorPoint {
  artworkId: string;
  /** Floor marker centre — right at the foot of the painting, not at the standing spot (which is metres back). */
  marker: FloorPoint;
  /** Camera yaw (0 = facing -Z), same convention as RoomLayout.playerStartYaw. */
  yaw: number;
  /** Camera pitch (positive = looking up). */
  pitch: number;
  /** Walking level of the standing spot and the floor height the marker lies on (levels.ts; 0 when unset). */
  level?: number;
  floorY?: number;
}

/**
 * Shared, mutable "go here / look there" request between the input side (ClickNavigation.tsx) and the
 * mover (Player.tsx). A plain object read every frame — no React state, no re-renders while walking.
 */
export interface NavigationRequest {
  /** Final destination; null = not walking. */
  target: FloorPoint | null;
  look: { yaw: number; pitch: number } | null;
  /** Planned corners to pass before `target` (routePlanner.ts), consumed front to back. Empty = straight to target. */
  waypoints: FloorPoint[];
  /** View to turn to once the last corner is passed (the painting); applied as `look` on the final leg. */
  arrivalLook: { yaw: number; pitch: number } | null;
  /** Walking pace override (m/s) for long routed walks; null = the normal click-walk pace. */
  speed: number | null;
  /** Routed walk: when something still blocks the way, pass through it instead of giving up. */
  mustArrive: boolean;
  /** Turn the view along the walking direction on intermediate legs (cleared when the visitor drags to look). */
  faceHeading: boolean;
}

export function createNavigationRequest(): NavigationRequest {
  return { target: null, look: null, waypoints: [], arrivalLook: null, speed: null, mustArrive: false, faceHeading: false };
}

/** Stop any walk/turn in progress. */
export function clearNavigation(nav: NavigationRequest): void {
  nav.target = null;
  nav.look = null;
  nav.waypoints = [];
  nav.arrivalLook = null;
  nav.speed = null;
  nav.mustArrive = false;
  nav.faceHeading = false;
}

/** Plain straight walk (free floor click): stops at the first obstacle, like before routing existed. */
export function startDirectWalk(nav: NavigationRequest, target: FloorPoint): void {
  clearNavigation(nav);
  nav.target = target;
}

/**
 * Painting → visitor distance range (m). The upper bound stays just inside ArtworkIconProjector's 3.5 m
 * icon radius (a client-approved value shared with the mobile app — don't push past it). The narrower
 * camera (cameraFov.ts) needs more distance for large works, hence 3.4 rather than the old 3.2.
 */
const VIEW_DISTANCE_MIN = 1.2;
const VIEW_DISTANCE_MAX = 3.4;
/** Painting → floor marker centre (m): the marker sits at the foot of the work, clear of the wall. */
export const MARKER_DISTANCE = 0.6;
export const PITCH_LIMIT = Math.PI / 2 - 0.05;

/** Camera view the standing spot is fitted to (vertical FOV in degrees, width / height). */
export interface ViewFrustum {
  verticalFovDeg: number;
  aspect: number;
}
const DEFAULT_VIEW: ViewFrustum = { verticalFovDeg: 48, aspect: 16 / 9 };
/** Largest share of the view (each axis) a painting may take when the visitor steps in front of it. */
const VIEW_FILL = 0.7;
/** Extra wall (m, total) kept visible around the work — room for the frame and the wall label. */
const VIEW_MARGIN = 0.4;

export function collides(x: number, z: number, colliders: ColliderBox[], radius = PLAYER_RADIUS): boolean {
  for (const box of colliders) {
    if (x + radius > box.minX && x - radius < box.maxX && z + radius > box.minZ && z - radius < box.maxZ) {
      return true;
    }
  }
  return false;
}

/**
 * The layout's walls as boxes — RoomLayout.colliders also holds furniture, which is low enough to see over.
 * Open at balcony doors; balcony railings count as walls here, so the ground beyond them (the panorama) is
 * never a floor point to walk to (balcony.ts).
 */
export function wallBoxes(layout: Pick<RoomLayout, "walls" | "windows" | "glassFront">): ColliderBox[] {
  const front = layout.glassFront && glassFrontBarriers(layout.glassFront);
  return [...opaqueBoxes(layout), ...(front ? [...front.glass, ...front.edges] : [])];
}

function opaqueBoxes({ walls, windows, glassFront }: Pick<RoomLayout, "walls" | "windows" | "glassFront">): ColliderBox[] {
  const solid = glassFront ? walls.filter((w) => w.id !== glassFront.wallId) : walls;
  return [...solidWallBoxes(solid, windows), ...doorLeafColliders(windows), ...railingColliders(balconyGeometries(windows))];
}

/**
 * wallBoxes() for pointing at things: a glass front is seen through, so the terrace can be clicked from inside the room
 * and the room from the terrace. The way there goes through its door (a routed walk).
 */
export function sightBoxes(layout: Pick<RoomLayout, "walls" | "windows" | "glassFront">): ColliderBox[] {
  return [...opaqueBoxes(layout), ...(layout.glassFront ? glassFrontBarriers(layout.glassFront).edges : [])];
}

/** Parameter t ∈ [0, 1] where segment a→b first enters `box` (slab method), or null if it never does. */
export function segmentEntryT(a: FloorPoint, b: FloorPoint, box: ColliderBox): number | null {
  let tMin = 0;
  let tMax = 1;
  const axes: [number, number, number, number][] = [
    [a.x, b.x - a.x, box.minX, box.maxX],
    [a.z, b.z - a.z, box.minZ, box.maxZ],
  ];
  for (const [origin, delta, lo, hi] of axes) {
    if (Math.abs(delta) < 1e-9) {
      if (origin < lo || origin > hi) return null;
      continue;
    }
    let t1 = (lo - origin) / delta;
    let t2 = (hi - origin) / delta;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }
  return tMin;
}

/** True if nothing in `boxes` stands between a and b. */
export function hasLineOfSight(a: FloorPoint, b: FloorPoint, boxes: ColliderBox[]): boolean {
  return boxes.every((box) => segmentEntryT(a, b, box) === null);
}

/** Floor point (y = 0) a view ray points at, or null if it points at or above the horizon. */
export function floorPointFromRay(
  origin: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number }
): FloorPoint | null {
  if (dir.y >= -1e-3) return null;
  const t = -origin.y / dir.y;
  return { x: origin.x + dir.x * t, z: origin.z + dir.z * t };
}

function inside(p: FloorPoint, box: ColliderBox): boolean {
  return p.x > box.minX && p.x < box.maxX && p.z > box.minZ && p.z < box.maxZ;
}

/**
 * The floor point the visitor would walk to for this view ray — or null when the ray isn't actually
 * looking at open floor: above the horizon (a wall or the ceiling), hitting a wall first (walls are full
 * height, so "floor point hidden behind a wall" = "the wall was clicked"), or landing on a piece of
 * furniture's footprint. Clicks on walls/furniture therefore do nothing, and the hover ring hides there.
 */
export function walkableFloorPoint(
  origin: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  walls: ColliderBox[],
  colliders: ColliderBox[]
): FloorPoint | null {
  const p = floorPointFromRay(origin, dir);
  if (!p) return null;
  if (!hasLineOfSight({ x: origin.x, z: origin.z }, p, walls)) return null;
  if (colliders.some((box) => inside(p, box))) return null;
  return p;
}

/**
 * Standing spot straight in front of a painting: far enough to take the whole work in (scales with its
 * size), pulled closer if that spot would put the visitor inside a wall or a piece of furniture.
 */
export function computeArtworkViewpoint(
  artwork: ArtworkData,
  colliders: ColliderBox[],
  view: ViewFrustum = DEFAULT_VIEW,
  level = 0,
  floorY = 0
): ArtworkViewpoint {
  const width = artwork.height * artwork.aspect;
  // Distance at which the work (plus a little wall around it) fills at most VIEW_FILL of the view in
  // both directions — the narrower, more natural camera (cameraFov.ts) needs more room than the old
  // fixed 65° did, especially for large works on wide phone screens.
  const halfV = Math.tan((view.verticalFovDeg * Math.PI) / 360);
  const halfH = halfV * view.aspect;
  const fitDistance = Math.max(
    (artwork.height + VIEW_MARGIN) / (2 * halfV * VIEW_FILL),
    (width + VIEW_MARGIN) / (2 * halfH * VIEW_FILL)
  );
  const ideal = Math.min(
    VIEW_DISTANCE_MAX,
    Math.max(VIEW_DISTANCE_MIN + 0.4, 0.9 + Math.max(width, artwork.height), fitDistance)
  );
  // rotationY maps the painting's front (local +Z) to world (sin, 0, cos).
  const nx = Math.sin(artwork.rotationY);
  const nz = Math.cos(artwork.rotationY);
  const [px, py, pz] = artwork.position;

  let distance = ideal;
  for (let d = ideal; d >= VIEW_DISTANCE_MIN - 1e-9; d -= 0.1) {
    distance = d;
    if (!collides(px + nx * d, pz + nz * d, colliders)) break;
  }

  return {
    artworkId: artwork.id,
    marker: { x: px + nx * MARKER_DISTANCE, z: pz + nz * MARKER_DISTANCE },
    x: px + nx * distance,
    z: pz + nz * distance,
    // Facing the painting = looking along -normal; camera forward at yaw ψ is (-sin ψ, -cos ψ).
    yaw: artwork.rotationY,
    pitch: Math.atan2(py - floorY - EYE_HEIGHT, distance),
    level,
    floorY,
  };
}

/** Painting whose floor marker the floor point lands on (nearest marker wins), or null. Markers hidden behind a wall don't count. */
export function pickViewpoint(
  eye: FloorPoint,
  floorPoint: FloorPoint,
  viewpoints: ArtworkViewpoint[],
  radius: number,
  walls: ColliderBox[]
): ArtworkViewpoint | null {
  let best: ArtworkViewpoint | null = null;
  let bestDistSq = radius * radius;
  for (const vp of viewpoints) {
    const distSq = (vp.marker.x - floorPoint.x) ** 2 + (vp.marker.z - floorPoint.z) ** 2;
    if (distSq > bestDistSq) continue;
    if (!hasLineOfSight(eye, vp.marker, walls)) continue;
    best = vp;
    bestDistSq = distSq;
  }
  return best;
}

/** Shortest signed angle from a to b, in (-π, π]. */
export function angleDelta(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

export interface StepResult {
  x: number;
  z: number;
  arrived: boolean;
  /** No progress possible (furniture/wall in the way) — the caller should give up on this target. */
  blocked: boolean;
}

/** One frame of walking toward `target`, sliding along obstacles axis by axis (same scheme as WASD movement). */
export function stepToward(from: FloorPoint, target: FloorPoint, maxStep: number, colliders: ColliderBox[]): StepResult {
  const dx = target.x - from.x;
  const dz = target.z - from.z;
  const dist = Math.hypot(dx, dz);
  if (dist <= Math.max(maxStep, 1e-3)) {
    if (!collides(target.x, target.z, colliders)) return { x: target.x, z: target.z, arrived: true, blocked: false };
  }
  const step = Math.min(maxStep, dist);
  const sx = (dx / dist) * step;
  const sz = (dz / dist) * step;
  let x = from.x;
  let z = from.z;
  if (!collides(x + sx, z, colliders)) x += sx;
  if (!collides(x, z + sz, colliders)) z += sz;
  const moved = Math.hypot(x - from.x, z - from.z);
  return { x, z, arrived: false, blocked: moved < step * 0.2 };
}

// --- Drag-to-look inertia ------------------------------------------------------------------------------
// Letting go mid-swipe keeps the view turning in that direction and eases it to a stop, like a phone's
// scroll fling — without it the view stops dead the instant the finger lifts.

export interface LookSample {
  /** Event timestamp (ms). */
  t: number;
  yaw: number;
  pitch: number;
}

/** Only the last stretch of the drag sets the fling speed. */
export const LOOK_SAMPLE_WINDOW_MS = 100;
/** Finger held still this long before lifting → no fling. */
const LOOK_RELEASE_STILL_MS = 60;
/** Fling speed cap (rad/s), so a frantic swipe doesn't spin the room. */
const LOOK_MAX_SPEED = 5;
/** Exponential slow-down rate (1/s): the view coasts about speed / rate radians before stopping. */
export const LOOK_INERTIA_DECAY = 4.5;

/** Angular velocity (rad/s) at release, from recent drag samples (oldest first). */
export function estimateLookVelocity(samples: LookSample[], releaseT: number): { yaw: number; pitch: number } {
  const none = { yaw: 0, pitch: 0 };
  if (samples.length < 2) return none;
  const last = samples[samples.length - 1];
  if (releaseT - last.t > LOOK_RELEASE_STILL_MS) return none;
  const first = samples.find((s) => last.t - s.t <= LOOK_SAMPLE_WINDOW_MS) ?? last;
  const dt = (last.t - first.t) / 1000;
  if (dt < 0.01) return none;
  let yaw = (last.yaw - first.yaw) / dt;
  let pitch = (last.pitch - first.pitch) / dt;
  const speed = Math.hypot(yaw, pitch);
  if (speed > LOOK_MAX_SPEED) {
    yaw *= LOOK_MAX_SPEED / speed;
    pitch *= LOOK_MAX_SPEED / speed;
  }
  return { yaw, pitch };
}

// Binocular zoom (pinch / mouse wheel) lives in cameraFov.ts.

// --- Painting picking ----------------------------------------------------------------------------------

/** Ray hit on a painting (frame included): which one, and how far along the ray. */
export interface ArtworkHit {
  artwork: ArtworkData;
  distance: number;
}

/**
 * Ray against a rectangle hung on a painting's wall plane: centre (`cx`, `cy`) and half size in the
 * painting's local frame (x to the visitor's right, y up), the plane `planeZ` in front of the painting's
 * origin. Returns the ray distance, or null when missed, seen from behind, or hidden behind a wall.
 */
function rayRectOnWall(
  origin: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  artwork: ArtworkData,
  rect: { cx: number; cy: number; halfW: number; halfH: number; planeZ: number },
  walls: ColliderBox[],
  blockers: SolidBox[]
): number | null {
  const nx = Math.sin(artwork.rotationY);
  const nz = Math.cos(artwork.rotationY);
  const denom = dir.x * nx + dir.z * nz;
  if (denom >= -1e-6) return null; // looking at it edge-on or from behind
  const px = artwork.position[0] + nx * rect.planeZ;
  const pz = artwork.position[2] + nz * rect.planeZ;
  const t = ((px - origin.x) * nx + (pz - origin.z) * nz) / denom;
  if (t <= 0) return null;
  const hx = origin.x + dir.x * t;
  const hy = origin.y + dir.y * t;
  const hz = origin.z + dir.z * t;
  // Painting-local right axis = (cos, 0, -sin) — see ArtworkIconProjector.
  const u = (hx - px) * nz - (hz - pz) * nx;
  if (Math.abs(u - rect.cx) > rect.halfW || Math.abs(hy - artwork.position[1] - rect.cy) > rect.halfH) return null;
  // On the far side of a partition: its plane is reachable, the wall comes first.
  const inFront = { x: hx + nx * 0.05, z: hz + nz * 0.05 };
  if (!hasLineOfSight({ x: origin.x, z: origin.z }, inFront, walls)) return null;
  // Behind the mezzanine slab (seen from below or above it).
  if (blockers.length && blockedBefore(origin, dir, t, blockers)) return null;
  return t;
}

/**
 * The painting a view ray points at — the nearest one whose framed rectangle it crosses from the front,
 * with no wall in between. Paintings are flat rectangles on their wall plane, so this is a plane test per
 * painting rather than a scene raycast.
 */
export function pickArtwork(
  origin: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  artworks: ArtworkData[],
  walls: ColliderBox[],
  frameBorder: number,
  blockers: SolidBox[] = []
): ArtworkHit | null {
  let best: ArtworkHit | null = null;
  for (const artwork of artworks) {
    const border = artwork.frame ? frameBorder : 0;
    const t = rayRectOnWall(
      origin,
      dir,
      artwork,
      { cx: 0, cy: 0, halfW: (artwork.height * artwork.aspect) / 2 + border, halfH: artwork.height / 2 + border, planeZ: 0 },
      walls,
      blockers
    );
    if (t !== null && (!best || t < best.distance)) best = { artwork, distance: t };
  }
  return best;
}

/** A wall label's rectangle in its painting's local frame: centre, half size and face plane. */
export interface LabelRect {
  x: number;
  y: number;
  halfW: number;
  halfH: number;
  /** Face plane, along the painting's normal from its origin (negative: behind the frame face). */
  planeZ: number;
}

/** The wall label (by its artwork) a view ray points at — nearest, from the front, not behind a wall. */
export function pickWallLabel(
  origin: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  artworks: ArtworkData[],
  labels: Map<string, LabelRect>,
  walls: ColliderBox[],
  blockers: SolidBox[] = []
): ArtworkHit | null {
  let best: ArtworkHit | null = null;
  for (const artwork of artworks) {
    const r = labels.get(artwork.id);
    if (!r) continue;
    const t = rayRectOnWall(origin, dir, artwork, { cx: r.x, cy: r.y, halfW: r.halfW, halfH: r.halfH, planeZ: r.planeZ }, walls, blockers);
    if (t !== null && (!best || t < best.distance)) best = { artwork, distance: t };
  }
  return best;
}

/** Something clickable on a wall: a painting, or its wall label. */
export interface WallTarget extends ArtworkHit {
  kind: "artwork" | "label";
}

/** The nearest painting or wall label under a view ray (either kind can be left out by passing null). */
export function pickWallTarget(
  origin: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  artworks: ArtworkData[],
  labels: Map<string, LabelRect> | null,
  walls: ColliderBox[],
  frameBorder: number | null,
  blockers: SolidBox[] = []
): WallTarget | null {
  const art = frameBorder === null ? null : pickArtwork(origin, dir, artworks, walls, frameBorder, blockers);
  const label = labels ? pickWallLabel(origin, dir, artworks, labels, walls, blockers) : null;
  if (label && (!art || label.distance < art.distance)) return { ...label, kind: "label" };
  return art ? { ...art, kind: "artwork" } : null;
}
