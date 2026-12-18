// The light a skylight (skylight.ts) brings into its room — computed once per room on the CPU.
//
//  1. Into the room: the opening, at the soffit's height, is one Lambertian rectangle in windowLight.ts's arrays.
//     Not the glass itself: the low band hides the glass from the upper walls, and an emitter level with the
//     band gives exactly that (walls fade in below the ceiling) without any visibility test. Its radiance is
//     what one sees looking up through it: the glass, plus the bright vault around it.
//     Room surfaces read it from the daylight bake, so it adds nothing per frame there.
//  2. On the vault: vertex colours (skylightGeometry.ts) from the same polygon formula — glass above, daylight
//     reflected by the floor from below, and the vault's own inter-reflection. No light loop in its shader.
//  3. Back onto the low band: first bounce off floor and walls, as ceilingBounce.ts does for the lamps.
//
// Pure; tested in skylightLight.test.ts.

import * as THREE from "three";
import type { FloorRect } from "./balcony";
import { parallelRectViewFactor } from "./ceilingBounce";
import { linearAlbedo } from "./daylightBounce";
import type { ExhibitionTheme } from "./exhibitions";
import type { RoomLayout } from "./galleryLayout";
import {
  CEILING_BOUNCE_DESATURATION,
  ROOM_FILL_SCALE,
  SKYLIGHT_BOUNCE_SCALE,
  SKYLIGHT_CLEAR_SCALE,
  SKYLIGHT_DESATURATION,
  SKYLIGHT_FROSTED_COLOR,
  SKYLIGHT_RADIANCE,
  SKYLIGHT_REFERENCE_SKY,
} from "./sceneLighting";
import { glazingShare, vaultProfile, type Skylight } from "./skylight";
import { skylightSunStrength } from "./sunLight";
import { hemisphereRadiance, windowFormFactor, type WindowLight } from "./windowLight";

type Rgb = [number, number, number];
const luma = (c: Rgb) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const map3 = (f: (i: number) => number): Rgb => [f(0), f(1), f(2)];
const areaOf = (r: FloorRect) => (r.maxX - r.minX) * (r.maxZ - r.minZ);

export interface SkylightLighting {
  /** The opening as an area light for setWindowLights(). Its `share` is the part of the sun on the opening that gets through. */
  light: WindowLight;
  /** First bounce onto the low ceiling band (linear RGB irradiance). */
  ceilingBounce: Rgb;
  /** Irradiance at a point of the vault (world space, unit normal). */
  vaultIrradiance: (p: THREE.Vector3, n: THREE.Vector3) => Rgb;
  /** Irradiance on the beams' undersides and on their sides. */
  beamIrradiance: { below: Rgb; side: Rgb };
}

/** A horizontal rectangle as a polygon emitter facing down (into the room) or up. */
function horizontalEmitter(r: FloorRect, y: number, facing: "down" | "up", radiance: Rgb, share = 1): WindowLight {
  const a = new THREE.Vector3(r.minX, y, r.minZ);
  const b = new THREE.Vector3(r.maxX, y, r.minZ);
  const c = new THREE.Vector3(r.maxX, y, r.maxZ);
  const d = new THREE.Vector3(r.minX, y, r.maxZ);
  return {
    corners: facing === "down" ? [a, b, c, d] : [a, d, c, b],
    normal: new THREE.Vector3(0, facing === "down" ? -1 : 1, 0),
    radiance,
    area: areaOf(r),
    share,
  };
}

/** Radiance of the bare glass: the frosted pane's fixed daylight, or the room's panorama overhead. */
export function glassRadiance(glass: Skylight["glass"], panoramaId: string, rotationY: number): Rgb {
  if (glass === "frosted") return map3((i) => SKYLIGHT_RADIANCE * SKYLIGHT_FROSTED_COLOR[i]);
  const sky = hemisphereRadiance(panoramaId, rotationY, new THREE.Vector3(0, 1, 0));
  const y = luma(sky);
  if (y <= 0) return [0, 0, 0];
  // Colour from the photo (softened), strength relative to a clear day: night stays dark, no sky blows out.
  const strength = SKYLIGHT_RADIANCE * SKYLIGHT_CLEAR_SCALE * Math.min(y / SKYLIGHT_REFERENCE_SKY, 1.2);
  return map3((i) => strength * (sky[i] / y + (1 - sky[i] / y) * SKYLIGHT_DESATURATION));
}

/** Average of the light over the floor and the four walls, per unit radiance. */
function averageOnRoom(light: WindowLight, layout: Pick<RoomLayout, "room" | "wallHeight">): { floor: number; wall: number } {
  const [cx, cz] = layout.room.center;
  const [w, d] = layout.room.size;
  const N = 10;
  const at = (i: number) => (i + 0.5) / N - 0.5;
  const up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3();
  let floor = 0;
  let wall = 0;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      floor += windowFormFactor(p.set(cx + w * at(i), 0, cz + d * at(j)), up, light);
      const y = layout.wallHeight * (at(j) + 0.5);
      // Opposite walls are symmetric: the opening is centred in the room.
      wall += w * windowFormFactor(p.set(cx + w * at(i), y, cz - d / 2), new THREE.Vector3(0, 0, 1), light);
      wall += d * windowFormFactor(p.set(cx - w / 2, y, cz + d * at(i)), new THREE.Vector3(1, 0, 0), light);
    }
  }
  return { floor: floor / (N * N), wall: wall / (N * N * (w + d)) };
}

export function skylightLighting(
  s: Skylight,
  layout: Pick<RoomLayout, "room" | "wallHeight">,
  theme: Pick<ExhibitionTheme, "floorColor" | "wallColor" | "ceilingColor" | "ambientIntensity">,
  panoramaId: string,
  rotationY: number
): SkylightLighting {
  const share = glazingShare(s);
  const bare = glassRadiance(s.glass, panoramaId, rotationY);
  const glass = horizontalEmitter(s.glazing, s.glassY, "down", map3((i) => bare[i] * share));
  const ceiling = linearAlbedo(theme.ceilingColor);
  const floor = linearAlbedo(theme.floorColor);
  const wall = linearAlbedo(theme.wallColor);

  // The vault's average direct light, sampled along the middle of two sides.
  const profile = vaultProfile(s);
  const midX = (s.opening.minX + s.opening.maxX) / 2;
  const midZ = (s.opening.minZ + s.opening.maxZ) / 2;
  let sum = 0;
  let length = 0;
  for (let i = 0; i + 1 < profile.length; i++) {
    const a = profile[i];
    const b = profile[i + 1];
    const len = Math.hypot(b.inset - a.inset, b.y - a.y);
    if (len < 1e-6 || a.shade < 1) continue;
    const [nIn, nY] = [(b.y - a.y) / len, -(b.inset - a.inset) / len];
    const mid = (a.inset + b.inset) / 2;
    const y = s.openingY + (a.y + b.y) / 2;
    const e =
      windowFormFactor(new THREE.Vector3(s.opening.minX + mid, y, midZ), new THREE.Vector3(nIn, nY, 0), glass) +
      windowFormFactor(new THREE.Vector3(midX, y, s.opening.minZ + mid), new THREE.Vector3(0, nY, nIn), glass);
    sum += (e / 2) * len;
    length += len;
  }
  const vaultDirect = length > 0 ? sum / length : 0;
  const ambient = theme.ambientIntensity * ROOM_FILL_SCALE;
  const vaultRadiance = map3((i) => (ceiling[i] * (vaultDirect * glass.radiance[i] + ambient)) / Math.PI);

  // Looking up through the opening: glass in the middle, vault around it (a plain well shows only glass from
  // right below — its sides then reach the room through this same average).
  const glassPart = areaOf(s.glazing) / areaOf(s.opening);
  const light = horizontalEmitter(
    s.opening,
    s.openingY,
    "down",
    map3((i) => glass.radiance[i] * glassPart + vaultRadiance[i] * (1 - glassPart)),
    share * glassPart * skylightSunStrength(s)
  );

  const average = averageOnRoom(light, layout);
  const up = horizontalEmitter(
    s.opening,
    s.openingY,
    "up",
    map3((i) => (floor[i] * (average.floor * light.radiance[i] + ambient)) / Math.PI)
  );
  const f = parallelRectViewFactor(layout.room.size[0], layout.room.size[1], layout.wallHeight);
  const bounce = map3(
    (i) => SKYLIGHT_BOUNCE_SCALE * light.radiance[i] * (f * floor[i] * average.floor + (1 - f) * wall[i] * average.wall)
  );
  // Most of the floor's tint is washed out by the further bounces, as for the lamps (ceilingBounce.ts).
  const ceilingBounce = map3((i) => bounce[i] + (luma(bounce) - bounce[i]) * CEILING_BOUNCE_DESATURATION);

  const vaultIrradiance = (p: THREE.Vector3, n: THREE.Vector3): Rgb => {
    const fromGlass = windowFormFactor(p, n, glass);
    const fromRoom = windowFormFactor(p, n, up);
    // Whatever isn't glass or room in view is more vault.
    const rest = Math.max(Math.PI - fromGlass - fromRoom, 0);
    return map3((i) => fromGlass * glass.radiance[i] + fromRoom * up.radiance[i] + rest * vaultRadiance[i] + ambient);
  };
  return {
    light,
    ceilingBounce,
    vaultIrradiance,
    beamIrradiance: {
      below: map3((i) => Math.PI * (0.6 * up.radiance[i] + 0.4 * vaultRadiance[i]) + ambient),
      side: map3((i) => Math.PI * (0.3 * bare[i] + 0.7 * vaultRadiance[i]) + ambient),
    },
  };
}
