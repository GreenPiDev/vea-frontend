// Shape of the rectangular ceiling light panels: a slim surface-mounted housing with a recessed diffuser, split
// into modules like a real LED panel run. All panels of a room are merged into one geometry per material, so
// the whole ceiling costs two draw calls whatever the panel count. Plain geometry and vertex colours: no
// textures, no custom shader, no extra lights.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CeilingPanel } from "./galleryLayout";

/** Housing rim: face width and drop below the ceiling (m). */
const BEZEL = 0.035;
const DROP = 0.07;
/** The diffuser sits this far below the ceiling — recessed inside the rim. */
const DIFFUSER_DROP = 0.048;
/** Divider between two modules: width and height (m). */
const DIVIDER = 0.014;
const DIVIDER_HEIGHT = 0.012;
/** Modules are about this long (m). */
const MODULE_LENGTH = 1.2;
/** Diffuser falloff: brightness at a module's edge (centre = 1) and how far in (m) it reaches full brightness. */
const EDGE_SHADE = 0.62;
const EDGE_WIDTH = 0.14;
const INNER_SHADE = 0.93;

/** Number of modules a diffuser of `length` metres is split into. */
export function panelModules(length: number): number {
  return Math.max(1, Math.round(length / MODULE_LENGTH));
}

function box(width: number, height: number, depth: number, x: number, y: number, z: number) {
  return new THREE.BoxGeometry(width, height, depth).translate(x, y, z);
}

/** One module's downward-facing glowing face: a 4×4 vertex grid, darker towards its edges. */
function diffuserPatch(width: number, depth: number, x: number, y: number, z: number) {
  const axis = (size: number) => {
    const inset = Math.min(EDGE_WIDTH, size * 0.3);
    return [
      { at: -size / 2, shade: EDGE_SHADE },
      { at: -size / 2 + inset, shade: INNER_SHADE },
      { at: size / 2 - inset, shade: INNER_SHADE },
      { at: size / 2, shade: EDGE_SHADE },
    ];
  };
  const xs = axis(width);
  const zs = axis(depth);
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (const row of zs) {
    for (const col of xs) {
      positions.push(x + col.at, y, z + row.at);
      // Edges multiply (corners darkest); the inner ring is lifted so the middle reads evenly lit.
      const shade = Math.min(col.shade, row.shade) === INNER_SHADE ? 1 : (col.shade * row.shade) / INNER_SHADE;
      colors.push(shade, shade, shade);
    }
  }
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 3; i++) {
      const a = j * 4 + i;
      // Wound to face down (-Y).
      indices.push(a, a + 1, a + 4, a + 1, a + 5, a + 4);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** Merged housing and diffuser geometry (world space) for a room's panels; null when it has none. */
export function buildCeilingPanelGeometry(panels: readonly CeilingPanel[]) {
  if (panels.length === 0) return null;
  const housing: THREE.BufferGeometry[] = [];
  const diffuser: THREE.BufferGeometry[] = [];
  for (const { x, y, z, width, depth } of panels) {
    const ceiling = y + 0.1; // fixtures' light sits 10 cm under their ceiling (galleryLayout.ts)
    const rimY = ceiling - DROP / 2 - 0.002;
    const innerW = width - BEZEL * 2;
    const innerD = depth - BEZEL * 2;
    for (const side of [-1, 1]) {
      housing.push(box(width, DROP, BEZEL, x, rimY, z + (side * (depth - BEZEL)) / 2));
      housing.push(box(BEZEL, DROP, innerD, x + (side * (width - BEZEL)) / 2, rimY, z));
    }
    const nx = panelModules(innerW);
    const nz = panelModules(innerD);
    const faceY = ceiling - DIFFUSER_DROP;
    const dividerY = faceY - DIVIDER_HEIGHT / 2 + 0.002;
    for (let i = 1; i < nx; i++) {
      housing.push(box(DIVIDER, DIVIDER_HEIGHT, innerD, x - innerW / 2 + (innerW * i) / nx, dividerY, z));
    }
    for (let j = 1; j < nz; j++) {
      housing.push(box(innerW, DIVIDER_HEIGHT, DIVIDER, x, dividerY, z - innerD / 2 + (innerD * j) / nz));
    }
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        diffuser.push(
          diffuserPatch(
            innerW / nx,
            innerD / nz,
            x + innerW * ((i + 0.5) / nx - 0.5),
            faceY,
            z + innerD * ((j + 0.5) / nz - 0.5)
          )
        );
      }
    }
  }
  const merged = { housing: mergeGeometries(housing), diffuser: mergeGeometries(diffuser) };
  for (const part of [...housing, ...diffuser]) part.dispose();
  return merged;
}
