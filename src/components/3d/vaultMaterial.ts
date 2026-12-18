// Surface of a skylight's vault and lattice (Adım 6b): the light is in the vertex colours (skylightGeometry.ts), so
// the material is unlit — and an unlit surface shows no relief by itself. This puts the ceiling's own plaster scan
// back on: its tone, and its normal map shaded by the one direction the light really comes from, up the surface toward
// the glass (the geometry's v axis). Three texture reads, no light loop.

import * as THREE from "three";

/** Contrast of the scan's tone around its average, and strength of the relief shading. */
const TONE = 1.2;
const RELIEF = 1.25;
/** Slow, broad unevenness from the same scan read 7× larger — plaster is never one even tone over metres. */
const BROAD = 0.6;

const DECL = /* glsl */ `
uniform sampler2D uVaultScan;
uniform sampler2D uVaultRelief;
uniform float uVaultOwnTone;
varying vec2 vScanUv;
varying float vScan;
`;

const APPLY = /* glsl */ `
#include <color_fragment>
if (vScan > 0.0) {
  // The scan's coarsest mip is its average: dividing by it keeps the surface as bright as the light says.
  vec3 average = max(textureLod(uVaultScan, vec2(0.5), 20.0).rgb, 0.05);
  vec3 tone = 1.0 + (texture2D(uVaultScan, vScanUv).rgb / average - 1.0) * ${TONE.toFixed(2)};
  tone *= 1.0 + (texture2D(uVaultScan, vScanUv * 0.137 + 0.31).g / average.g - 1.0) * ${BROAD.toFixed(2)};
  vec2 slope = texture2D(uVaultRelief, vScanUv).xy * 2.0 - 1.0;
  tone *= 1.0 + (slope.y + 0.35 * slope.x) * ${RELIEF.toFixed(2)};
  diffuseColor.rgb *= max(mix(vec3(1.0), tone, vScan), 0.0) * mix(vec3(1.0), average, uVaultOwnTone);
}
`;

/**
 * `ownTone`: the room picked this scan for its ceiling, so its colour shows too; otherwise the theme's ceiling colour
 * (already in the vertex colours) is the only tint. Caller disposes the material; the textures stay the caller's.
 */
export function createVaultMaterial(scan: THREE.Texture, relief: THREE.Texture, ownTone: boolean): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uVaultScan: { value: scan }, uVaultRelief: { value: relief }, uVaultOwnTone: { value: ownTone ? 1 : 0 } });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 scanUv;\nattribute float scan;\nvarying vec2 vScanUv;\nvarying float vScan;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvScanUv = scanUv;\nvScan = scan;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${DECL}`).replace("#include <color_fragment>", APPLY);
  };
  material.customProgramCacheKey = () => "vea-skylight-vault";
  return material;
}
