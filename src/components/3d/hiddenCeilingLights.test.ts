import { describe, expect, it } from "vitest";
import { buildCustomRoomLayout, buildRoomLayout, type GridCell } from "./galleryLayout";
import { ceilingIrradiance, ceilingLightsForLayout } from "./ceilingLight";
import { averageFixtureIrradiance } from "./ceilingBounce";
import { evenCeilingLights } from "./hiddenCeilingLights";

const panel = (x: number, z: number) => ({ x, z, type: "panel" as const, width: 3, depth: 4 });
const UP = { x: 0, y: 1, z: 0 };

/**
 * Pools = ripples in the floor light along the room's two centre lines: the largest rise-then-fall between
 * neighbouring local extremes, relative to the brighter one. The broad fall-off toward the walls isn't a ripple.
 */
function floorRipple(size: [number, number], lights: ReturnType<typeof evenCeilingLights>) {
  const [w, d] = size;
  let ripple = 0;
  for (const along of ["x", "z"] as const) {
    const half = (along === "x" ? w : d) / 2;
    const values: number[] = [];
    for (let t = -half + 0.5; t <= half - 0.5; t += 0.1) {
      const p = along === "x" ? { x: t, y: 0, z: 0 } : { x: 0, y: 0, z: t };
      values.push(ceilingIrradiance(p, UP, lights));
    }
    const extremes = values.filter((v, i) => i > 0 && i < values.length - 1 && (v - values[i - 1]) * (values[i + 1] - v) < 0);
    for (let i = 1; i < extremes.length; i++) {
      ripple = Math.max(ripple, Math.abs(extremes[i] - extremes[i - 1]) / Math.max(extremes[i], extremes[i - 1]));
    }
  }
  return ripple;
}

describe("evenCeilingLights", () => {
  // The local test room that showed the problem: 18 × 14 m, 4 m, six 3 × 4 m panels.
  const layout = buildRoomLayout([18, 14], 4, [panel(-5.7, -2.6), panel(-5.6, 3.1), panel(6.2, -2.7), panel(6.2, 3), panel(0.3, -2.7), panel(0.1, 3.1)]);
  const fixtures = ceilingLightsForLayout(layout.ceilingSpots, 0.4, null, layout.ceilingPanels);

  for (const slots of [24, 12]) {
    it(`keeps the floor's average brightness (${slots} slots)`, () => {
      const even = evenCeilingLights(layout, fixtures, slots);
      expect(even.length).toBeLessThanOrEqual(slots);
      expect(averageFixtureIrradiance(layout, even).floor).toBeCloseTo(averageFixtureIrradiance(layout, fixtures).floor, 6);
    });

    it(`leaves no pools on the floor (${slots} slots)`, () => {
      const even = evenCeilingLights(layout, fixtures, slots);
      expect(floorRipple([18, 14], fixtures)).toBeGreaterThan(0.1);
      // Desktop: smooth. Touch has half the shader slots, so a faint ~10 % ripple remains (real lamps here: ~13 %+).
      expect(floorRipple([18, 14], even)).toBeLessThan(slots === 24 ? 0.02 : 0.11);
    });
  }

  it("keeps the walls roughly as bright as with the real lamps", () => {
    const even = evenCeilingLights(layout, fixtures, 24);
    const ratio = averageFixtureIrradiance(layout, even).wall / averageFixtureIrradiance(layout, fixtures).wall;
    expect(ratio).toBeGreaterThan(0.8);
    expect(ratio).toBeLessThan(1.25);
  });

  it("leaves no bright spots on the ceiling (no uplight halo from the hidden sources)", () => {
    const even = evenCeilingLights(layout, fixtures, 24);
    const down = { x: 0, y: -1, z: 0 };
    for (const s of even) expect(ceilingIrradiance({ x: s.x, y: 4, z: s.z }, down, even)).toBe(0);
  });

  it("gives nothing when the room had no light to begin with", () => {
    expect(evenCeilingLights(layout, [], 24)).toEqual([]);
  });

  it("keeps every source inside a drawn L-shaped room", () => {
    const cells: GridCell[] = [];
    for (let x = 0; x < 12; x++) for (let z = 0; z < 12; z++) if (x < 5 || z < 5) cells.push({ x, z });
    const { layout: l } = buildCustomRoomLayout(cells, 3.5);
    const even = evenCeilingLights(l, ceilingLightsForLayout(l.ceilingSpots, 0.4, null, l.ceilingPanels), 24);
    expect(even.length).toBeGreaterThan(12);
    expect(even.length).toBeLessThanOrEqual(24);
    const inside = new Set(cells.map((c) => `${c.x},${c.z}`));
    for (const s of even) expect(inside.has(`${Math.floor(s.x)},${Math.floor(s.z)}`)).toBe(true);
  });
});
