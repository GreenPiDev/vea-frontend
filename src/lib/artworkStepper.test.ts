import { describe, expect, it } from "vitest";
import { stepArtworkIndex } from "./artworkStepper";

describe("stepArtworkIndex", () => {
  it("steps forward and wraps from the last to the first", () => {
    expect(stepArtworkIndex(0, 3, 1)).toBe(1);
    expect(stepArtworkIndex(2, 3, 1)).toBe(0);
  });

  it("steps back and wraps from the first to the last", () => {
    expect(stepArtworkIndex(2, 3, -1)).toBe(1);
    expect(stepArtworkIndex(0, 3, -1)).toBe(2);
  });

  it("starts at the first (next) or the last (previous) when not at any artwork", () => {
    expect(stepArtworkIndex(-1, 3, 1)).toBe(0);
    expect(stepArtworkIndex(-1, 3, -1)).toBe(2);
    expect(stepArtworkIndex(7, 3, 1)).toBe(0);
  });

  it("stays on the only artwork and returns -1 for none", () => {
    expect(stepArtworkIndex(0, 1, 1)).toBe(0);
    expect(stepArtworkIndex(0, 1, -1)).toBe(0);
    expect(stepArtworkIndex(-1, 0, 1)).toBe(-1);
  });
});
