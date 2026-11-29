import { describe, expect, it } from "vitest";
import { buildCustomRoomLayout, buildRoomLayout } from "./galleryLayout";
import { MAX_CEILING_LIGHTS, ceilingLightsForLayout, panelSampleGrid, panelSpotEquivalent } from "./ceilingLight";
import { clampPanelCenter } from "../panel/useCeilingLightEditor";

const panel = { x: 0, z: 0, type: "panel" as const, width: 4, depth: 2 };
const totalPower = (lights: { power: number }[]) => lights.reduce((sum, l) => sum + l.power, 0);

describe("ceiling panels: layout", () => {
  it("separates panels from round spots (untyped lights stay spots)", () => {
    const layout = buildRoomLayout([10, 8], 4, [{ x: 1, z: 1 }, panel]);
    expect(layout.ceilingSpots).toEqual([[1, 3.9, 1]]);
    expect(layout.ceilingPanels).toEqual([{ x: 0, y: 3.9, z: 0, width: 4, depth: 2 }]);
  });

  it("adds no automatic spot grid to a room lit only by panels", () => {
    expect(buildRoomLayout([10, 8], 4, [panel]).ceilingSpots).toEqual([]);
    const cells = [0, 1, 2].flatMap((x) => [0, 1].map((z) => ({ x, z })));
    const { layout } = buildCustomRoomLayout(cells, 4, undefined, [panel]);
    expect(layout.ceilingSpots).toEqual([]);
    expect(layout.ceilingPanels).toHaveLength(1);
  });
});

describe("ceiling panels: light", () => {
  const panels = [{ x: 2, y: 3.9, z: 1, width: 4, depth: 2 }];

  it("spreads samples inside the panel, centred on it", () => {
    const lights = ceilingLightsForLayout([], 0.4, null, panels);
    expect(lights.length).toBeGreaterThan(1);
    for (const l of lights) {
      expect(Math.abs(l.x - 2)).toBeLessThan(2);
      expect(Math.abs(l.z - 1)).toBeLessThan(1);
    }
    expect(lights.reduce((s, l) => s + l.x, 0) / lights.length).toBeCloseTo(2);
  });

  it("keeps the panel's total power whatever the sample count", () => {
    const one = ceilingLightsForLayout([[0, 3.9, 0]], 0.4)[0].power;
    expect(totalPower(ceilingLightsForLayout([], 0.4, null, panels))).toBeCloseTo(one * panelSpotEquivalent(4, 2));
  });

  it("stays within the shader slots with many large panels", () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ x: i, y: 3.9, z: 0, width: 6, depth: 6 }));
    expect(ceilingLightsForLayout([], 0.4, null, many).length).toBeLessThanOrEqual(MAX_CEILING_LIGHTS);
  });

  it("splits the long side first and respects the budget", () => {
    expect(panelSampleGrid(6, 1, 4)).toEqual([4, 1]);
    expect(panelSampleGrid(0.5, 0.5, 8)).toEqual([1, 1]);
  });
});

describe("ceiling panels: placement", () => {
  const bounds = { minX: -5, maxX: 5, minZ: -4, maxZ: 4 };

  it("keeps the whole panel inside the room", () => {
    expect(clampPanelCenter(4.9, -3.9, 2, 1, bounds)).toEqual({ x: 4, z: -3.5 });
  });

  it("centres a panel larger than the room", () => {
    expect(clampPanelCenter(3, 3, 12, 1, bounds)).toEqual({ x: 0, z: 3 });
  });
});
