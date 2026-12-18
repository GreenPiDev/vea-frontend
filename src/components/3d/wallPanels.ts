// Vertical joints of a panelled wall (cast-concrete slabs, cladding boards) — sergi-premium-salonlar.md Adım 6.
// Drawn by the walls' own shader over whatever scan they wear: no texture, no geometry, no extra draw call.
//
// Panels are spaced so a whole number fits each wall: joints land in the corners and the last panel is never a
// sliver. A joint is a dark slot with slightly rounded edges that catch the light; every panel also gets its own faint
// tone, as separately cast slabs have. The slot is box-filtered over the pixel's footprint, so far away it fades into
// the wall's average instead of crawling.
//
// Pure; tested in wallPanels.test.ts.

import * as THREE from "three";
import type { RoomFootprint } from "./galleryLayout";

export interface WallPanels {
  /** Wanted panel width (m); adjusted to fit each wall. */
  width: number;
  /** Joint width (m); default PANEL_JOINT. */
  joint?: number;
}

export const PANEL_JOINT = 0.012;
export const PANEL_WIDTH_MIN = 0.4;
/** Albedo left at the bottom of a joint. */
const JOINT_SHADE = 0.22;
/** Width of the rounded edge beside a joint (m) and how far it turns the surface. */
const EDGE = 0.009;
const EDGE_TILT = 0.55;
/** ± tone difference between panels. */
const PANEL_TONE = 0.07;

export interface WallPanelUniforms {
  /** Panel pitch along x-running / z-running walls, then the room's min x / min z (a joint sits there). */
  uWallPanels: { value: THREE.Vector4 };
  uWallPanelJoint: { value: number };
}

/** Pitch closest to `width` that divides `length` into whole panels. */
export function panelPitch(length: number, width: number): number {
  return length / Math.max(1, Math.round(length / Math.max(width, PANEL_WIDTH_MIN)));
}

export function wallPanelUniforms(panels: WallPanels, room: RoomFootprint): WallPanelUniforms {
  const [w, d] = room.size;
  return {
    uWallPanels: {
      value: new THREE.Vector4(panelPitch(w, panels.width), panelPitch(d, panels.width), room.center[0] - w / 2, room.center[1] - d / 2),
    },
    uWallPanelJoint: { value: panels.joint ?? PANEL_JOINT },
  };
}

/** Share of a pixel `footprint` metres wide, centred `d` metres from a joint's middle, that the joint covers (0..1). */
export function jointCoverage(d: number, joint: number, footprint: number): number {
  const half = footprint / 2;
  return Math.max(Math.min(d + half, joint / 2) - Math.max(d - half, -joint / 2), 0) / footprint;
}

export const WALL_PANEL_DECL = /* glsl */ `
uniform vec4 uWallPanels;
uniform float uWallPanelJoint;
// x: signed distance to the nearest joint (m), y: pixel footprint along the wall (m), z: panel index.
vec3 wallPanelCoord() {
  bool alongX = abs(vRoomAoWorldNormal.z) > abs(vRoomAoWorldNormal.x);
  float at = alongX ? vRoomAoWorldPos.x - uWallPanels.z : vRoomAoWorldPos.z - uWallPanels.w;
  float pitch = alongX ? uWallPanels.x : uWallPanels.y;
  float px = max(alongX ? fwidth(vRoomAoWorldPos.x) : fwidth(vRoomAoWorldPos.z), 1e-4);
  float d = (fract(at / pitch + 0.5) - 0.5) * pitch;
  return vec3(d, px, floor(at / pitch) + (alongX ? 0.0 : 57.0));
}
`;

/** After the albedo is known. */
export const WALL_PANEL_ALBEDO = /* glsl */ `
{
  vec3 panel = wallPanelCoord();
  diffuseColor.rgb *= 1.0 + ${PANEL_TONE.toFixed(3)} * (2.0 * macroHash12(vec2(panel.z, 3.7)) - 1.0);
  float h = 0.5 * uWallPanelJoint;
  float cover = max(min(panel.x + 0.5 * panel.y, h) - max(panel.x - 0.5 * panel.y, -h), 0.0) / panel.y;
  diffuseColor.rgb *= mix(1.0, ${JOINT_SHADE.toFixed(3)}, cover);
}
`;

/** After the normal map: the panel's edge rolls into the joint. Gone once a pixel is wider than the edge. */
export const WALL_PANEL_NORMAL = /* glsl */ `
{
  vec3 panel = wallPanelCoord();
  float past = abs(panel.x) - 0.5 * uWallPanelJoint;
  float roll = (1.0 - smoothstep(0.0, ${EDGE.toFixed(4)}, past)) * step(0.0, past) * (1.0 - smoothstep(${(EDGE / 3).toFixed(4)}, ${EDGE.toFixed(4)}, panel.y));
  vec3 along = abs(vRoomAoWorldNormal.z) > abs(vRoomAoWorldNormal.x) ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
  normal = normalize(normal - (viewMatrix * vec4(along, 0.0)).xyz * sign(panel.x) * ${EDGE_TILT.toFixed(2)} * roll);
}
`;
