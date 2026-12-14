import { afterEach, describe, expect, it, vi } from "vitest";
import { isWalkModeAvailable, loadNavigationMode, saveNavigationMode } from "./navigationMode";

function mockPointer(coarse: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(pointer: coarse)" ? coarse : false }));
}

describe("navigationMode", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it("defaults to click-to-go", () => {
    vi.stubEnv("DEV", true);
    mockPointer(false);
    expect(loadNavigationMode()).toBe("click");
  });

  it("remembers the visitor's choice on desktop in dev", () => {
    vi.stubEnv("DEV", true);
    mockPointer(false);
    saveNavigationMode("walk");
    expect(loadNavigationMode()).toBe("walk");
  });

  it("always uses click-to-go on touch devices", () => {
    vi.stubEnv("DEV", true);
    mockPointer(true);
    saveNavigationMode("walk");
    expect(loadNavigationMode()).toBe("click");
  });

  it("ignores garbage in storage", () => {
    vi.stubEnv("DEV", true);
    mockPointer(false);
    window.localStorage.setItem("vea.navigationMode", "fly");
    expect(loadNavigationMode()).toBe("click");
  });

  it("walk mode is unavailable in production, even with a stored walk choice", () => {
    vi.stubEnv("DEV", false);
    mockPointer(false);
    window.localStorage.setItem("vea.navigationMode", "walk");
    expect(isWalkModeAvailable()).toBe(false);
    expect(loadNavigationMode()).toBe("click");
  });
});
