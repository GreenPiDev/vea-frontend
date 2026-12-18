// Meshes of a glass front (glassFront.ts). Steel (mullions, transoms, round columns, glass fittings, floor grille,
// sunshade) merges into one vertex-coloured geometry; glass, pier and terrace are one each.
//
// Pure; tested in glassFront.test.ts.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  COLUMN_INSET,
  COLUMN_RADIUS,
  GLASS_BASE,
  MULLION,
  PIER,
  TERRACE,
  TRANSOM,
  frontDirection,
  frontParts,
  frontPoint,
  glassPlane,
  insetAtFloor,
  type GlassFront,
} from "./glassFront";

const STEEL = new THREE.Color("#4d5052");
const STEEL_DARK = new THREE.Color("#2a2c2e");
const FITTING = new THREE.Color("#9a9da0");
const SLOT = new THREE.Color("#0b0b0c");

/** Terrace slab: a hair under the room's floor, so the two never share a plane. */
const SLAB = { y: -0.004, thickness: 0.25 };
/** Roof edge above the ceiling, seen from the terrace. */
const PARAPET = 0.45;
/** Thickness of the side walls where they follow the glass. */
const CHEEK = 0.15;
/** The sliding leaf: how far outside the glass it runs, and its frame. */
const LEAF = { offset: 0.06, frame: 0.06, depth: 0.045 };
/** Grille in the floor along the glass. */
const GRILLE = { width: 0.2, gap: 0.05, bar: 0.022 };

function coloured(g: THREE.BufferGeometry, color: THREE.Color): THREE.BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g;
  if (flat !== g) g.dispose();
  const n = flat.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colors.set([color.r, color.g, color.b], i * 3);
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  flat.deleteAttribute("uv");
  return flat;
}

/** A right-handed frame: local x along the wall, local y up the slope, local z out of the room through the glass. */
function slopeFrame(f: GlassFront) {
  const { up, normal } = glassPlane(f);
  const y = up.clone();
  const z = normal.clone().negate();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  return new THREE.Matrix4().makeBasis(x, y, z);
}

export function buildGlassFrontSteel(f: GlassFront): THREE.BufferGeometry {
  const { length, normal, up } = glassPlane(f);
  const { mullions, transoms, columns, door } = frontParts(f);
  const frame = slopeFrame(f);
  const parts: THREE.BufferGeometry[] = [];
  /** Adds a shape modelled in the slope frame, its centre `v` up the slope at `s`, `inset` inside the glass. */
  const onSlope = (g: THREE.BufferGeometry, s: number, v: number, inset: number, color: THREE.Color) => {
    const at = frontPoint(f, s, 0, GLASS_BASE).addScaledVector(up, v).addScaledVector(normal, inset);
    parts.push(coloured(g.applyMatrix4(frame).translate(at.x, at.y, at.z), color));
  };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

  for (const s of mullions) onSlope(box(MULLION.width, length, MULLION.depth), s, length / 2, MULLION.depth / 2, STEEL);
  /** A level bar across the front; below the door's head it stops either side of the opening. */
  const level = (v: number, height: number, depth: number, inset: number) => {
    const runs = v < door.top - 0.01 ? [[-f.half, door.from], [door.to, f.half]] : [[-f.half, f.half]];
    for (const [a, b] of runs) if (b - a > 0.01) onSlope(box(b - a, height, depth), (a + b) / 2, v, inset, STEEL);
  };
  for (const v of transoms) level(v, TRANSOM.height, TRANSOM.depth, TRANSOM.depth / 2);
  // Sill and head.
  for (const v of [0.06, length - 0.06]) level(v, 0.12, MULLION.depth + 0.02, MULLION.depth / 2);
  // The sliding leaf, parked over the neighbouring bay: frame and pull handle.
  const leaf = leafRect(f);
  const inset = -LEAF.offset - LEAF.depth / 2;
  for (const s of [leaf.from + LEAF.frame / 2, leaf.to - LEAF.frame / 2]) onSlope(box(LEAF.frame, leaf.top, LEAF.depth), s, leaf.top / 2, inset, STEEL_DARK);
  for (const v of [LEAF.frame / 2, leaf.top - LEAF.frame / 2]) onSlope(box(leaf.to - leaf.from, LEAF.frame, LEAF.depth), (leaf.from + leaf.to) / 2, v, inset, STEEL_DARK);
  onSlope(box(0.025, 0.6, 0.03), leaf.handle, 1.15, inset - 0.05, FITTING);
  // Its rail along the door's head.
  onSlope(box(Math.max(leaf.to, door.to) - Math.min(leaf.from, door.from), 0.06, 0.07), (Math.max(leaf.to, door.to) + Math.min(leaf.from, door.from)) / 2, door.top + 0.02, inset, STEEL_DARK);

  for (const s of columns) {
    // Runs a little past floor and ceiling: both hide its slanted ends.
    onSlope(new THREE.CylinderGeometry(COLUMN_RADIUS, COLUMN_RADIUS, length + 0.2, 20), s, length / 2, COLUMN_INSET, STEEL);
    for (const v of [...transoms]) {
      // An arm from the column to the glass, a cross-piece, and the four round clamps that hold the panes.
      const reach = COLUMN_INSET - MULLION.depth;
      onSlope(new THREE.CylinderGeometry(0.022, 0.028, reach, 10).rotateX(Math.PI / 2), s, v, MULLION.depth + reach / 2, STEEL_DARK);
      for (const k of [-1, 1]) {
        onSlope(box(0.34, 0.028, 0.022).rotateZ((k * Math.PI) / 5), s, v, MULLION.depth + 0.02, STEEL_DARK);
        for (const j of [-1, 1]) {
          const a = (k * Math.PI) / 5;
          onSlope(
            new THREE.CylinderGeometry(0.042, 0.042, 0.035, 14).rotateX(Math.PI / 2),
            s,
            v + Math.sin(a) * 0.16 * j,
            MULLION.depth + 0.035,
            FITTING
          );
          // The clamp sits at the cross-piece's tip.
          parts[parts.length - 1].translate(...frontDirection(f, Math.cos(a) * 0.16 * j * handed(f), 0, 0).toArray());
        }
      }
    }
  }

  /** Adds an upright box in the front's own frame. */
  const upright = (ds: number, dy: number, dOut: number, s: number, y: number, o: number, color: THREE.Color) => {
    const g = f.along[0] ? box(ds, dy, dOut) : box(dOut, dy, ds);
    const at = frontPoint(f, s, y, o);
    parts.push(coloured(g.translate(at.x, at.y, at.z), color));
  };
  // Floor grille: a black slot with cross bars, flush with the floor.
  const grilleAt = -0.08 - GRILLE.width / 2;
  upright(2 * f.half, 0.004, GRILLE.width, 0, 0.002, grilleAt, SLOT);
  const bars = Math.floor((2 * f.half) / GRILLE.gap);
  for (let i = 0; i < bars; i++) upright(GRILLE.bar, 0.006, GRILLE.width, -f.half + (i + 0.5) * GRILLE.gap, 0.006, grilleAt, STEEL);
  for (const side of [-1, 1]) upright(2 * f.half, 0.01, 0.016, 0, 0.005, grilleAt + (side * GRILLE.width) / 2, STEEL);

  // Door threshold: a flush plate bridging floor and terrace.
  upright(door.to - door.from, 0.008, 0.26, (door.from + door.to) / 2, 0.003, 0.07, STEEL);

  // Sunshade outside: level slats beyond the head of the glass.
  for (let i = 0; i < 6; i++) upright(2 * f.half + 0.6, 0.05, 0.12, 0, f.height + 0.02, GLASS_BASE + f.lean + 0.3 + i * 0.24, STEEL);
  for (const s of columns) upright(0.07, 0.14, 1.8, s, f.height + 0.1, GLASS_BASE + f.lean + 0.8, STEEL);

  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

/** Where the open door's leaf is parked: over the bay beside the door, on the side with more room. */
function leafRect(f: GlassFront) {
  const { door } = frontParts(f);
  const width = door.to - door.from;
  const right = f.half - door.to >= door.from + f.half;
  const from = right ? door.to : door.from - width;
  // The handle is on the edge that meets the door's jamb when closed.
  return { from, to: from + width, top: door.top, handle: right ? from + 0.12 : from + width - 0.12 };
}

/** +1 when the slope frame's local x runs along +s, else −1. */
function handed(f: GlassFront): number {
  const { up, normal } = glassPlane(f);
  return Math.sign(new THREE.Vector3().crossVectors(up, normal.clone().negate()).dot(frontDirection(f, 1, 0, 0)));
}

/** A quad given counter-clockwise or not, wound to face `n`, with uvs. */
function polygon(points: THREE.Vector3[], n: THREE.Vector3, uvs: [number, number][]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points.flatMap((p) => p.toArray()), 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(points.flatMap(() => n.toArray()), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs.flat(), 2));
  const front = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).dot(n) > 0;
  const index: number[] = [];
  for (let i = 1; i + 1 < points.length; i++) index.push(0, front ? i : i + 1, front ? i + 1 : i);
  g.setIndex(index);
  return g;
}

/** The panes (the door's opening left out) and the sliding leaf's, facing the room. */
export function buildGlassFrontPane(f: GlassFront): THREE.BufferGeometry {
  const { length, up, normal } = glassPlane(f);
  const { door } = frontParts(f);
  const leaf = leafRect(f);
  const rect = (s0: number, s1: number, v0: number, v1: number, outside = 0) => {
    const at = (s: number, v: number) => frontPoint(f, s, 0, GLASS_BASE).addScaledVector(up, v).addScaledVector(normal, -outside);
    return polygon([at(s0, v0), at(s1, v0), at(s1, v1), at(s0, v1)], normal, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  };
  const parts = [
    rect(-f.half, door.from, 0, length),
    rect(door.to, f.half, 0, length),
    ...(length - door.top > 0.01 ? [rect(door.from, door.to, door.top, length)] : []),
    rect(leaf.from, leaf.to, 0, leaf.top, LEAF.offset + LEAF.depth / 2),
  ];
  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

/**
 * The building seen from the terrace: outer wall either side of the glass, the side walls' outer faces and edges where
 * they follow it, and the roof edge. All facing out, so none of it shows from inside. Uvs in metres ÷ tile.
 */
export function buildGlassFrontExterior(f: GlassFront, tile: number): THREE.BufferGeometry {
  const { normal } = glassPlane(f);
  const parts: THREE.BufferGeometry[] = [];
  const face = (corners: [s: number, y: number, o: number][], n: THREE.Vector3) => {
    const points = corners.map(([s, y, o]) => frontPoint(f, s, y, o));
    const flat = Math.abs(n.y) > 0.9;
    parts.push(polygon(points, n, corners.map(([s, y, o]) => [(s + (flat ? 0 : o)) / tile, (flat ? o : y) / tile])));
  };
  const out = frontDirection(f, 0, 0, 1);
  const roof = f.height + PARAPET;
  const head = GLASS_BASE + f.lean;
  const end = f.half + CHEEK;
  const far = f.half + TERRACE.beyond + 0.5;
  for (const side of [-1, 1]) {
    const away = frontDirection(f, side, 0, 0);
    face([[side * end, SLAB.y, 0.01], [side * far, SLAB.y, 0.01], [side * far, roof, 0.01], [side * end, roof, 0.01]], out);
    face([[side * end, 0, 0], [side * end, 0, GLASS_BASE], [side * end, f.height, head], [side * end, f.height, 0]], away);
    face([[side * f.half, 0, GLASS_BASE], [side * end, 0, GLASS_BASE], [side * end, f.height, head], [side * f.half, f.height, head]], normal.clone().negate());
    face([[side * end, f.height, 0], [side * end, f.height, head + CHEEK], [side * end, roof, head + CHEEK], [side * end, roof, 0]], away);
  }
  face([[-end, f.height, head + CHEEK], [end, f.height, head + CHEEK], [end, roof, head + CHEEK], [-end, roof, head + CHEEK]], out);
  face([[-end, f.height, head], [end, f.height, head], [end, f.height, head + CHEEK], [-end, f.height, head + CHEEK]], new THREE.Vector3(0, -1, 0));
  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

/** Ceiling between the wall line and the head of the glass; `uvAt` maps world x/z like the room's own ceiling. */
export function buildGlassFrontCeiling(f: GlassFront, uvAt: (x: number, z: number) => [number, number]): THREE.BufferGeometry {
  const o = GLASS_BASE + f.lean;
  const points = [frontPoint(f, -f.half, f.height, 0), frontPoint(f, f.half, f.height, 0), frontPoint(f, f.half, f.height, o), frontPoint(f, -f.half, f.height, o)];
  return polygon(points, new THREE.Vector3(0, -1, 0), points.map((p) => uvAt(p.x, p.z)));
}

/** The two triangles of side wall between the wall line and the leaning glass; uvs in metres ÷ tile. */
export function buildGlassFrontCheeks(f: GlassFront, tile: number): THREE.BufferGeometry {
  const parts = [-1, 1].map((side) => {
    const s = side * f.half;
    const points = [
      frontPoint(f, s, 0, 0),
      frontPoint(f, s, 0, GLASS_BASE),
      frontPoint(f, s, f.height, GLASS_BASE + f.lean),
      frontPoint(f, s, f.height, 0),
    ];
    // World-anchored like the walls cut around windows: the scan runs on from the side wall.
    return polygon(points, frontDirection(f, -side, 0, 0), points.map((p) => [(f.out[0] ? p.x : p.z) / tile, p.y / tile]));
  });
  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

/** The leaning concrete pier; null without one. Uvs in metres ÷ tile. */
export function buildGlassFrontPier(f: GlassFront, tile: number): THREE.BufferGeometry | null {
  const { pier } = frontParts(f);
  if (pier === null) return null;
  const { length, normal, up } = glassPlane(f);
  const g = new THREE.BoxGeometry(PIER.width, length + 0.4, PIER.thickness);
  const pos = g.attributes.position;
  const nrm = g.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const u = Math.abs(nrm.getX(i)) > 0.5 ? pos.getZ(i) : pos.getX(i);
    g.attributes.uv.setXY(i, u / tile, pos.getY(i) / tile);
  }
  const at = frontPoint(f, pier, 0, GLASS_BASE).addScaledVector(up, length / 2).addScaledVector(normal, PIER.inset + PIER.thickness / 2);
  return g.applyMatrix4(slopeFrame(f)).translate(at.x, at.y, at.z);
}

/** The paved terrace outside; uvs in metres ÷ tile. */
export function buildTerrace(f: GlassFront, tile: number): THREE.BufferGeometry {
  const half = f.half + TERRACE.beyond;
  const a = frontPoint(f, -half, SLAB.y, 0.02);
  const b = frontPoint(f, half, SLAB.y, TERRACE.depth);
  const [w, d] = [Math.abs(b.x - a.x), Math.abs(b.z - a.z)];
  const g = new THREE.BoxGeometry(w, SLAB.thickness, d).translate((a.x + b.x) / 2, SLAB.y - SLAB.thickness / 2, (a.z + b.z) / 2);
  const pos = g.attributes.position;
  const nrm = g.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const top = Math.abs(nrm.getY(i)) > 0.5;
    g.attributes.uv.setXY(i, (Math.abs(nrm.getX(i)) > 0.5 ? pos.getZ(i) : pos.getX(i)) / tile, (top ? pos.getZ(i) : pos.getY(i)) / tile);
  }
  return g;
}

export const TERRACE_Y = SLAB.y;

/** Foot of a column on the floor, for tests and the plan. */
export function columnFeet(f: GlassFront): [number, number][] {
  return frontParts(f).columns.map((s) => {
    const p = frontPoint(f, s, 0, GLASS_BASE - insetAtFloor(f, COLUMN_INSET));
    return [p.x, p.z];
  });
}
