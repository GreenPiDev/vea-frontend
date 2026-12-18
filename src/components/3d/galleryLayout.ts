// Static geometry rules shared by every exhibition room. Each exhibition is
// its own standalone rectangular room (see exhibitions.ts for per-exhibition
// size/theme), built on demand by buildRoomLayout() below so room geometry,
// collision and ceiling lighting all stay derived from one place instead of
// being hand-authored per room.

import { resolveWindowOpenings, type WindowOpening, type WindowPlacement } from "./windowOpenings";
import { balconyGeometries, doorLeafColliders, railingColliders, rectOverlapsCells, solidWallBoxes } from "./balcony";
import { insideRect, resolveSkylight, soffitSpots, type Skylight, type SkylightSpec } from "./skylight";
import { glassFrontBarriers, glassFrontColliders, resolveGlassFront, type GlassFront, type GlassFrontSpec } from "./glassFront";
import { partitionWall, resolvePartitions, type Partition, type PartitionSpec } from "./partitions";
import { mezzanineLevels, onSlab, resolveMezzanine, underSlabFixtures, type Level, type Mezzanine, type MezzanineSpec } from "./mezzanine";

export const WALL_THICKNESS = 0.3;
export const EYE_HEIGHT = 1.7;
export const PLAYER_RADIUS = 0.4;

/** Clearance a wall-mounted artwork sits outside the wall's inner face. */
export const WALL_CLEARANCE = WALL_THICKNESS / 2 + 0.07;

export interface WallSegment {
  id: string;
  /** Center position [x, y, z] */
  position: [number, number, number];
  /** [width (x), height (y), depth (z)] */
  size: [number, number, number];
}

export interface RoomFootprint {
  id: string;
  /** Center position of the floor/ceiling plane [x, z] */
  center: [number, number];
  /** [width (x), depth (z)] */
  size: [number, number];
}

/** Axis-aligned collider boxes for the player controller. */
export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RoomLayout {
  wallHeight: number;
  room: RoomFootprint;
  walls: WallSegment[];
  colliders: ColliderBox[];
  ceilingSpots: [number, number, number][];
  /** Curator-placed rectangular light panels (CeilingLightEditor.tsx). Absent/empty when the room has none. */
  ceilingPanels?: CeilingPanel[];
  /**
   * Template's "tavan lambaları" checkbox off: the fixtures (spots + panels) are not drawn and not in the env
   * map, but they still light the room exactly as when visible (ceilingLight.ts reads ceilingSpots/Panels as
   * usual) — the checkbox is cosmetic, the room's brightness must not change with it.
   */
  ceilingFixturesHidden?: boolean;
  /** A drawn room's floor cells (1 m grid, cell = floor of x/z). Absent for rectangle rooms. */
  floorCells?: GridCell[];
  playerStart: [number, number, number];
  /** Initial camera yaw in radians (0 = facing -Z, matching Three.js's default camera forward). */
  playerStartYaw: number;
  /** Exact (rotated) furniture footprints — `colliders` only has their conservative AABBs. Used for floor contact shadows (roomAo.ts). */
  furniture?: PlacedFurnitureInput[];
  /**
   * Resolved window openings (windowOpenings.ts). `walls` stay uncut — GalleryRoom cuts the rendered walls. The
   * colliders are cut only at balcony doors (balcony.ts), and carry the balcony railings.
   */
  windows?: WindowOpening[];
  /**
   * A mezzanine (mezzanine.ts) and the two walking levels it makes (room floor, slab). Absent in a one-level
   * room — then `colliders` is the only set (levels.ts's levelNav). With one, `colliders` = the room-floor level's.
   */
  mezzanine?: Mezzanine;
  levels?: Level[];
  /** A raised ceiling with a skylight (skylight.ts). `wallHeight` is then the low band's height. Rectangle rooms without a mezzanine only. */
  skylight?: Skylight;
  /** Free-standing walls (partitions.ts) — also in `walls`, as `partition:<id>`. Same rooms as the skylight. */
  partitions?: Partition[];
  /** One wall as a leaning glass facade (glassFront.ts). That wall stays in `walls` but isn't drawn. Same rooms as the skylight. */
  glassFront?: GlassFront;
}

/** A curator-placed ceiling fixture position, room-local meters — same coordinate space as GridCell/SpawnOverride. */
export interface CeilingLightPoint {
  x: number;
  z: number;
  /** Fixture height (m); default just under the ceiling. Fixtures under a mezzanine hang from its underside. */
  y?: number;
  /** Omitted = "spot" (the round disc, every light stored before panels existed). */
  type?: "spot" | "panel";
  /** Panel only: size along X / Z (m). */
  width?: number;
  depth?: number;
}

/** A rectangular ceiling light panel: centre (x, y, z) and its size along X / Z (m). */
export interface CeilingPanel {
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
}

/** Curator-placed fixtures sorted into round spots and rectangular panels, hung just under `wallHeight`. */
function splitCeilingFixtures(lights: CeilingLightPoint[], wallHeight: number) {
  const spots: [number, number, number][] = [];
  const panels: CeilingPanel[] = [];
  for (const { x, y = wallHeight - 0.1, z, type, width, depth } of lights) {
    if (type === "panel" && width && depth) panels.push({ x, y, z, width, depth });
    else spots.push([x, y, z]);
  }
  return { spots, panels };
}

/** A curator-placed furniture piece, resolved from a FurniturePlacement + its catalog footprint (see components/3d/furniture.ts) — room-local meters/radians, same coordinate space as GridCell/SpawnOverride. Only the half-extents are needed here; the model url/scale are render-only concerns backendAdapter.ts handles separately. */
export interface PlacedFurnitureInput {
  x: number;
  z: number;
  rotationY: number;
  halfWidth: number;
  halfDepth: number;
  /** Round base (vase, plant pot, drum plinth): its floor contact shadow is a disc/stadium (roomAo.ts). The collider stays a box. */
  round?: boolean;
  /** 1 = stands on the mezzanine (mezzanine.ts), 0/unset = on the room floor. */
  level?: number;
}

/** Conservative axis-aligned bounding box for a footprint rotated by yaw around its center — same ColliderBox shape walls use, so Player.tsx's collides() needs no changes to also block on furniture. */
function furnitureCollider(piece: PlacedFurnitureInput): ColliderBox {
  const cos = Math.abs(Math.cos(piece.rotationY));
  const sin = Math.abs(Math.sin(piece.rotationY));
  const exHalfX = cos * piece.halfWidth + sin * piece.halfDepth;
  const exHalfZ = sin * piece.halfWidth + cos * piece.halfDepth;
  return {
    minX: piece.x - exHalfX,
    maxX: piece.x + exHalfX,
    minZ: piece.z - exHalfZ,
    maxZ: piece.z + exHalfZ,
  };
}

/** Minimum distance (m) a rectangle room's curator-set spawn point keeps from each wall. */
export const SPAWN_WALL_MARGIN = 0.6;

function clampInside(v: number, half: number): number {
  const limit = Math.max(half - SPAWN_WALL_MARGIN, 0);
  return Math.min(Math.max(v, -limit), limit);
}

/** Builds a fully enclosed single-room layout for a given [width, depth] and ceiling height. */
export function buildRoomLayout(
  size: [number, number],
  wallHeight: number,
  ceilingLights?: CeilingLightPoint[],
  furniture?: PlacedFurnitureInput[],
  windows?: WindowPlacement[],
  mezzanine?: MezzanineSpec,
  spawn?: SpawnOverride,
  skylightSpec?: SkylightSpec,
  partitionSpecs?: PartitionSpec[],
  glassFrontSpec?: GlassFrontSpec
): RoomLayout {
  const [W, D] = size;
  const H = wallHeight;
  const T = WALL_THICKNESS;

  const walls: WallSegment[] = [
    { id: "north", position: [0, H / 2, -D / 2], size: [W, H, T] },
    { id: "south", position: [0, H / 2, D / 2], size: [W, H, T] },
    { id: "east", position: [W / 2, H / 2, 0], size: [T, H, D] },
    { id: "west", position: [-W / 2, H / 2, 0], size: [T, H, D] },
  ];

  // Default: 2 m in front of the south wall, facing north. A curator-set spawn (template roomShape.spawn)
  // is kept SPAWN_WALL_MARGIN inside the walls, so a stale point from a since-shrunk room can't drop the
  // visitor into/behind a wall.
  const playerStart: RoomLayout["playerStart"] = spawn
    ? [clampInside(spawn.x, W / 2), EYE_HEIGHT, clampInside(spawn.z, D / 2)]
    : [0, EYE_HEIGHT, D / 2 - 2];
  const inner = { minX: -(W - T) / 2, maxX: (W - T) / 2, minZ: -(D - T) / 2, maxZ: (D - T) / 2 };
  const partitions = mezzanine ? [] : resolvePartitions(partitionSpecs ?? [], inner, H, [playerStart[0], playerStart[2]]);
  walls.push(...partitions.map(partitionWall));

  const room: RoomFootprint = { id: "room", center: [0, 0], size: [W, D] };
  const glassFront = glassFrontSpec && !mezzanine ? resolveGlassFront(glassFrontSpec, room, H, T) : undefined;
  // No windows in a wall that is all glass.
  const openings = resolveWindowOpenings(walls, glassFront ? windows?.filter((w) => w.wallId !== glassFront.wallId) : windows, [0, 0]);
  const colliders = roomColliders(glassFront ? walls.filter((w) => w.id !== glassFront.wallId) : walls, openings, furniture);
  if (glassFront) {
    const { glass, edges } = glassFrontBarriers(glassFront);
    colliders.push(...glass, ...edges, ...glassFrontColliders(glassFront));
  }
  const mezz = mezzanine ? resolveMezzanine(mezzanine, walls) : undefined;
  const levels = mezz ? mezzanineLevels(mezz, walls, colliders, roomWallBoxes(walls, openings), (furniture ?? []).filter(onSlab).map(furnitureCollider)) : undefined;

  // Curator-placed fixtures (see ExhibitionTemplateForm.tsx/ExhibitionForm.tsx's
  // CeilingLightEditor) win when present; otherwise fall back to the sparse
  // auto-grid below, deliberately light on light count for FPS headroom on
  // modest devices — per-painting picture lights (pictureLight.ts) do the
  // highlighting either way; these discs also drive the ceiling-fixture light (ceilingLight.ts).
  const skylight = skylightSpec && !mezz ? resolveSkylight(skylightSpec, inner, H) : null;
  const placed = splitCeilingFixtures(ceilingLights ?? [], H);
  // Nothing can hang in a skylight's opening: lamps and panels reaching into it are dropped.
  const ceilingSpots = skylight ? placed.spots.filter(([x, , z]) => !insideRect(skylight.opening, x, z, 0.2)) : placed.spots;
  const ceilingPanels = skylight
    ? placed.panels.filter(
        (p) => Math.abs(p.x) - p.width / 2 >= skylight.opening.maxX || Math.abs(p.z) - p.depth / 2 >= skylight.opening.maxZ
      )
    : placed.panels;
  if (skylight) {
    if (!ceilingSpots.length && !ceilingPanels.length) {
      for (const [x, z] of soffitSpots(skylight)) ceilingSpots.push([x, H - 0.1, z]);
    }
  } else if (!ceilingLights?.length) {
    const cols = Math.min(3, Math.max(2, Math.round(W / 8)));
    const rows = Math.min(3, Math.max(2, Math.round(D / 8)));
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const x = -W / 2 + (W / cols) * (i + 0.5);
        const z = -D / 2 + (D / rows) * (j + 0.5);
        ceilingSpots.push([x, H - 0.1, z]);
      }
    }
  }
  // The low gallery under a mezzanine gets its own row of fixtures hung from the slab, unless placed explicitly.
  if (mezzanine && !ceilingSpots.some(([, y]) => y < mezzanine.top)) {
    for (const { x, y, z } of underSlabFixtures(mezzanine)) ceilingSpots.push([x, y, z]);
  }

  return {
    wallHeight: H,
    room,
    walls,
    colliders: levels ? levels[0].colliders : colliders,
    ceilingSpots,
    ceilingPanels,
    playerStart,
    playerStartYaw: spawn?.yaw ?? 0,
    furniture,
    windows: openings,
    ...(mezz && levels ? { mezzanine: mezz, levels } : {}),
    ...(skylight ? { skylight } : {}),
    ...(partitions.length ? { partitions } : {}),
    ...(glassFront ? { glassFront } : {}),
  };
}

/** Walls (cut at balcony doors) and balcony railings — the room floor's walls for routing/line of sight. */
function roomWallBoxes(walls: WallSegment[], openings: WindowOpening[]): ColliderBox[] {
  return [...solidWallBoxes(walls, openings), ...doorLeafColliders(openings), ...railingColliders(balconyGeometries(openings))];
}

/** Walls (cut at balcony doors), balcony railings and room-floor furniture — everything the visitor can't walk through. */
function roomColliders(walls: WallSegment[], openings: WindowOpening[], furniture?: PlacedFurnitureInput[]): ColliderBox[] {
  const colliders = roomWallBoxes(walls, openings);
  const ground = (furniture ?? []).filter((f) => !onSlab(f));
  if (ground.length) colliders.push(...ground.map(furnitureCollider));
  return colliders;
}

// --- Custom (user-drawn) room support -------------------------------------
// A custom room is a set of unit (1m x 1m) floor cells on an integer grid —
// cell (x, z) occupies world space [x, x+1] x [z, z+1]. Walls are derived by
// walking every occupied cell's four neighbors: any side whose neighbor cell
// is NOT occupied is a boundary edge, and adjacent boundary edges (same line,
// same facing) are merged into a single straight wall run. This lets the
// footprint be any orthogonal shape (L-shapes, notches, etc.), not just a
// rectangle, while reusing the exact same RoomLayout consumed by
// GalleryRoom/GalleryLights/Player.

export interface GridCell {
  x: number;
  z: number;
}

/** A merged straight wall run on the boundary of a custom footprint. */
export interface CustomWallRun extends WallSegment {
  orientation: "horizontal" | "vertical";
  /** Start/end coordinate along the run's axis (x for horizontal, z for vertical). */
  start: number;
  end: number;
  /** Fixed coordinate of the run's line (z for horizontal, x for vertical). */
  fixed: number;
  /** Which side the empty/exterior cell is on: -1 or +1 along the fixed axis. */
  outward: -1 | 1;
}

interface RawEdge {
  orientation: "horizontal" | "vertical";
  fixed: number;
  start: number;
  end: number;
  outward: -1 | 1;
}

function makeWallRun(e: RawEdge, id: number, wallHeight: number): CustomWallRun {
  const T = WALL_THICKNESS;
  const length = e.end - e.start;
  if (e.orientation === "horizontal") {
    const cx = (e.start + e.end) / 2;
    return {
      id: `wall-${id}`,
      position: [cx, wallHeight / 2, e.fixed],
      size: [length, wallHeight, T],
      orientation: "horizontal",
      start: e.start,
      end: e.end,
      fixed: e.fixed,
      outward: e.outward,
    };
  }
  const cz = (e.start + e.end) / 2;
  return {
    id: `wall-${id}`,
    position: [e.fixed, wallHeight / 2, cz],
    size: [T, wallHeight, length],
    orientation: "vertical",
    start: e.start,
    end: e.end,
    fixed: e.fixed,
    outward: e.outward,
  };
}

/** User-chosen spawn cell + facing, overriding the automatic centroid-nearest pick. */
export interface SpawnOverride {
  x: number;
  z: number;
  /** Yaw in radians: 0 = north (-Z), PI = south (+Z), PI/2 = west (-X), -PI/2 = east (+X). */
  yaw: number;
}

/** Builds a RoomLayout for an arbitrary orthogonal footprint made of unit cells. */
export function buildCustomRoomLayout(
  cells: GridCell[],
  wallHeight: number,
  spawnOverride?: SpawnOverride,
  ceilingLights?: CeilingLightPoint[],
  furniture?: PlacedFurnitureInput[],
  windows?: WindowPlacement[]
): { layout: RoomLayout; wallRuns: CustomWallRun[] } {
  const occupied = new Set(cells.map((c) => `${c.x},${c.z}`));
  const edges: RawEdge[] = [];
  for (const { x, z } of cells) {
    if (!occupied.has(`${x},${z - 1}`))
      edges.push({ orientation: "horizontal", fixed: z, start: x, end: x + 1, outward: -1 });
    if (!occupied.has(`${x},${z + 1}`))
      edges.push({ orientation: "horizontal", fixed: z + 1, start: x, end: x + 1, outward: 1 });
    if (!occupied.has(`${x - 1},${z}`))
      edges.push({ orientation: "vertical", fixed: x, start: z, end: z + 1, outward: -1 });
    if (!occupied.has(`${x + 1},${z}`))
      edges.push({ orientation: "vertical", fixed: x + 1, start: z, end: z + 1, outward: 1 });
  }

  const groups = new Map<string, RawEdge[]>();
  for (const e of edges) {
    const key = `${e.orientation}|${e.fixed}|${e.outward}`;
    const list = groups.get(key);
    if (list) list.push(e);
    else groups.set(key, [e]);
  }

  const wallRuns: CustomWallRun[] = [];
  let runId = 0;
  for (const group of groups.values()) {
    group.sort((a, b) => a.start - b.start);
    let cur = { ...group[0] };
    for (let i = 1; i < group.length; i++) {
      const e = group[i];
      if (e.start === cur.end) {
        cur.end = e.end;
      } else {
        wallRuns.push(makeWallRun(cur, runId++, wallHeight));
        cur = { ...e };
      }
    }
    wallRuns.push(makeWallRun(cur, runId++, wallHeight));
  }

  const xs = cells.flatMap((c) => [c.x, c.x + 1]);
  const zs = cells.flatMap((c) => [c.z, c.z + 1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const W = maxX - minX;
  const D = maxZ - minZ;
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;

  // Resolved against the runs (not `walls`): they carry the `outward` side the windows face away from. A balcony
  // that would reach into another part of the footprint (an L-shaped room's inner corner) is dropped, door and all.
  const openings = resolveWindowOpenings(wallRuns, windows, [centerX, centerZ]).filter(
    (o) => !o.balcony || !rectOverlapsCells(balconyGeometries([o])[0].floor, cells)
  );
  const colliders = roomColliders(wallRuns, openings, furniture);


  // Curator-placed fixtures win when present (not footprint-checked — the editor
  // only ever lets the curator click inside the drawn floor plan, see
  // CeilingLightEditor.tsx); otherwise the sparse auto-grid below, same density
  // rule as buildRoomLayout, skipped over any grid cell outside the footprint.
  const { spots: ceilingSpots, panels: ceilingPanels } = splitCeilingFixtures(ceilingLights ?? [], wallHeight);
  if (!ceilingLights?.length) {
    const cols = Math.min(3, Math.max(1, Math.round(W / 8)));
    const rows = Math.min(3, Math.max(1, Math.round(D / 8)));
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const x = minX + (W / cols) * (i + 0.5);
        const z = minZ + (D / rows) * (j + 0.5);
        const cellX = Math.floor(x);
        const cellZ = Math.floor(z);
        if (occupied.has(`${cellX},${cellZ}`)) {
          ceilingSpots.push([x, wallHeight - 0.1, z]);
        }
      }
    }
    if (ceilingSpots.length === 0) {
      const [{ x, z }] = cells;
      ceilingSpots.push([x + 0.5, wallHeight - 0.1, z + 0.5]);
    }
  }

  // Player starts on the occupied cell closest to the footprint's centroid,
  // unless the builder passed an explicit user-chosen spawn cell + facing.
  let start = cells[0];
  let bestDist = Infinity;
  for (const c of cells) {
    const cx = c.x + 0.5;
    const cz = c.z + 0.5;
    const d = (cx - centerX) ** 2 + (cz - centerZ) ** 2;
    if (d < bestDist) {
      bestDist = d;
      start = c;
    }
  }
  if (spawnOverride) start = spawnOverride;

  const layout: RoomLayout = {
    wallHeight,
    room: { id: "room", center: [centerX, centerZ], size: [W, D] },
    walls: wallRuns.map(({ id, position, size }) => ({ id, position, size })),
    colliders,
    ceilingSpots,
    ceilingPanels,
    floorCells: cells.map(({ x, z }) => ({ x, z })),
    playerStart: [start.x + 0.5, EYE_HEIGHT, start.z + 0.5],
    playerStartYaw: spawnOverride?.yaw ?? 0,
    furniture,
    windows: openings,
  };

  return { layout, wallRuns };
}

// --- Shared wall-hanging placement math ------------------------------------
// Used by components/3d/backendAdapter.ts to place backend-linked artworks
// on a wall run. Faz 3d's artwork-placement panel screen (not built yet)
// should reuse this too instead of re-deriving the same geometry — the
// retired local-demo ExhibitionBuilder.tsx used to have its own inline copy
// of this exact math, extracted here specifically so a second copy never
// has the chance to drift out of sync again.

/** Every painting hangs with the same floor-to-frame-bottom gap, regardless of its own height, so a room never looks like paintings float at random heights. Ceiling height must clear a painting's own height plus this gap plus headroom above the frame. */
export const FLOOR_CLEARANCE = 0.57;
export const CEILING_HEADROOM = 0.73;
export const MIN_CEILING_MARGIN = FLOOR_CLEARANCE + CEILING_HEADROOM; // 1.2

export function minCeilingFor(paintingHeight: number): number {
  return paintingHeight + MIN_CEILING_MARGIN;
}

/** The subset of WallSegment/CustomWallRun fields needed to place artworks on it. */
export interface WallRunGeometry {
  orientation: "horizontal" | "vertical";
  start: number;
  end: number;
  fixed: number;
  outward: -1 | 1;
}

export interface WallPlacementInput {
  /** Real image aspect ratio (width / height). */
  aspect: number;
  /** Desired physical height in meters — shrunk to fit the wall/ceiling if needed. */
  height: number;
  /** Curator-set hang-center height override, in meters from the floor — replaces the FLOOR_CLEARANCE formula below when set (still clamped to the ceiling margin). */
  heightYOverride?: number;
  /** Curator-set position along the wall run, 0..1 of the run's length, for the artwork's *center* — replaces its even-slot center when set (still kept clear of the wall's ends). */
  alongFraction?: number;
}

export interface WallPlacement {
  /** Center position of the canvas face, flush against the wall surface. */
  position: [number, number, number];
  /** Yaw so the painting's front faces into the room. */
  rotationY: number;
  /** Actual fitted height in meters (<= input height). */
  height: number;
}

/** Minimum free wall between a run's end and an artwork's edge (matches the room the even-slot layout always leaves). */
export const ALONG_EDGE_MARGIN = WALL_CLEARANCE + 0.2;
/** Minimum free wall between two neighbouring artworks when the curator slides them. */
export const ALONG_NEIGHBOUR_GAP = 0.3;

/** Free wall kept between a window opening and an artwork's edge (the window's casing + breathing room). */
export const WINDOW_ARTWORK_GAP = 0.35;

/** A blocked [from, to] span along a run (same axis as run.start/end) — a window opening, see windowOpenings.ts. */
export type WallSpan = [number, number];

/**
 * The stretches of a run left free for artworks once window openings (each grown by WINDOW_ARTWORK_GAP) are
 * taken out, in wall order. Without windows it's the whole run, unchanged.
 */
export function freeWallIntervals(run: WallRunGeometry, blocked: WallSpan[] = []): WallSpan[] {
  if (!blocked.length) return [[run.start, run.end]];
  const out: WallSpan[] = [];
  let cursor = run.start;
  for (const [a, b] of [...blocked].sort((p, q) => p[0] - q[0])) {
    const from = a - WINDOW_ARTWORK_GAP;
    if (from > cursor) out.push([cursor, from]);
    cursor = Math.max(cursor, b + WINDOW_ARTWORK_GAP);
  }
  if (run.end > cursor) out.push([cursor, run.end]);
  return out;
}

/**
 * Where the centre of an artwork of `width` may sit: per free interval, kept ALONG_EDGE_MARGIN off the run's
 * real ends (window sides already carry WINDOW_ARTWORK_GAP). Intervals too short for it are left out.
 */
function centerRanges(run: WallRunGeometry, width: number, blocked: WallSpan[]): WallSpan[] {
  const out: WallSpan[] = [];
  for (const [a, b] of freeWallIntervals(run, blocked)) {
    const lo = a + (a <= run.start ? ALONG_EDGE_MARGIN : 0) + width / 2;
    const hi = b - (b >= run.end ? ALONG_EDGE_MARGIN : 0) - width / 2;
    if (lo <= hi) out.push([lo, hi]);
  }
  return out;
}

/** The point of `ranges` nearest to `value` (null when there are none). */
function nearestIn(ranges: WallSpan[], value: number): number | null {
  let best: number | null = null;
  for (const [lo, hi] of ranges) {
    const v = Math.min(hi, Math.max(lo, value));
    if (best === null || Math.abs(v - value) < Math.abs(best - value)) best = v;
  }
  return best;
}

/**
 * Keeps an artwork of `width` fully on the run (with edge margin) and off any window: the nearest free spot.
 * A run with no room for it at all collapses to its midpoint.
 */
export function clampAlongCenter(run: WallRunGeometry, width: number, center: number, blocked: WallSpan[] = []): number {
  return nearestIn(centerRanges(run, width, blocked), center) ?? (run.start + run.end) / 2;
}

/**
 * The [min, max] coordinate (same axis as run.start/end) the artwork at
 * `index` may be centered on while sliding: it can't leave the wall or
 * cross/touch its neighbours, so a drag never reorders or overlaps works.
 * `centers`/`widths` are in wall order (the `order` column).
 */
export function slideRange(
  run: WallRunGeometry,
  centers: number[],
  widths: number[],
  index: number
): [number, number] {
  const w = widths[index];
  let lo = run.start + ALONG_EDGE_MARGIN + w / 2;
  let hi = run.end - ALONG_EDGE_MARGIN - w / 2;
  if (index > 0) lo = Math.max(lo, centers[index - 1] + widths[index - 1] / 2 + ALONG_NEIGHBOUR_GAP + w / 2);
  if (index < centers.length - 1) hi = Math.min(hi, centers[index + 1] - widths[index + 1] / 2 - ALONG_NEIGHBOUR_GAP - w / 2);
  if (lo > hi) return [centers[index], centers[index]];
  return [lo, hi];
}

/**
 * Where a dragged artwork lands for a pointer at `desired`: between its neighbours (slideRange) and off every
 * window — the nearest allowed spot, so dragging past a window jumps the work to its other side (when it fits
 * there before the next neighbour) instead of letting it cover the glass.
 */
export function slideClamp(
  run: WallRunGeometry,
  centers: number[],
  widths: number[],
  index: number,
  desired: number,
  blocked: WallSpan[] = []
): number {
  const [nlo, nhi] = slideRange(run, centers, widths, index);
  const ranges = centerRanges(run, widths[index], blocked)
    .map(([lo, hi]): WallSpan => [Math.max(lo, nlo), Math.min(hi, nhi)])
    .filter(([lo, hi]) => lo <= hi);
  return nearestIn(ranges, desired) ?? centers[index];
}

/** How many of `count` items each interval gets: proportional to its length (largest remainder), in wall order. */
export function itemsPerInterval(intervals: WallSpan[], count: number): number[] {
  const lengths = intervals.map(([a, b]) => b - a);
  const total = lengths.reduce((s, l) => s + l, 0);
  if (total <= 0) return intervals.map(() => 0);
  const raw = lengths.map((l) => (count * l) / total);
  const counts = raw.map(Math.floor);
  let left = count - counts.reduce((s, c) => s + c, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((p, q) => q[0] - p[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    counts[i]++;
    left--;
  }
  return counts;
}

/**
 * Places N artworks along one wall run. Without windows: the run is split into N equal-length slots and each
 * artwork is centered within its own slot, width-fit (aspect preserved) to that slot's available space — with
 * a single item this reduces exactly to "centered on the whole run". With windows (`blocked` spans), the same
 * even split happens per free stretch of wall (freeWallIntervals), the items shared out by stretch length, so
 * no artwork lands on a window. Curator-dragged items (alongFraction) keep their spot, nudged off windows.
 */
export function placeArtworksAlongWall(
  run: WallRunGeometry,
  wallHeight: number,
  items: WallPlacementInput[],
  blocked: WallSpan[] = []
): WallPlacement[] {
  if (items.length === 0) return [];

  const runLength = run.end - run.start;
  const interior = -run.outward;
  let intervals = freeWallIntervals(run, blocked);
  // A wall that is nearly all glass: fall back to the whole run rather than dropping its artworks.
  if (!intervals.length) intervals = [[run.start, run.end]];
  const counts = itemsPerInterval(intervals, items.length);
  const slots: { center: number; length: number }[] = [];
  intervals.forEach(([a, b], k) => {
    const slot = (b - a) / Math.max(counts[k], 1);
    for (let j = 0; j < counts[k]; j++) slots.push({ center: a + slot * (j + 0.5), length: slot });
  });

  return items.map((item, i) => {
    const maxWidth = Math.max(0.6, slots[i].length - 2 * WALL_CLEARANCE - 0.4);
    let height = item.height;
    if (height * item.aspect > maxWidth) height = maxWidth / item.aspect;
    height = Math.min(height, wallHeight - MIN_CEILING_MARGIN);
    const slotCenter =
      item.alongFraction != null
        ? clampAlongCenter(run, height * item.aspect, run.start + item.alongFraction * runLength, blocked)
        : slots[i].center;
    const hangCenterY =
      item.heightYOverride != null
        ? Math.max(height / 2, Math.min(item.heightYOverride, wallHeight - height / 2 - CEILING_HEADROOM))
        : height / 2 + FLOOR_CLEARANCE;

    let x: number;
    let z: number;
    let rotationY: number;
    if (run.orientation === "horizontal") {
      x = slotCenter;
      z = run.fixed + interior * WALL_CLEARANCE;
      rotationY = run.outward === -1 ? 0 : Math.PI;
    } else {
      x = run.fixed + interior * WALL_CLEARANCE;
      z = slotCenter;
      rotationY = run.outward === -1 ? Math.PI / 2 : -Math.PI / 2;
    }

    return { position: [x, hangCenterY, z], rotationY, height };
  });
}
