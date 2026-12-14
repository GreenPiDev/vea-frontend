import { describe, expect, it, vi } from "vitest";
import { createArtworkGoToStore } from "./artworkGoToStore";

describe("createArtworkGoToStore", () => {
  it("delivers every request to the subscribers until they unsubscribe", () => {
    const store = createArtworkGoToStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.request({ artworkId: "a", glide: true });
    store.request({ artworkId: "a", glide: true });
    expect(listener).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenLastCalledWith({ artworkId: "a", glide: true });
    unsubscribe();
    store.request({ artworkId: "b", glide: false });
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
