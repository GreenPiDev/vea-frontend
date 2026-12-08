// Ceiling light for a room whose fixtures are hidden (template checkbox "Tavan lambalarını göster" off, 2026-12-08).
//
// Hiding the lamps must not change how bright the room is — but lighting it from the hidden lamps' own positions
// leaves pools of light on the floor under nothing (user feedback). So the light is redistributed instead: a
// staggered (honeycomb) grid of weak sources just under the ceiling, as many as the shader has slots
// (MAX_CEILING_LIGHTS), pulled in from the walls until walls/floor matches the real lamps, then scaled so the
// floor's average irradiance equals theirs. Close spacing + overlapping wide lobes = an even, pool-free wash, like a
// luminous ceiling. Same uniform array, same bake, same per-frame cost as visible lamps; this runs once per room.
//
// Pure; tested in hiddenCeilingLights.test.ts.
import type { RoomLayout } from "./galleryLayout";
import type { CeilingLight } from "./ceilingLight";
import { averageFixtureIrradiance } from "./ceilingBounce";

/**
 * Sources sit this far *above* their ceiling plane (the ceiling, or a mezzanine slab's underside). Hung under it
 * like a fixture, each one's uplight (CEILING_LIGHT_UPLIGHT) left a bright halo on the ceiling — a lamp-shaped
 * spot with no lamp (user feedback). Above it, the downward-facing ceiling gets nothing (N·L < 0), floor and walls
 * the same as before; the ceiling is still lit by the bounce (ceilingBounce.ts). Stays under a slab's mid-plane,
 * so slabVisibility doesn't block it.
 */
const ABOVE = 0.05;
/** Largest grid inset tried: past this the room's edges go visibly darker than its middle. */
const MAX_INSET = 0.5;

type EvenLayout = Pick<RoomLayout, "room" | "wallHeight" | "floorCells" | "mezzanine">;
type GridPoint = { x: number; z: number; i: number; j: number };

/**
 * About `target` points over the room's bounding box shrunk by `inset` (fraction of its size; 0 = an even grid
 * whose cells reach the walls), matching its aspect, rows staggered, kept inside a drawn room's floor plan.
 */
function gridPoints(layout: EvenLayout, target: number, inset: number): GridPoint[] {
  const [cx, cz] = layout.room.center;
  const [w0, d0] = layout.room.size;
  const w = w0 * (1 - inset);
  const d = d0 * (1 - inset);
  const nx = Math.max(1, Math.round(Math.sqrt((target * w0) / d0)));
  const nz = Math.max(1, Math.floor(target / nx));
  const cells = layout.floorCells ? new Set(layout.floorCells.map((c) => `${c.x},${c.z}`)) : null;
  const points: GridPoint[] = [];
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      // Staggered rows (honeycomb): the darkest spot between sources is closer to one than on a square grid.
      const x = cx - w / 2 + (w * (i + 0.5 + (j % 2 === 0 ? -0.25 : 0.25))) / nx;
      const z = cz - d / 2 + (d * (j + 0.5)) / nz;
      if (!cells || cells.has(`${Math.floor(x)},${Math.floor(z)}`)) points.push({ x, z, i, j });
    }
  }
  return points;
}

/** Sources at the grid points, power ∝ drop² like a fixture (under a slab every other one sits at the slab). */
function sourcesAt(layout: EvenLayout, points: GridPoint[]): CeilingLight[] {
  const H = layout.wallHeight;
  const m = layout.mezzanine;
  return points.map(({ x, z, i, j }): CeilingLight => {
    const r = m?.rect;
    const overSlab = !!r && !!m && x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ;
    if (overSlab && (i + j) % 2 === 0) {
      const y = m!.underside + ABOVE;
      return { x, y, z, power: y * y };
    }
    const y = H + ABOVE;
    const drop = overSlab ? y - m!.top : y;
    return { x, y, z, power: drop * drop };
  });
}

/**
 * Replaces `fixtures` (the hidden lamps, as ceilingLightsForLayout gives them) with at most `slots` evenly spread
 * sources giving the floor the same average irradiance and the walls about the same share of it. Under a mezzanine
 * slab every other source hangs from the slab (the low gallery), the rest from the ceiling (the slab's top).
 */
export function evenCeilingLights(layout: EvenLayout, fixtures: CeilingLight[], slots: number): CeilingLight[] {
  if (fixtures.length === 0 || slots <= 0) return [];
  // A drawn (non-rectangular) room fills only part of its bounding box: ask for more points so ~`slots` survive.
  let target = slots;
  let points = gridPoints(layout, target, 0);
  for (let k = 0; k < 8 && points.length < slots * 0.75; k++) {
    const more = gridPoints(layout, Math.ceil(target * 1.25), 0);
    if (more.length > slots) break;
    target = Math.ceil(target * 1.25);
    points = more;
  }
  if (points.length === 0) return fixtures;

  // Walls: a grid reaching the walls lights them more than lamps grouped in the middle did. Pull it in (bisection
  // on the inset) until walls/floor matches the real lamps.
  const real = averageFixtureIrradiance(layout, fixtures);
  const wantShare = real.floor > 0 ? real.wall / real.floor : 0;
  const wallShare = (lights: CeilingLight[]) => {
    const e = averageFixtureIrradiance(layout, lights);
    return e.floor > 0 ? e.wall / e.floor : 0;
  };
  const at = (inset: number) => {
    const p = gridPoints(layout, target, inset);
    return sourcesAt(layout, p.length > 0 && p.length <= slots ? p : points);
  };
  let unit = at(0);
  if (wallShare(unit) > wantShare) {
    let lo = 0;
    let hi = MAX_INSET;
    for (let k = 0; k < 12; k++) {
      const mid = (lo + hi) / 2;
      if (wallShare(at(mid)) > wantShare) lo = mid;
      else hi = mid;
    }
    unit = at(hi);
  }

  // Same average on the floor as the real lamps.
  const got = averageFixtureIrradiance(layout, unit).floor;
  const k = got > 0 ? real.floor / got : 0;
  return unit.map((l) => ({ ...l, power: l.power * k }));
}
