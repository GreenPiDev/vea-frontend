import { describe, expect, it } from "vitest";
import { jointCoverage, panelPitch, wallPanelUniforms } from "./wallPanels";

describe("wall panels", () => {
  it("whole panels on every wall, close to the wanted width", () => {
    for (const length of [5, 12.7, 16, 33]) {
      const pitch = panelPitch(length, 1.25);
      expect(length / pitch).toBeCloseTo(Math.round(length / pitch), 9);
      expect(Math.abs(pitch - 1.25)).toBeLessThan(0.2);
    }
    expect(panelPitch(1, 3)).toBe(1);
  });

  it("puts a joint in the room's corners", () => {
    const { x, y, z, w } = wallPanelUniforms({ width: 1.25 }, { id: "room", center: [2, -1], size: [16, 13] }).uWallPanels.value;
    expect([z, w]).toEqual([-6, -7.5]);
    expect(((10 - z) / x) % 1).toBeCloseTo(0, 9);
    expect(((5.5 - w) / y) % 1).toBeCloseTo(0, 9);
  });

  it("a joint covers the same total area however big the pixels are, so it fades instead of flickering", () => {
    for (const px of [0.001, 0.01, 0.05]) {
      let sum = 0;
      for (let d = -0.1; d < 0.1; d += 0.0001) sum += jointCoverage(d, 0.012, px) * 0.0001;
      expect(sum).toBeCloseTo(0.012, 3);
    }
    expect(jointCoverage(0, 0.012, 0.12)).toBeCloseTo(0.1, 6);
  });
});
