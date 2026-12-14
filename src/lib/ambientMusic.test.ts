import { describe, expect, it } from "vitest";
import { AMBIENT_TRACKS, nextTrackIndex, previousTrackIndex, startTrackIndex } from "./ambientMusic";

describe("ambientMusic", () => {
  it("advances through the playlist and wraps round", () => {
    expect(nextTrackIndex(0, 4)).toBe(1);
    expect(nextTrackIndex(3, 4)).toBe(0);
    expect(nextTrackIndex(0, 1)).toBe(0);
    expect(nextTrackIndex(2, 0)).toBe(0);
  });

  it("steps back through the playlist and wraps round to the last", () => {
    expect(previousTrackIndex(2, 4)).toBe(1);
    expect(previousTrackIndex(0, 4)).toBe(3);
    expect(previousTrackIndex(0, 1)).toBe(0);
    expect(previousTrackIndex(1, 0)).toBe(0);
  });

  it("picks a start track inside the list for any random value", () => {
    expect(startTrackIndex(4, 0)).toBe(0);
    expect(startTrackIndex(4, 0.5)).toBe(2);
    expect(startTrackIndex(4, 0.9999)).toBe(3);
    expect(startTrackIndex(4, 1)).toBe(3);
    expect(startTrackIndex(0, 0.5)).toBe(0);
  });

  it("serves every track as mp3 from public/music with a unique id", () => {
    const ids = new Set(AMBIENT_TRACKS.map((t) => t.id));
    expect(ids.size).toBe(AMBIENT_TRACKS.length);
    for (const track of AMBIENT_TRACKS) expect(track.src).toBe(`/music/${track.id}.mp3`);
  });
});
