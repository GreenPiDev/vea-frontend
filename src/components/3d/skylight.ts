// A raised ceiling with a skylight (sergi-premium-salonlar.md Adım 1): the room keeps a low band of ceiling
// along its walls (the soffit, at `wallHeight`), and inside it the ceiling opens into a lit vault closed by a
// glazed lattice.
//
// `wallHeight` stays the soffit's height on purpose: hanging, labels, picture lamps, AO, collisions and walking
// all stop there, so none of them has to know about the vault above.
//
// This file is the geometry, as plain data: where the opening and the glass are, the vault's cross-section,
// the lattice's beams. The light is skylightLight.ts, the meshes skylightGeometry.ts. (Don't add a
// `Skylight.tsx` — macOS's case-insensitive FS treats it as this file; the component is SkylightVault.tsx.)
//
// Pure; tested in skylight.test.ts.

import type { FloorRect } from "./balcony";

export interface SkylightSpec {
  /** Width of the low ceiling band along the walls (m), from the walls' inner faces. */
  margin: number;
  /** How far the vault rises above the band (m). */
  rise: number;
  /** `cove` = an upstand, a shadow gap and a curve up to the glass; `well` = plain vertical sides. */
  transition: "cove" | "well";
  /** `frosted` = an evenly glowing pane (no view, no photo download); `sky` = clear glass onto the room's panorama. */
  glass: "frosted" | "sky";
  /** Square grid, three-way triangular lattice, or tilted parallel slats. */
  lattice: "grid" | "triangle" | "louver";
  /** Distance between beams (m). */
  spacing: number;
  /** Beam colour (hex). */
  color: string;
}

export interface Skylight extends SkylightSpec {
  /** The hole in the ceiling, at the soffit's height. */
  opening: FloorRect;
  /** Soffit height = the room's wallHeight (m). */
  openingY: number;
  /** The glazing, at `glassY`. Smaller than the opening under a cove. */
  glazing: FloorRect;
  glassY: number;
}

/** One lattice beam: a straight box under the glass, between two points on the floor plan. */
export interface LatticeBeam {
  from: [number, number];
  to: [number, number];
  width: number;
  depth: number;
  /** Rotation around its own axis (radians) — louvre slats only. */
  tilt: number;
}

/** A point of the vault's cross-section: `inset` from the opening's edge toward the middle, height above the soffit. */
export interface VaultPoint {
  inset: number;
  y: number;
  /** Darkens the segment starting here (shadow gaps). */
  shade: number;
}

export const SKYLIGHT_MARGIN_MIN = 0.8;
export const SKYLIGHT_RISE_MIN = 0.4;
export const SKYLIGHT_RISE_MAX = 4;
export const SKYLIGHT_SPACING_MIN = 0.4;
export const SKYLIGHT_SPACING_MAX = 3;
/** An opening narrower than this isn't worth building — the room keeps its flat ceiling. */
export const SKYLIGHT_MIN_OPENING = 2;

/** The glass sits this far above the vault's top edge, behind the lattice's perimeter frame. */
const GLASS_REVEAL = 0.05;
/** Share of the opening's half-width a cove may take on each side. */
const COVE_MAX_SHARE = 0.4;
const COVE_FLAT = 0.35;
const GAP_HEIGHT = 0.05;
const GAP_DEPTH = 0.04;
const COVE_SEGMENTS = 14;
const WELL_SEGMENTS = 8;

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
const inset = (r: FloorRect, by: number): FloorRect => ({ minX: r.minX + by, maxX: r.maxX - by, minZ: r.minZ + by, maxZ: r.maxZ - by });

/** How far the cove reaches in from the opening's edge before the glass starts (m). 0 for a well. */
function coveInset(spec: SkylightSpec, opening: FloorRect): number {
  if (spec.transition === "well") return 0;
  const half = Math.min(opening.maxX - opening.minX, opening.maxZ - opening.minZ) / 2;
  return Math.min(spec.rise * 0.9 + COVE_FLAT, half * COVE_MAX_SHARE);
}

/**
 * Fits a skylight into a room (`inner` = the floor between the walls' inner faces). Out-of-range values are
 * clamped; null when the room is too small to leave a useful opening.
 */
export function resolveSkylight(spec: SkylightSpec, inner: FloorRect, wallHeight: number): Skylight | null {
  const shortest = Math.min(inner.maxX - inner.minX, inner.maxZ - inner.minZ);
  const maxMargin = (shortest - SKYLIGHT_MIN_OPENING) / 2;
  if (maxMargin < SKYLIGHT_MARGIN_MIN) return null;
  const fitted: SkylightSpec = {
    ...spec,
    margin: clamp(spec.margin, SKYLIGHT_MARGIN_MIN, maxMargin),
    rise: clamp(spec.rise, SKYLIGHT_RISE_MIN, SKYLIGHT_RISE_MAX),
    spacing: clamp(spec.spacing, SKYLIGHT_SPACING_MIN, SKYLIGHT_SPACING_MAX),
  };
  const opening = inset(inner, fitted.margin);
  return {
    ...fitted,
    opening,
    openingY: wallHeight,
    glazing: inset(opening, coveInset(fitted, opening)),
    glassY: wallHeight + fitted.rise + GLASS_REVEAL,
  };
}

export function insideRect(r: FloorRect, x: number, z: number, grow = 0): boolean {
  return x > r.minX - grow && x < r.maxX + grow && z > r.minZ - grow && z < r.maxZ + grow;
}

/** The vault's cross-section, from the opening's edge up to the glazing's edge. */
export function vaultProfile(s: Skylight): VaultPoint[] {
  const points: VaultPoint[] = [];
  if (s.transition === "well") {
    for (let i = 0; i <= WELL_SEGMENTS; i++) points.push({ inset: 0, y: (s.rise * i) / WELL_SEGMENTS, shade: 1 });
    // Closes the reveal between the well's top and the glass.
    points.push({ inset: 0, y: s.rise + GLASS_REVEAL, shade: 1 });
    return points;
  }
  const total = s.glazing.minX - s.opening.minX;
  const upstand = Math.min(0.45, s.rise * 0.35);
  const gapTop = upstand + GAP_HEIGHT;
  points.push({ inset: 0, y: 0, shade: 1 }, { inset: 0, y: upstand / 2, shade: 1 });
  // Shadow gap: a thin dark slot that separates the upstand from the curve.
  points.push({ inset: 0, y: upstand, shade: 0.2 }, { inset: -GAP_DEPTH, y: upstand, shade: 0.12 });
  points.push({ inset: -GAP_DEPTH, y: gapTop, shade: 0.2 });
  const flat = Math.min(COVE_FLAT, total * 0.4);
  const run = total - flat;
  for (let i = 0; i <= COVE_SEGMENTS; i++) {
    const a = (i / COVE_SEGMENTS) * (Math.PI / 2);
    points.push({ inset: run * (1 - Math.cos(a)), y: gapTop + (s.rise - gapTop) * Math.sin(a), shade: 1 });
  }
  points.push({ inset: total, y: s.rise, shade: 1 });
  return points;
}

const BEAM_SIZE: Record<SkylightSpec["lattice"], { width: number; depth: number }> = {
  grid: { width: 0.07, depth: 0.09 },
  triangle: { width: 0.1, depth: 0.28 },
  louver: { width: 0.035, depth: 0.24 },
};
const FRAME_WIDTH = 0.1;
const LOUVER_TILT = (35 * Math.PI) / 180;
const LOUVER_MAX_SPACING = 0.45;
const PURLIN_SPACING = 3;

/** Liang–Barsky: the part of the infinite line p + t·d inside `r`, or null. */
function clipLine(r: FloorRect, px: number, pz: number, dx: number, dz: number): [[number, number], [number, number]] | null {
  let t0 = -Infinity;
  let t1 = Infinity;
  for (const [p, d, lo, hi] of [
    [px, dx, r.minX, r.maxX],
    [pz, dz, r.minZ, r.maxZ],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (p < lo || p > hi) return null;
      continue;
    }
    const a = (lo - p) / d;
    const b = (hi - p) / d;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
  }
  if (t1 - t0 < 0.02) return null;
  return [
    [px + dx * t0, pz + dz * t0],
    [px + dx * t1, pz + dz * t1],
  ];
}

/** All beams of the lattice, including the frame around the glazing. */
export function latticeBeams(s: Skylight): LatticeBeam[] {
  const g = s.glazing;
  const w = g.maxX - g.minX;
  const d = g.maxZ - g.minZ;
  const cx = (g.minX + g.maxX) / 2;
  const cz = (g.minZ + g.maxZ) / 2;
  const size = BEAM_SIZE[s.lattice];
  const beams: LatticeBeam[] = [];
  const add = (from: [number, number], to: [number, number], o: Partial<LatticeBeam> = {}) =>
    beams.push({ from, to, ...size, tilt: 0, ...o });

  const f = FRAME_WIDTH / 2;
  const frame = { width: FRAME_WIDTH, depth: s.lattice === "louver" ? 0.12 : size.depth + 0.01 };
  add([g.minX, g.minZ + f], [g.maxX, g.minZ + f], frame);
  add([g.minX, g.maxZ - f], [g.maxX, g.maxZ - f], frame);
  add([g.minX + f, g.minZ], [g.minX + f, g.maxZ], frame);
  add([g.maxX - f, g.minZ], [g.maxX - f, g.maxZ], frame);

  // Whole panes only: the count is rounded so the pattern meets the frame evenly on every side.
  const inner = (length: number, spacing: number) => {
    const n = Math.max(1, Math.round(length / spacing));
    return Array.from({ length: n - 1 }, (_, i) => (length * (i + 1)) / n);
  };
  if (s.lattice === "grid") {
    for (const x of inner(w, s.spacing)) add([g.minX + x, g.minZ], [g.minX + x, g.maxZ]);
    for (const z of inner(d, s.spacing)) add([g.minX, g.minZ + z], [g.maxX, g.minZ + z]);
  } else if (s.lattice === "triangle") {
    // Three families of parallel lines through a triangular lattice: every crossing joins all three.
    for (const angle of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
      const dx = Math.cos(angle);
      const dz = Math.sin(angle);
      const reach = Math.ceil((w + d) / s.spacing);
      for (let k = -reach; k <= reach; k++) {
        const line = clipLine(g, cx - dz * k * s.spacing, cz + dx * k * s.spacing, dx, dz);
        if (line) add(line[0], line[1]);
      }
    }
  } else {
    // Slats run across the short side, held by a few purlins along the long one.
    const alongX = w <= d;
    for (const t of inner(alongX ? d : w, Math.min(s.spacing, LOUVER_MAX_SPACING))) {
      if (alongX) add([g.minX, g.minZ + t], [g.maxX, g.minZ + t], { tilt: LOUVER_TILT });
      else add([g.minX + t, g.minZ], [g.minX + t, g.maxZ], { tilt: LOUVER_TILT });
    }
    for (const t of inner(alongX ? w : d, PURLIN_SPACING)) {
      const purlin = { width: 0.08, depth: 0.14 };
      if (alongX) add([g.minX + t, g.minZ], [g.minX + t, g.maxZ], purlin);
      else add([g.minX, g.minZ + t], [g.maxX, g.minZ + t], purlin);
    }
  }
  return beams;
}

/** Share of the glazing the beams leave open, seen from straight below (0..1). */
export function glazingShare(s: Skylight, samples = 96): number {
  const beams = latticeBeams(s).map((b) => {
    const dx = b.to[0] - b.from[0];
    const dz = b.to[1] - b.from[1];
    const len = Math.hypot(dx, dz);
    const half = (b.width * Math.cos(b.tilt) + b.depth * Math.abs(Math.sin(b.tilt))) / 2;
    return { nx: -dz / len, nz: dx / len, at: (-dz * b.from[0] + dx * b.from[1]) / len, half };
  });
  const g = s.glazing;
  let open = 0;
  for (let i = 0; i < samples; i++) {
    for (let j = 0; j < samples; j++) {
      const x = g.minX + ((g.maxX - g.minX) * (i + 0.5)) / samples;
      const z = g.minZ + ((g.maxZ - g.minZ) * (j + 0.5)) / samples;
      // Every beam spans the whole glazing along its own line, so distance to the line is enough.
      if (beams.every((b) => Math.abs(x * b.nx + z * b.nz - b.at) > b.half)) open++;
    }
  }
  return open / (samples * samples);
}

/** Ceiling fixtures of a skylit room nobody placed lamps in: a ring along the middle of the low band. */
export function soffitSpots(s: Skylight, spacing = 3.5): [number, number][] {
  const r = inset(s.opening, -s.margin / 2);
  const corners: [number, number][] = [
    [r.minX, r.minZ],
    [r.maxX, r.minZ],
    [r.maxX, r.maxZ],
    [r.minX, r.maxZ],
  ];
  return corners.flatMap(([x, z], i) => {
    const [nx, nz] = corners[(i + 1) % 4];
    const n = Math.max(1, Math.round(Math.hypot(nx - x, nz - z) / spacing));
    return Array.from({ length: n }, (_, k): [number, number] => [x + ((nx - x) * k) / n, z + ((nz - z) * k) / n]);
  });
}

/**
 * How much direct sun gets through the lattice, per point of the glazing (row-major, u along x, v along z, 0..1).
 * Beams are deep, so a slanting sun casts a wider shadow than their width: each beam's cross-section is projected
 * onto the glass along the sun. `sun` points toward the sun; `blur` (m) smears the shadows, as frosted glass does.
 */
export function skylightSunMask(s: Skylight, sun: { x: number; y: number; z: number }, size: number, blur = 0): Float32Array {
  const g = s.glazing;
  const w = g.maxX - g.minX;
  const d = g.maxZ - g.minZ;
  const mask = new Float32Array(size * size).fill(1);
  if (sun.y <= 1e-3) return mask.fill(0);
  for (const b of latticeBeams(s)) {
    const dx = b.to[0] - b.from[0];
    const dz = b.to[1] - b.from[1];
    const len = Math.hypot(dx, dz);
    const nx = -dz / len;
    const nz = dx / len;
    const at = b.from[0] * nx + b.from[1] * nz;
    // Same placement as skylightGeometry.ts's addLattice: across = n turned by the tilt, hung under the glass.
    const cos = Math.cos(b.tilt);
    const sin = Math.sin(b.tilt);
    const drop = b.tilt ? (b.depth * cos + b.width * sin) / 2 : b.depth / 2;
    const slope = (sun.x * nx + sun.z * nz) / sun.y;
    let lo = Infinity;
    let hi = -Infinity;
    for (const u of [-b.width / 2, b.width / 2]) {
      for (const v of [-b.depth / 2, b.depth / 2]) {
        const side = u * cos + v * sin;
        const below = drop + v * cos - u * sin;
        // A ray toward the sun from this corner meets the glass here.
        const hit = at + side + below * slope;
        lo = Math.min(lo, hit);
        hi = Math.max(hi, hit);
      }
    }
    // Box filter across the beam, as wide as a texel is in that direction (or as the blur).
    const half = Math.max((Math.abs(nx) * w + Math.abs(nz) * d) / size, blur) / 2;
    for (let j = 0; j < size; j++) {
      const z = g.minZ + (d * (j + 0.5)) / size;
      for (let i = 0; i < size; i++) {
        const t = (g.minX + (w * (i + 0.5)) / size) * nx + z * nz;
        const covered = Math.min(hi, t + half) - Math.max(lo, t - half);
        if (covered > 0) mask[j * size + i] *= 1 - Math.min(covered / (2 * half), 1);
      }
    }
  }
  return mask;
}
