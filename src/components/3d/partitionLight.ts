// Shadows of the free-standing walls (partitions.ts) in the once-per-room bakes: from the ceiling lamps and from
// the skylight's soft light. The live (per-frame) light terms don't include them — nothing here costs a frame.
// (The sun's shadow is sunOccluders.ts's, live and baked alike.)
//
// Skylight: exact, not sampled. Seen from a floor point, a partition hides the part of the opening behind it. As
// a thin upright rectangle its silhouette on the opening's plane is a wedge: bounded by the two lines of sight
// past its ends and by its top edge. That wedge clipped out of the opening is again a polygon, so the light it
// takes away has the same closed form as the opening's own (windowLight.ts) — smooth penumbras, no noise, no bands.
// Polygons are also cut at the surface's own horizon: a wall standing under the middle of the opening sees only
// the half in front of it.
//
// The CPU functions mirror the GLSL; tested in partitionLight.test.ts against brute-force integration.

import * as THREE from "three";
import { bumpDaylightRevision } from "./daylightBake";
import { MAX_PARTITIONS, PARTITION_THICKNESS, type Partition } from "./partitions";

/** Width of the soft edge of a lamp's shadow, at the partition (m). */
const LAMP_SOFTNESS = 0.24;

/** The part of a polygon on the side of the plane (through `o`) that `m` points to. */
export function clipPolygon(v: THREE.Vector3[], m: THREE.Vector3, o: THREE.Vector3): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  v.forEach((a, i) => {
    const b = v[(i + 1) % v.length];
    const da = a.clone().sub(o).dot(m);
    const db = b.clone().sub(o).dot(m);
    if (da >= 0) out.push(a);
    if (da >= 0 !== db >= 0) out.push(a.clone().lerp(b, da / (da - db)));
  });
  return out;
}

/** Lambert's polygon formula: irradiance at `p` (normal `n`) per unit radiance of the polygon. */
export function polygonForm(p: THREE.Vector3, n: THREE.Vector3, v: THREE.Vector3[]): number {
  if (v.length < 3) return 0;
  const dirs = v.map((c) => c.clone().sub(p).normalize());
  let e = 0;
  dirs.forEach((a, i) => {
    const b = dirs[(i + 1) % dirs.length];
    const g = new THREE.Vector3().crossVectors(a, b);
    const len = g.length();
    if (len > 1e-9) e += (Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1)) * n.dot(g)) / len;
  });
  return Math.max(-0.5 * e, 0);
}

/** Skylight irradiance at `p` per unit radiance, past the partitions. `corners` = the opening (WindowLight.corners). */
export function skylightForm(p: THREE.Vector3, n: THREE.Vector3, corners: THREE.Vector3[], partitions: readonly Partition[]): number {
  const sky = clipPolygon(corners, n, p);
  let e = polygonForm(p, n, sky);
  for (const w of partitions) {
    if (p.y > w.height - 0.001) continue;
    const alongX = w.axis === "x";
    const across = alongX ? w.z - p.z : w.x - p.x;
    if (Math.abs(across) < 1e-3) continue;
    const k = (corners[0].y - p.y) / (w.height - p.y);
    const at = alongX ? w.x - p.x : w.z - p.z;
    const end = (s: number) => {
      const t = at + (s * w.length) / 2;
      return alongX ? new THREE.Vector3(t, 0, across) : new THREE.Vector3(across, 0, t);
    };
    const a = end(-1);
    const b = end(1);
    const away = alongX ? new THREE.Vector3(0, 0, Math.sign(across)) : new THREE.Vector3(Math.sign(across), 0, 0);
    // Normals of the two sight planes, pointing to the side the partition is on.
    const turn = Math.sign(a.x * b.z - a.z * b.x);
    let hidden = clipPolygon(sky, away, p.clone().addScaledVector(away, Math.abs(across) * k));
    hidden = clipPolygon(hidden, new THREE.Vector3(-a.z * turn, 0, a.x * turn), p);
    hidden = clipPolygon(hidden, new THREE.Vector3(b.z * turn, 0, -b.x * turn), p);
    e -= polygonForm(p, n, hidden);
  }
  return Math.max(e, 0);
}

/** Share of a lamp's light reaching `p` past the partitions (0..1). */
export function partitionLampVisibility(p: THREE.Vector3, lamp: THREE.Vector3, partitions: readonly Partition[]): number {
  let vis = 1;
  for (const w of partitions) {
    const alongX = w.axis === "x";
    const a = alongX ? p.z - w.z : p.x - w.x;
    const b = alongX ? lamp.z - w.z : lamp.x - w.x;
    if (a * b >= 0) continue;
    const q = p.clone().lerp(lamp, a / (a - b));
    const outside = Math.max(Math.abs(alongX ? q.x - w.x : q.z - w.z) - w.length / 2, q.y - w.height);
    vis *= THREE.MathUtils.smoothstep(outside, -LAMP_SOFTNESS / 2, LAMP_SOFTNESS / 2);
  }
  return vis;
}

// --- GPU side (bakes only) -------------------------------------------------------------------------------

export const partitionUniforms = {
  /** Per partition, 2 × vec4: (x, z, half length, height), (1 = runs along x, –, –, –). */
  uPartitions: { value: Array.from({ length: MAX_PARTITIONS * 2 }, () => new THREE.Vector4()) },
  uPartitionCount: { value: 0 },
};

/** The current room's partitions; always written, so a room without any clears the previous one's. */
export function setPartitions(partitions: readonly Partition[]): void {
  const n = Math.min(partitions.length, MAX_PARTITIONS);
  for (let i = 0; i < n; i++) {
    const w = partitions[i];
    partitionUniforms.uPartitions.value[i * 2].set(w.x, w.z, w.length / 2, w.height);
    partitionUniforms.uPartitions.value[i * 2 + 1].set(w.axis === "x" ? 1 : 0, PARTITION_THICKNESS / 2, 0, 0);
  }
  partitionUniforms.uPartitionCount.value = n;
  bumpDaylightRevision();
}

export const PARTITION_FRAGMENT_DECL = /* glsl */ `
#define MAX_PARTITIONS ${MAX_PARTITIONS}
uniform vec4 uPartitions[MAX_PARTITIONS * 2];
uniform int uPartitionCount;
`;

export const PARTITION_LAMP_GLSL = /* glsl */ `
float partitionLampVisibility(vec3 p, vec3 lamp) {
  float vis = 1.0;
  for (int i = 0; i < MAX_PARTITIONS; i++) {
    if (i >= uPartitionCount) break;
    vec4 w = uPartitions[i * 2];
    bool alongX = uPartitions[i * 2 + 1].x > 0.5;
    float a = alongX ? p.z - w.y : p.x - w.x;
    float b = alongX ? lamp.z - w.y : lamp.x - w.x;
    if (a * b >= 0.0) continue;
    vec3 q = mix(p, lamp, a / (a - b));
    float outside = max(abs(alongX ? q.x - w.x : q.z - w.y) - w.z, q.y - w.w);
    vis *= smoothstep(${(-LAMP_SOFTNESS / 2).toFixed(3)}, ${(LAMP_SOFTNESS / 2).toFixed(3)}, outside);
  }
  return vis;
}
`;

/** Defines skylightForm(p, n, i) for windowLight.ts's loop; needs its windowEdge() and uniforms before it. */
export const SKYLIGHT_FORM_EXACT_GLSL = /* glsl */ `
#define SKY_VERTS 10
void clipSky(inout vec3 v[SKY_VERTS], inout int count, vec3 m, vec3 o) {
  vec3 r[SKY_VERTS];
  int k = 0;
  for (int i = 0; i < SKY_VERTS; i++) {
    if (i >= count) break;
    vec3 a = v[i];
    vec3 b = v[i + 1 < count ? i + 1 : 0];
    float da = dot(a - o, m);
    float db = dot(b - o, m);
    if (da >= 0.0 && k < SKY_VERTS) { r[k] = a; k++; }
    if ((da >= 0.0) != (db >= 0.0) && k < SKY_VERTS) { r[k] = mix(a, b, da / (da - db)); k++; }
  }
  v = r;
  count = k;
}
float skyPolygon(vec3 p, vec3 n, vec3 v[SKY_VERTS], int count) {
  if (count < 3) return 0.0;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < SKY_VERTS; i++) {
    if (i >= count) break;
    sum += windowEdge(normalize(v[i] - p), normalize(v[i + 1 < count ? i + 1 : 0] - p));
  }
  return max(-0.5 * dot(n, sum), 0.0);
}
float skylightForm(vec3 p, vec3 n, int index) {
  vec3 sky[SKY_VERTS];
  for (int i = 0; i < 4; i++) sky[i] = uWindowCorners[index * 4 + i];
  float top = sky[0].y;
  int count = 4;
  clipSky(sky, count, n, p);
  float e = skyPolygon(p, n, sky, count);
  for (int i = 0; i < MAX_PARTITIONS; i++) {
    if (i >= uPartitionCount) break;
    vec4 w = uPartitions[i * 2];
    if (p.y > w.w - 0.001) continue;
    bool alongX = uPartitions[i * 2 + 1].x > 0.5;
    float across = alongX ? w.y - p.z : w.x - p.x;
    if (abs(across) < 1e-3) continue;
    float k = (top - p.y) / (w.w - p.y);
    float at = alongX ? w.x - p.x : w.y - p.z;
    vec2 a = alongX ? vec2(at - w.z, across) : vec2(across, at - w.z);
    vec2 b = alongX ? vec2(at + w.z, across) : vec2(across, at + w.z);
    vec3 away = alongX ? vec3(0.0, 0.0, sign(across)) : vec3(sign(across), 0.0, 0.0);
    float turn = sign(a.x * b.y - a.y * b.x);
    vec3 hidden[SKY_VERTS] = sky;
    int hiddenCount = count;
    clipSky(hidden, hiddenCount, away, p + away * abs(across) * k);
    clipSky(hidden, hiddenCount, vec3(-a.y, 0.0, a.x) * turn, p);
    clipSky(hidden, hiddenCount, vec3(b.y, 0.0, -b.x) * turn, p);
    e -= skyPolygon(p, n, hidden, hiddenCount);
  }
  return max(e, 0.0);
}
`;
