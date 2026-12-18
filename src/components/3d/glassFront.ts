// A glass front (sergi-premium-salonlar.md Adım 9): one whole wall of the room becomes a glazed facade leaning outward
// from the floor line to the ceiling, on round steel columns, with a terrace outside.
//
// One bay is a sliding door standing open, so the terrace can be walked; railings and the building's outer wall close
// it off (glassFrontBarriers). The wall stays in RoomLayout.walls but isn't drawn, lit or hung on; the room's
// ceiling and side walls reach out to the glass (GalleryRoom's GlassFrontShell). Everything is described in the
// front's own frame: s along the wall from its middle, y up, o outward from the wall's centre line.
//
// Light: the glass is one more area light and sun window for windowLight.ts / sunLight.ts, whose maths never assumed
// an upright plane. The sun mask holds the shadows of everything in front of or behind the glass — mullions, columns,
// the concrete pier — shifted along the sun, so the pattern on the floor matches the steel one sees.
//
// This file is data only; meshes are glassFrontGeometry.ts. Pure; tested in glassFront.test.ts.

import * as THREE from "three";
import type { RailingRun } from "./balcony";
import type { ColliderBox, RoomFootprint } from "./galleryLayout";
import { DAYLIGHT_DESATURATION, DAYLIGHT_WINDOW_GAIN, GLASS_FRONT_SUN } from "./sceneLighting";
import type { SunWindow } from "./sunLight";
import { GLASS_ABSORPTION } from "./windowGeometry";
import { hemisphereRadiance, type WindowLight } from "./windowLight";

export type GlassFrontWall = "north" | "south" | "east" | "west";

export interface GlassFrontSpec {
  wallId: GlassFrontWall;
  /** How far the glass leans out at the ceiling (m). */
  lean: number;
  /** A leaning concrete pier among the columns. */
  pier?: boolean;
}

export interface GlassFront extends GlassFrontSpec {
  /** The wall's middle on its centre line. */
  centre: [number, number];
  /** Unit directions on the floor plan. */
  along: [number, number];
  out: [number, number];
  /** Half the width between the side walls' inner faces (m). */
  half: number;
  height: number;
}

export const GLASS_FRONT_LEAN_MIN = 0.4;
export const GLASS_FRONT_LEAN_MAX = 3;
/** The glass starts this far outside the wall's centre line. */
export const GLASS_BASE = 0.06;

/** Glazing bars. */
const BAY = 1.5;
const TRANSOM_SPACING = 1.5;
export const MULLION = { width: 0.06, depth: 0.15 };
export const TRANSOM = { height: 0.05, depth: 0.1 };
/** Round columns: every second bay, this far inside the glass (m, along its normal). */
export const COLUMN_RADIUS = 0.085;
export const COLUMN_INSET = 0.42;
/** The open door reaches the first transom at least this high (m), or the head of the glass. */
const DOOR_MIN_HEIGHT = 2.1;
/** Terrace: how far it reaches out from the wall line and past the room's sides (m). */
export const TERRACE = { depth: 5.5, beyond: 3 };
/** Railings stand this far in from the terrace's edge. */
const RAILING_INSET = 0.1;
/** Nobody should put their head through the leaning glass from outside: the barrier reaches out to where it is this high. */
const HEAD_CLEARANCE = 1.85;
/** The concrete pier: size along the wall, thickness, inner face's distance from the glass. */
export const PIER = { width: 1.1, thickness: 0.3, inset: 0.5 };

const FRAMES: Record<GlassFrontWall, { along: [number, number]; out: [number, number] }> = {
  north: { along: [1, 0], out: [0, -1] },
  south: { along: [1, 0], out: [0, 1] },
  east: { along: [0, 1], out: [1, 0] },
  west: { along: [0, 1], out: [-1, 0] },
};

export function resolveGlassFront(spec: GlassFrontSpec, room: RoomFootprint, height: number, wallThickness: number): GlassFront {
  const { along, out } = FRAMES[spec.wallId];
  const [w, d] = room.size;
  const [length, across] = along[0] ? [w, d] : [d, w];
  return {
    ...spec,
    lean: Math.min(Math.max(spec.lean, GLASS_FRONT_LEAN_MIN), GLASS_FRONT_LEAN_MAX),
    centre: [room.center[0] + (out[0] * across) / 2, room.center[1] + (out[1] * across) / 2],
    along,
    out,
    half: (length - wallThickness) / 2,
    height,
  };
}

/** World point of front coordinates. */
export function frontPoint(f: GlassFront, s: number, y: number, o: number): THREE.Vector3 {
  return new THREE.Vector3(f.centre[0] + f.along[0] * s + f.out[0] * o, y, f.centre[1] + f.along[1] * s + f.out[1] * o);
}

/** World direction of front components. */
export function frontDirection(f: GlassFront, s: number, y: number, o: number): THREE.Vector3 {
  return new THREE.Vector3(f.along[0] * s + f.out[0] * o, y, f.along[1] * s + f.out[1] * o);
}

/** The glass plane: up the slope, its inward normal, and the slope's length. */
export function glassPlane(f: GlassFront) {
  const length = Math.hypot(f.lean, f.height);
  return {
    length,
    up: frontDirection(f, 0, f.height / length, f.lean / length),
    normal: frontDirection(f, 0, f.lean / length, -f.height / length),
  };
}

const evenly = (from: number, to: number, spacing: number) => {
  const n = Math.max(1, Math.round((to - from) / spacing));
  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
};

export interface FrontParts {
  /** s of every mullion, the end ones included. */
  mullions: number[];
  /** Height up the slope of the transoms between sill and head. */
  transoms: number[];
  /** s of the round columns. */
  columns: number[];
  /** s of the pier's middle, or null. */
  pier: number | null;
  /** The open door bay: between two mullions, up to `top` along the slope. */
  door: { from: number; to: number; top: number };
}

/** Where everything stands. Columns line up with mullions; the pier takes the place of one. */
export function frontParts(f: GlassFront): FrontParts {
  const edge = f.half - MULLION.width / 2;
  const mullions = evenly(-edge, edge, BAY);
  const transoms = evenly(0, glassPlane(f).length, TRANSOM_SPACING).slice(1, -1);
  const inner = mullions.slice(1, -1).filter((_, i) => i % 2 === 0);
  // A third of the way along, as far as a column allows.
  const want = -f.half / 3;
  const pier = f.pier && inner.length > 1 ? inner.reduce((best, s) => (Math.abs(s - want) < Math.abs(best - want) ? s : best)) : null;
  const columns = inner.filter((s) => pier === null || Math.abs(s - pier) > PIER.width / 2 + 0.3);
  // The door: a bay clear of the pier, nearest to a quarter of the way along the other half.
  const bays = mullions.slice(0, -1).map((from, i) => ({ from, to: mullions[i + 1] }));
  const clear = bays.filter((b) => pier === null || b.to < pier - PIER.width / 2 - 0.2 || b.from > pier + PIER.width / 2 + 0.2);
  const off = (b: { from: number; to: number }) => Math.abs((b.from + b.to) / 2 - f.half / 4);
  const bay = (clear.length ? clear : bays).reduce((best, b) => (off(b) < off(best) ? b : best));
  const { length } = glassPlane(f);
  const top = transoms.find((v) => (v * f.height) / length >= DOOR_MIN_HEIGHT) ?? length;
  return { mullions, transoms, columns, pier, door: { ...bay, top } };
}

/** Horizontal distance from the glass line of something standing `inset` inside the glass (along its normal), at the floor. */
export function insetAtFloor(f: GlassFront, inset: number): number {
  return (inset * glassPlane(f).length) / f.height;
}

/** World footprint of a rectangle in front coordinates. */
function frontBox(f: GlassFront, s0: number, s1: number, o0: number, o1: number): ColliderBox {
  const a = frontPoint(f, s0, 0, o0);
  const b = frontPoint(f, s1, 0, o1);
  return { minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z) };
}

/** The terrace's three open edges, for the balustrade. */
export function terraceRailings(f: GlassFront): RailingRun[] {
  const half = f.half + TERRACE.beyond - RAILING_INSET;
  const o = TERRACE.depth - RAILING_INSET;
  const p = (s: number, at: number): [number, number] => {
    const v = frontPoint(f, s, 0, at);
    return [v.x, v.z];
  };
  return [
    { from: p(-half, 0.3), to: p(-half, o) },
    { from: p(-half, o), to: p(half, o) },
    { from: p(half, o), to: p(half, 0.3) },
  ];
}

/**
 * What stands in for the wall, as collision boxes: `glass` either side of the open door (seen through, not walked
 * through), and `edges` around the terrace — its railings and the building's outer wall beside the glass.
 */
export function glassFrontBarriers(f: GlassFront): { glass: ColliderBox[]; edges: ColliderBox[] } {
  const { door } = frontParts(f);
  const out = GLASS_BASE + (f.lean * Math.min(HEAD_CLEARANCE, f.height)) / f.height + 0.05;
  const end = f.half + 0.15;
  const half = f.half + TERRACE.beyond;
  const rail = 0.06;
  return {
    glass: [frontBox(f, -end, door.from, -0.15, out), frontBox(f, door.to, end, -0.15, out)],
    edges: [
      frontBox(f, -half, -f.half, -0.3, 0.08),
      frontBox(f, f.half, half, -0.3, 0.08),
      ...terraceRailings(f).map(({ from, to }) => ({
        minX: Math.min(from[0], to[0]) - rail,
        maxX: Math.max(from[0], to[0]) + rail,
        minZ: Math.min(from[1], to[1]) - rail,
        maxZ: Math.max(from[1], to[1]) + rail,
      })),
    ],
  };
}

/** What a visitor bumps into besides the barriers: the feet of the columns and the pier. */
export function glassFrontColliders(f: GlassFront): ColliderBox[] {
  const { columns, pier } = frontParts(f);
  const box = (s: number, o: number, hs: number, ho: number) => frontBox(f, s - hs, s + hs, o - ho, o + ho);
  const at = (inset: number) => GLASS_BASE - insetAtFloor(f, inset);
  return [
    ...columns.map((s) => box(s, at(COLUMN_INSET), COLUMN_RADIUS + 0.02, COLUMN_RADIUS + 0.02)),
    ...(pier !== null ? [box(pier, at(PIER.inset + PIER.thickness / 2), PIER.width / 2, PIER.thickness / 2 + 0.03)] : []),
  ];
}

/**
 * Share of the sun getting through, per point of the glass (row-major, u along s, v up the slope, 0..1). `sun` points
 * toward the sun. A bar standing off the glass shades the spot where a ray from it toward the sun crosses the glass.
 */
export function glassFrontSunMask(f: GlassFront, sun: THREE.Vector3, size: number): Float32Array {
  const { up, normal, length } = glassPlane(f);
  const mask = new Float32Array(size * size);
  const depth = -sun.dot(normal);
  if (depth <= 1e-3) return mask;
  const width = 2 * f.half;
  const ds = sun.dot(frontDirection(f, 1, 0, 0)) / depth;
  const dv = sun.dot(up) / depth;
  const { mullions, transoms, columns, pier, door } = frontParts(f);
  /** [centre − half, centre + half] of a bar running from `near` to `far` inside the glass, swept along the sun. */
  const swept = (c: number, half: number, near: number, far: number, slope: number): [number, number] => [
    c - half + Math.min(near * slope, far * slope),
    c + half + Math.max(near * slope, far * slope),
  ];
  const acrossS = [
    ...mullions.map((s) => swept(s, MULLION.width / 2, 0, MULLION.depth, ds)),
    ...columns.map((s) => swept(s, COLUMN_RADIUS, COLUMN_INSET, COLUMN_INSET, ds)),
    ...(pier !== null ? [swept(pier, PIER.width / 2, PIER.inset, PIER.inset + PIER.thickness, ds)] : []),
  ];
  const across = (bars: number[]) => bars.map((v) => swept(v, TRANSOM.height / 2, 0, TRANSOM.depth, dv));
  const open = (bars: [number, number][], at: number, texel: number) =>
    bars.reduce((k, [lo, hi]) => k * (1 - Math.min(Math.max(Math.min(hi, at + texel / 2) - Math.max(lo, at - texel / 2), 0) / texel, 1)), 1);
  const cols = Array.from({ length: size }, (_, i) => open(acrossS, (width * (i + 0.5)) / size - f.half, width / size));
  const rowsFor = (bars: [number, number][]) => Array.from({ length: size }, (_, j) => open(bars, (length * (j + 0.5)) / size, length / size));
  const rows = rowsFor(across(transoms));
  // The open door has no transoms below its head.
  const doorRows = rowsFor(across(transoms.filter((v) => v >= door.top)));
  for (let i = 0; i < size; i++) {
    const s = (width * (i + 0.5)) / size - f.half;
    const mine = s > door.from && s < door.to ? doorRows : rows;
    for (let j = 0; j < size; j++) mask[j * size + i] = cols[i] * mine[j] * GLASS_FRONT_SUN;
  }
  return mask;
}

/** Share of the glass that mullions and transoms leave clear, seen straight on. */
function clearShare(f: GlassFront): number {
  const { mullions, transoms } = frontParts(f);
  return (1 - (mullions.length * MULLION.width) / (2 * f.half)) * (1 - (transoms.length * TRANSOM.height) / glassPlane(f).length);
}

/** The glass as an area light (setWindowLights), coloured by the view. */
export function glassFrontLight(f: GlassFront, panoramaId: string, rotationY: number): WindowLight {
  const { normal, length } = glassPlane(f);
  const [a, b, c, d] = [
    frontPoint(f, -f.half, 0, GLASS_BASE),
    frontPoint(f, f.half, 0, GLASS_BASE),
    frontPoint(f, f.half, f.height, GLASS_BASE + f.lean),
    frontPoint(f, -f.half, f.height, GLASS_BASE + f.lean),
  ];
  const faces = b.clone().sub(a).cross(d.clone().sub(a)).dot(normal) > 0;
  const sky = hemisphereRadiance(panoramaId, rotationY, normal.clone().negate());
  const grey = 0.2126 * sky[0] + 0.7152 * sky[1] + 0.0722 * sky[2];
  const share = clearShare(f);
  const radiance = sky.map(
    (v, i) => (v + (grey - v) * DAYLIGHT_DESATURATION) * share * DAYLIGHT_WINDOW_GAIN * (1 - GLASS_ABSORPTION[i])
  ) as [number, number, number];
  return { corners: faces ? [a, b, c, d] : [a, d, c, b], normal, radiance, area: 2 * f.half * length, share: share * GLASS_FRONT_SUN };
}

/** The glass as a sun window (sunLight.ts). */
export function glassFrontSunWindow(f: GlassFront, sun: THREE.Vector3, maskSize: number): SunWindow {
  const { up, normal, length } = glassPlane(f);
  return {
    origin: frontPoint(f, -f.half, 0, GLASS_BASE),
    uAxis: frontDirection(f, 1, 0, 0),
    vAxis: up,
    width: 2 * f.half,
    height: length,
    normal,
    mask: glassFrontSunMask(f, sun, maskSize),
  };
}
