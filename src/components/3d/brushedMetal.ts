// Brushed-metal grain for steel trim: a tiny generated texture (no download), streaks running along v. One greyscale
// texture serves as both the colour and the roughness map, so a frame's highlights break up instead of sliding over
// it as one flat tone.

import * as THREE from "three";

const WIDTH = 64;
const HEIGHT = 256;
/**
 * Metres one repeat covers across / along the grain. 7 cm across made ~1 mm streaks: they shimmered at a distance and
 * read as a hairy comb up close (user feedback 2026-12-18), so the streaks are now ~4× wider.
 */
export const BRUSHED_TILE: [number, number] = [0.3, 1.4];

/** Grain values (0..1), row-major. Wraps at both edges; deterministic. */
export function brushedGrain(width = WIDTH, height = HEIGHT): Float32Array {
  let seed = 20261218;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out = new Float32Array(width * height);
  for (let x = 0; x < width; x++) {
    const line = random();
    // Slow drift along each streak: whole waves, so the top meets the bottom.
    const [p1, p2] = [random() * Math.PI * 2, random() * Math.PI * 2];
    for (let y = 0; y < height; y++) {
      const t = (y / height) * Math.PI * 2;
      out[y * width + x] = Math.min(Math.max(0.6 * line + 0.15 + 0.12 * Math.sin(t + p1) + 0.08 * Math.sin(3 * t + p2) + 0.05 * random(), 0), 1);
    }
  }
  return out;
}

function texture(low: number): THREE.DataTexture {
  const grain = brushedGrain();
  const data = new Uint8Array(grain.length * 4);
  grain.forEach((g, i) => {
    const v = Math.round((low + (1 - low) * g) * 255);
    data.set([v, v, v, 255], i * 4);
  });
  const t = new THREE.DataTexture(data, WIDTH, HEIGHT);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Steel with a brushed grain; the geometry needs UVs in BRUSHED_TILE units. Caller keeps it (shared, never disposed). */
export function createBrushedSteel(color: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    vertexColors: true,
    // Low contrast on purpose: the grain is a hint of brushing, not a pattern (high contrast aliased).
    map: texture(0.9),
    roughnessMap: texture(0.82),
    roughness: 0.55,
    metalness: 0.55,
  });
}
