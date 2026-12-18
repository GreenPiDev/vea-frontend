import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildRoomLayout } from "./galleryLayout";
import type { SkylightSpec } from "./skylight";
import { glassRadiance, skylightLighting } from "./skylightLight";
import { SKYLIGHT_RADIANCE } from "./sceneLighting";
import { windowFormFactor } from "./windowLight";
import { TEST_THEME } from "./__fixtures__/testTheme";

const SPEC: SkylightSpec = { margin: 2, rise: 1.2, transition: "cove", glass: "frosted", lattice: "grid", spacing: 1.4, color: "#8d8378" };
const layout = buildRoomLayout([16, 12], 4, undefined, undefined, undefined, undefined, undefined, SPEC);
const lit = skylightLighting(layout.skylight!, layout, TEST_THEME, "garden", 0);
const luma = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const at = (p: [number, number, number], n: [number, number, number]) =>
  windowFormFactor(new THREE.Vector3(...p), new THREE.Vector3(...n), lit.light) * luma(lit.light.radiance);

describe("skylightLighting", () => {
  it("lights the floor most in the middle and the walls from below the band down", () => {
    const centre = at([0, 0, 0], [0, 1, 0]);
    expect(centre).toBeGreaterThan(at([7.5, 0, 5.5], [0, 1, 0]));
    expect(at([-7.85, 3.9, 0], [1, 0, 0])).toBeLessThan(0.3 * at([-7.85, 2, 0], [1, 0, 0]));
  });

  it("reads as daylight without outshining a picture-lit canvas (~4)", () => {
    const centre = at([0, 0, 0], [0, 1, 0]);
    expect(centre).toBeGreaterThan(1);
    expect(centre).toBeLessThan(3);
  });

  it("sends nothing above the opening's plane", () => {
    expect(at([0, 4.5, 0], [0, 1, 0])).toBe(0);
  });

  it("the curve is brighter facing the glass than where it turns flat under it", () => {
    const s = layout.skylight!;
    const low = lit.vaultIrradiance(new THREE.Vector3(s.opening.minX, 4.5, 0), new THREE.Vector3(1, 0, 0));
    const top = lit.vaultIrradiance(new THREE.Vector3(s.glazing.minX, 5.2, 0), new THREE.Vector3(0, -1, 0));
    expect(luma(low)).toBeGreaterThan(luma(top));
    expect(luma(top)).toBeGreaterThan(0);
  });

  it("bounces some light back onto the low band", () => {
    expect(luma(lit.ceilingBounce)).toBeGreaterThan(0.3);
    // Nearly neutral, whatever the floor's colour.
    const [r, , b] = lit.ceilingBounce;
    expect(r / b).toBeLessThan(1.8);
  });
});

describe("glassRadiance", () => {
  it("a night sky gives far less light than a day one, and no day blows out", () => {
    const day = luma(glassRadiance("sky", "garden", 0));
    expect(luma(glassRadiance("sky", "night", 0))).toBeLessThan(day * 0.3);
    for (const id of ["garden", "seaside", "city", "park"]) expect(luma(glassRadiance("sky", id, 0))).toBeLessThan(SKYLIGHT_RADIANCE * 1.3);
  });
});
