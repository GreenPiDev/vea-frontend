import { afterEach, describe, expect, it, vi } from "vitest";
import { getViewOrientation, resetViewOrientationCache, setViewOrientation } from "./viewOrientation";

describe("viewOrientation", () => {
  afterEach(() => {
    window.localStorage.clear();
    resetViewOrientationCache();
  });

  it("is unset until the visitor chooses", () => {
    expect(getViewOrientation()).toBeNull();
  });

  it("remembers the choice across loads", () => {
    setViewOrientation("portrait");
    resetViewOrientationCache();
    expect(getViewOrientation()).toBe("portrait");
  });

  it("ignores an unknown stored value", () => {
    window.localStorage.setItem("vea.viewOrientation", "diagonal");
    expect(getViewOrientation()).toBeNull();
  });

  it("still applies the choice when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    setViewOrientation("landscape");
    expect(getViewOrientation()).toBe("landscape");
    vi.restoreAllMocks();
  });
});
