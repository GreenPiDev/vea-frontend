// Furniture made in code (sergi-premium-salonlar.md Adım 6): a marble-and-oak platform and a bent-wood bench. Sizes are
// free, files small (only surface scans), and they go through the same instancing, contact shadow, sun shadow and
// collisions as GLB pieces — a piece is addressed by a model URL of the form `builtin:platform?w=3.6&d=2.4`.
//
// Geometry only; the materials are in BuiltinFurnitureMesh.tsx (not `BuiltinFurniture.tsx`: case clash on macOS). Pure; tested in builtinFurniture.test.ts.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { FurnitureDef } from "./furniture";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type BuiltinMaterial = "marble" | "oak" | "walnut" | "concrete";
export interface BuiltinPart {
  material: BuiltinMaterial;
  geometry: THREE.BufferGeometry;
}
export interface BuiltinPiece {
  kind: "platform" | "bench";
  /** Size along the piece's own x / z (m). */
  width: number;
  depth: number;
  /** A platform's top surface (default oak, which on a light parquet floor disappears into it); ignored by a bench. */
  deck: PlatformDeck;
}
export type PlatformDeck = "oak" | "walnut" | "marble" | "concrete";
export const PLATFORM_DECKS: readonly PlatformDeck[] = ["oak", "walnut", "marble", "concrete"];

const SCHEME = "builtin:";
const LIMITS = {
  platform: { width: [1, 8], depth: [1, 8], size: [3.6, 2.4] },
  bench: { width: [0.9, 2.6], depth: [0.35, 0.7], size: [1.6, 0.46] },
} as const;

export const isBuiltinFurniture = (url: string) => url.startsWith(SCHEME);

export function builtinUrl(kind: BuiltinPiece["kind"], width: number, depth: number, deck: PlatformDeck = "oak"): string {
  return `${SCHEME}${kind}?w=${width}&d=${depth}${kind === "platform" && deck !== "oak" ? `&deck=${deck}` : ""}`;
}

/** Parses a piece's URL, sizes clamped; null for an unknown kind. */
export function parseBuiltin(url: string): BuiltinPiece | null {
  const [kind, query = ""] = url.slice(SCHEME.length).split("?");
  if (!isBuiltinFurniture(url) || (kind !== "platform" && kind !== "bench")) return null;
  const params = new URLSearchParams(query);
  const limits = LIMITS[kind];
  const read = (key: string, fallback: number, [lo, hi]: readonly [number, number]) => {
    const v = Number(params.get(key));
    return Math.min(Math.max(v > 0 ? v : fallback, lo), hi);
  };
  const deckParam = params.get("deck") as PlatformDeck | null;
  const deck = kind === "platform" && deckParam && PLATFORM_DECKS.includes(deckParam) ? deckParam : "oak";
  return { kind, width: read("w", limits.size[0], limits.width), depth: read("d", limits.size[1], limits.depth), deck };
}

/** One sits this far in from an edge (m), and has about this much of it to oneself. */
const SEAT_INSET = 0.2;
const SEAT_SPACING = 1.3;

/**
 * Seats along the edges, each looking outward — toward the walls and the works: all four sides of a platform, both long
 * sides of a bench. The visitor takes the one nearest to where they stand (seating.ts).
 */
export function builtinSeats({ kind, width, depth }: BuiltinPiece): { x: number; z: number; rotationY: number }[] {
  const along = (length: number) => {
    const n = Math.max(1, Math.round(length / SEAT_SPACING));
    return Array.from({ length: n }, (_, i) => length * ((i + 0.5) / n - 0.5));
  };
  const [ex, ez] = [width / 2 - SEAT_INSET, depth / 2 - SEAT_INSET];
  // A seat looks along its rotationY + π (Player.tsx); 0 = toward +z.
  const longSides = along(width).flatMap((x) => [
    { x, z: ez, rotationY: 0 },
    { x, z: -ez, rotationY: Math.PI },
  ]);
  if (kind === "bench") return longSides;
  return [
    ...longSides,
    ...along(depth).flatMap((z) => [
      { x: ex, z, rotationY: Math.PI / 2 },
      { x: -ex, z, rotationY: -Math.PI / 2 },
    ]),
  ];
}

/**
 * The furniture definition behind a built-in id — a placement's `furnitureId` is the piece's URL itself (vea-api checks
 * its form, isBuiltinFurnitureId). Null for a catalogue asset's id.
 */
export function builtinFurnitureDef(id: string): FurnitureDef | null {
  const piece = parseBuiltin(id);
  if (!piece) return null;
  return { id, label: id, modelUrl: id, footprint: { width: piece.width, depth: piece.depth }, isSeating: true, seats: builtinSeats(piece) };
}

/** Box with softly rounded edges and UVs in metres ÷ tile, projected along each face's axis. */
function slab(w: number, h: number, d: number, y: number, round: number, tile: number): THREE.BufferGeometry {
  const g = new RoundedBoxGeometry(w, h, d, 2, round).translate(0, y + h / 2, 0);
  const pos = g.attributes.position;
  const nrm = g.attributes.normal;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const [x, py, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const [nx, ny, nz] = [Math.abs(nrm.getX(i)), Math.abs(nrm.getY(i)), Math.abs(nrm.getZ(i))];
    if (ny >= nx && ny >= nz) uv.setXY(i, x / tile, z / tile);
    else if (nx > nz) uv.setXY(i, z / tile, py / tile);
    else uv.setXY(i, x / tile, py / tile);
  }
  return g;
}

export const PLATFORM_HEIGHT = 0.4;
const MARBLE_TILE = 1.4;
const OAK_TILE = 3;
const CONCRETE_TILE = 2;

/** A marble plinth set back under a thin marble slab, with a deck on top (oak unless asked otherwise; marble = all stone). */
function platformParts(width: number, depth: number, deck: PlatformDeck): BuiltinPart[] {
  const recess = Math.min(0.2, Math.min(width, depth) * 0.12);
  const lip = 0.09;
  const plinth = slab(width - 2 * recess, 0.3, depth - 2 * recess, 0, 0.004, MARBLE_TILE);
  const top = slab(width, 0.04, depth, 0.3, 0.005, MARBLE_TILE);
  const marble = mergeGeometries([plinth, top]);
  plinth.dispose();
  top.dispose();
  return [
    { material: "marble", geometry: marble },
    { material: deck, geometry: slab(width - 2 * lip, 0.06, depth - 2 * lip, 0.34, 0.006, deck === "marble" ? MARBLE_TILE : deck === "concrete" ? CONCRETE_TILE : OAK_TILE) },
  ];
}

export const BENCH_HEIGHT = 0.44;
const BENCH_THICKNESS = 0.045;
const BENCH_BEND = 0.13;
const BEND_SEGMENTS = 10;
const WALNUT_TILE = 1.3;
/** Gap between the bench's two boards. */
const BENCH_SLOT = 0.014;

/** Centre line of the bent board: up one leg, round the bend, across, round and down — with the normal pointing outward. */
function benchPath(width: number): { x: number; y: number; nx: number; ny: number; s: number }[] {
  const t = BENCH_THICKNESS / 2;
  const hw = width / 2 - t;
  const top = BENCH_HEIGHT - t;
  const r = BENCH_BEND;
  const out: { x: number; y: number; nx: number; ny: number; s: number }[] = [{ x: -hw, y: 0, nx: -1, ny: 0, s: 0 }];
  const push = (x: number, y: number, nx: number, ny: number) => {
    const last = out[out.length - 1];
    out.push({ x, y, nx, ny, s: last.s + Math.hypot(x - last.x, y - last.y) });
  };
  for (let i = 0; i <= BEND_SEGMENTS; i++) {
    const a = Math.PI - (i / BEND_SEGMENTS) * (Math.PI / 2);
    push(-hw + r + r * Math.cos(a), top - r + r * Math.sin(a), Math.cos(a), Math.sin(a));
  }
  for (let i = 0; i <= BEND_SEGMENTS; i++) {
    const a = Math.PI / 2 - (i / BEND_SEGMENTS) * (Math.PI / 2);
    push(hw - r + r * Math.cos(a), top - r + r * Math.sin(a), Math.cos(a), Math.sin(a));
  }
  push(hw, 0, 1, 0);
  return out;
}

/** One board swept along the path, its edges chamfered; the wood's grain follows the bend. */
function bentBoard(width: number, z0: number, z1: number): THREE.BufferGeometry {
  const t = BENCH_THICKNESS / 2;
  const c = 0.005;
  // Cross-section (across z, out along the path's normal), counter-clockwise.
  const ring: [number, number][] = [
    [z0 + c, t], [z1 - c, t], [z1, t - c], [z1, c - t], [z1 - c, -t], [z0 + c, -t], [z0, c - t], [z0, t - c],
  ];
  const path = benchPath(width);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  let around = 0;
  ring.forEach(([za, oa], k) => {
    const [zb, ob] = ring[(k + 1) % ring.length];
    const len = Math.hypot(zb - za, ob - oa);
    // Outward normal of this strip, in (z, out).
    const nz = (oa - ob) / len;
    const no = (zb - za) / len;
    const base = positions.length / 3;
    path.forEach((p) => {
      for (const [z, o, v] of [[za, oa, around], [zb, ob, around + len]]) {
        positions.push(p.x + p.nx * o, p.y + p.ny * o, z);
        normals.push(p.nx * no, p.ny * no, nz);
        uvs.push(p.s / WALNUT_TILE, v / WALNUT_TILE);
      }
    });
    for (let i = 0; i + 1 < path.length; i++) {
      const a = base + i * 2;
      index.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
    around += len;
  });
  // Wind every triangle to agree with its normal.
  const at = (i: number) => new THREE.Vector3(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, d] = [index[i], index[i + 1], index[i + 2]];
    const face = at(b).sub(at(a)).cross(at(d).sub(at(a)));
    if (face.dot(new THREE.Vector3(normals[a * 3], normals[a * 3 + 1], normals[a * 3 + 2])) < 0) [index[i + 1], index[i + 2]] = [d, b];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  return g;
}

function benchParts(width: number, depth: number): BuiltinPart[] {
  const half = depth / 2;
  const boards = [bentBoard(width, -half, -BENCH_SLOT / 2), bentBoard(width, BENCH_SLOT / 2, half)];
  const geometry = mergeGeometries(boards);
  for (const b of boards) b.dispose();
  return [{ material: "walnut", geometry }];
}

/** The piece's parts around its own origin, standing on y = 0. */
export function buildBuiltinParts({ kind, width, depth, deck }: BuiltinPiece): BuiltinPart[] {
  return kind === "platform" ? platformParts(width, depth, deck) : benchParts(width, depth);
}
