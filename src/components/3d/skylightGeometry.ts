// Meshes of a skylight (skylight.ts): the low ceiling band with its hole, and everything above it — vault,
// lattice and (frosted) glass — merged into one unlit mesh whose vertex colours already hold the light
// (skylightLight.ts). One draw call, no light loop. `scanUv` (metres) and `scan` (how strongly) carry the ceiling's
// plaster onto it, vaultMaterial.ts; the glowing pane has none.
//
// Pure; tested in skylight.test.ts.

import * as THREE from "three";
import type { FloorRect } from "./balcony";
import { SKYLIGHT_FROSTED_GLOW } from "./sceneLighting";
import { latticeBeams, vaultProfile, type Skylight } from "./skylight";
import type { SkylightLighting } from "./skylightLight";

type Rgb = readonly [number, number, number];

class ColoredMesh {
  /** Metres per repeat of the scan. */
  private tile: number;
  private positions: number[] = [];
  private colors: number[] = [];
  private scanUvs: number[] = [];
  private scans: number[] = [];
  private indices: number[] = [];

  constructor(tile: number) {
    this.tile = tile;
  }

  /** A quad (corners in order around it), wound to face `normal`. `uv`: the scan's coordinates in metres, v toward the light. */
  quad(p: THREE.Vector3[], normal: THREE.Vector3, colors: Rgb[], uv?: [number, number][], scan = 1) {
    const base = this.positions.length / 3;
    p.forEach((v, i) => {
      this.positions.push(v.x, v.y, v.z);
      this.colors.push(...colors[i]);
      this.scanUvs.push(...(uv ? [uv[i][0] / this.tile, uv[i][1] / this.tile] : [0, 0]));
      this.scans.push(uv ? scan : 0);
    });
    const front = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).dot(normal) >= 0;
    if (front) this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else this.indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    g.setAttribute("scanUv", new THREE.Float32BufferAttribute(this.scanUvs, 2));
    g.setAttribute("scan", new THREE.Float32BufferAttribute(this.scans, 1));
    g.setIndex(this.indices);
    return g;
  }
}

/**
 * The ceiling plane with the skylight's hole in it, in the same local space and with the same UVs as the room's
 * full ceiling plane (PlaneGeometry turned +90° around X: local x/y = world x/z from the room's centre).
 */
export function buildCeilingBandGeometry(size: [number, number], center: [number, number], hole: FloorRect): THREE.BufferGeometry {
  const [w, d] = size;
  const xs = [-w / 2, hole.minX - center[0], hole.maxX - center[0], w / 2];
  const ys = [-d / 2, hole.minZ - center[1], hole.maxZ - center[1], d / 2];
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (const y of ys) {
    for (const x of xs) {
      positions.push(x, y, 0);
      normals.push(0, 0, 1);
      uvs.push(x / w + 0.5, y / d + 0.5);
    }
  }
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 3; i++) {
      if (i === 1 && j === 1) continue;
      const a = j * 4 + i;
      indices.push(a, a + 1, a + 5, a, a + 5, a + 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  return g;
}

/** Light samples along each side of the vault (its corners get closer ones). */
const SIDE_SAMPLES = 20;

function addVault(mesh: ColoredMesh, s: Skylight, lighting: SkylightLighting, albedo: Rgb) {
  const profile = vaultProfile(s);
  const o = s.opening;
  const cx = (o.minX + o.maxX) / 2;
  const cz = (o.minZ + o.maxZ) / 2;
  const hw = (o.maxX - o.minX) / 2;
  const hd = (o.maxZ - o.minZ) / 2;
  const segment = (i: number) => {
    const [a, b] = [profile[i], profile[i + 1]];
    const len = Math.hypot(b.inset - a.inset, b.y - a.y) || 1;
    return { in: (b.y - a.y) / len, y: -(b.inset - a.inset) / len };
  };
  const normals = profile.slice(0, -1).map((_, i) => segment(i));
  /** Normal at one end of a segment: averaged with its neighbour across gentle joints, split at creases. */
  const normalAt = (i: number, end: 0 | 1) => {
    const own = normals[i];
    const next = normals[end ? i + 1 : i - 1];
    if (!next || own.in * next.in + own.y * next.y < 0.85) return own;
    const len = Math.hypot(own.in + next.in, own.y + next.y);
    return { in: (own.in + next.in) / len, y: (own.y + next.y) / len };
  };
  // Samples crowd toward the corners, where the light changes fastest.
  const along = Array.from({ length: SIDE_SAMPLES + 1 }, (_, i) => Math.sin((i / SIDE_SAMPLES - 0.5) * Math.PI));
  const sides = [
    { in: [0, 1], half: hw, across: hd },
    { in: [0, -1], half: hw, across: hd },
    { in: [1, 0], half: hd, across: hw },
    { in: [-1, 0], half: hd, across: hw },
  ] as const;
  /** Height up the cross-section, unrolled (m). */
  const climb = profile.reduce<number[]>((out, p, i) => {
    out.push(i ? out[i - 1] + Math.hypot(p.inset - profile[i - 1].inset, p.y - profile[i - 1].y) : 0);
    return out;
  }, []);
  sides.forEach((side, sideIndex) => {
    const [ix, iz] = side.in;
    const point = (v: { inset: number; y: number }, t: number) => {
      const run = (side.half - v.inset) * t;
      const out = side.across - v.inset;
      return new THREE.Vector3(cx - ix * out + Math.abs(iz) * run, s.openingY + v.y, cz - iz * out + Math.abs(ix) * run);
    };
    for (let i = 0; i + 1 < profile.length; i++) {
      const shade = profile[i].shade;
      const n = ([0, 1] as const).map((end) => {
        const v = normalAt(i, end);
        return new THREE.Vector3(ix * v.in, v.y, iz * v.in);
      });
      const corner = (end: 0 | 1, t: number) => {
        const p = point(profile[i + end], t);
        const e = lighting.vaultIrradiance(p, n[end]);
        return { p, color: [0, 1, 2].map((c) => (albedo[c] * e[c] * shade) / Math.PI) as unknown as Rgb, uv: [(iz !== 0 ? p.x : p.z) + sideIndex * 1.7, climb[i + end]] as [number, number] };
      };
      const rows = ([0, 1] as const).map((end) => along.map((t) => corner(end, t)));
      for (let k = 0; k < SIDE_SAMPLES; k++) {
        const q = [rows[0][k], rows[0][k + 1], rows[1][k + 1], rows[1][k]];
        mesh.quad(
          q.map((c) => c.p),
          n[0],
          q.map((c) => c.color),
          q.map((c) => c.uv)
        );
      }
    }
  });
}

/** Bevel along the beams' lower edges (m): a line of side light that gives them an edge. */
const BEAM_BEVEL = 0.009;
/** Painted timber or steel: the same plaster, much fainter than on the vault. */
const BEAM_SCAN = 0.55;

function addLattice(mesh: ColoredMesh, s: Skylight, lighting: SkylightLighting) {
  const c = new THREE.Color(s.color);
  const lit = (e: Rgb, k = 1): Rgb => [(c.r * e[0] * k) / Math.PI, (c.g * e[1] * k) / Math.PI, (c.b * e[2] * k) / Math.PI];
  const below = lit(lighting.beamIrradiance.below);
  const sideTop = lit(lighting.beamIrradiance.side);
  const sideBottom = lit(lighting.beamIrradiance.side, 0.8);
  for (const b of latticeBeams(s)) {
    const dir = new THREE.Vector3(b.to[0] - b.from[0], 0, b.to[1] - b.from[1]).normalize();
    const across = new THREE.Vector3(-dir.z, 0, dir.x).applyAxisAngle(dir, b.tilt);
    const down = new THREE.Vector3(0, -1, 0).applyAxisAngle(dir, b.tilt);
    // Hangs from just under the glass; a tilted slat turns around its middle.
    const drop = b.tilt ? (b.depth * Math.cos(b.tilt) + b.width * Math.sin(b.tilt)) / 2 : b.depth / 2;
    const at = (end: [number, number], u: number, v: number) =>
      new THREE.Vector3(end[0], s.glassY - 0.01 - drop, end[1])
        .addScaledVector(across, (u * b.width) / 2)
        .addScaledVector(down, (v * b.depth) / 2);
    const flat = 1 - (2 * BEAM_BEVEL) / b.width;
    const low = 1 - (2 * BEAM_BEVEL) / b.depth;
    const bottom = [at(b.from, -flat, 1), at(b.to, -flat, 1), at(b.to, flat, 1), at(b.from, flat, 1)];
    // Undersides of crossing beams lie in one plane: their scan comes from the floor plan, so both show the same there.
    mesh.quad(bottom, down, [below, below, below, below], bottom.map((p): [number, number] => [p.x, p.z]), BEAM_SCAN);
    const length = Math.hypot(b.to[0] - b.from[0], b.to[1] - b.from[1]);
    const start = b.from[0] * 0.73 + b.from[1] * 1.31;
    for (const u of [-1, 1]) {
      const out = across.clone().multiplyScalar(u);
      mesh.quad(
        [at(b.from, u, -1), at(b.to, u, -1), at(b.to, u, low), at(b.from, u, low)],
        out,
        [sideTop, sideTop, sideBottom, sideBottom],
        [[start, b.depth], [start + length, b.depth], [start + length, 0], [start, 0]],
        BEAM_SCAN
      );
      mesh.quad(
        [at(b.from, u, low), at(b.to, u, low), at(b.to, u * flat, 1), at(b.from, u * flat, 1)],
        out.clone().add(down),
        [sideTop, sideTop, sideTop, sideTop],
        [[start, 0.01], [start + length, 0.01], [start + length, 0], [start, 0]],
        BEAM_SCAN
      );
    }
  }
}

function glazingCorners(s: Skylight): THREE.Vector3[] {
  const g = s.glazing;
  return [
    new THREE.Vector3(g.minX, s.glassY, g.minZ),
    new THREE.Vector3(g.maxX, s.glassY, g.minZ),
    new THREE.Vector3(g.maxX, s.glassY, g.maxZ),
    new THREE.Vector3(g.minX, s.glassY, g.maxZ),
  ];
}

/** Vault + lattice (+ the glowing pane of a frosted skylight), world space, light in the vertex colours. */
export function buildSkylightGeometry(s: Skylight, lighting: SkylightLighting, ceilingAlbedo: Rgb, scanTile = 1): THREE.BufferGeometry {
  const mesh = new ColoredMesh(scanTile);
  addVault(mesh, s, lighting, ceilingAlbedo);
  addLattice(mesh, s, lighting);
  if (s.glass === "frosted") {
    const glow = SKYLIGHT_FROSTED_GLOW;
    mesh.quad(glazingCorners(s), new THREE.Vector3(0, -1, 0), [glow, glow, glow, glow]);
  }
  return mesh.build();
}

/** The clear pane of a `sky` skylight — its own (blended) draw call. */
export function buildSkylightGlassGeometry(s: Skylight): THREE.BufferGeometry {
  const g = s.glazing;
  return new THREE.PlaneGeometry(g.maxX - g.minX, g.maxZ - g.minZ)
    .rotateX(Math.PI / 2)
    .translate((g.minX + g.maxX) / 2, s.glassY, (g.minZ + g.maxZ) / 2);
}
