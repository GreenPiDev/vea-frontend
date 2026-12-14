import { describe, expect, it } from "vitest";
import { orderArtworkTour, tourStartAngle } from "./artworkTour";
import { buildRoomLayout } from "./galleryLayout";

// 10 × 10 m room, spawn near the south wall facing north (yaw 0 → −Z): left = west wall (x = −5).
const layout = buildRoomLayout([10, 10], 3);
const walls = layout.walls;
const spawn: [number, number] = [0, 4];

const art = (id: string, x: number, z: number, floorY?: number) => ({ id, position: [x, 1.5, z] as [number, number, number], floorY });

describe("artworkTour", () => {
  it("starts on the left wall's rear end and goes round keeping the walls on the left", () => {
    const works = [
      art("north-left", -3, -4.9),
      art("west-near", -4.9, 3),
      art("east-far", 4.9, -3),
      art("south-right", 3, 4.9),
      art("west-far", -4.9, -3),
      art("north-right", 3, -4.9),
      art("east-near", 4.9, 3),
      art("south-left", -3, 4.9),
    ];
    expect(orderArtworkTour(works, spawn, 0, walls).map((w) => w.id)).toEqual([
      "west-near",
      "west-far",
      "north-left",
      "north-right",
      "east-far",
      "east-near",
      "south-right",
      "south-left",
    ]);
  });

  it("follows the spawn direction, not the world axes", () => {
    // Facing east (yaw −π/2 → +X): left = north wall.
    const works = [art("east", 4.9, 0), art("north-west-end", -4, -4.9), art("north-east-end", 4, -4.9), art("west", -4.9, 0)];
    expect(orderArtworkTour(works, [-4, 0], -Math.PI / 2, walls).map((w) => w.id)).toEqual([
      "north-west-end",
      "north-east-end",
      "east",
      "west",
    ]);
  });

  it("puts mezzanine works after the ground floor", () => {
    const works = [art("up", -4.9, 3, 3.8), art("down", 4.9, 3)];
    expect(orderArtworkTour(works, spawn, 0, walls).map((w) => w.id)).toEqual(["down", "up"]);
  });

  it("starts behind-left when there's no wall on the left", () => {
    expect(tourStartAngle(spawn, 0, [])).toBeCloseTo((-3 * Math.PI) / 4);
  });

  it("does not change the input array", () => {
    const works = [art("b", 4.9, 0), art("a", -4.9, 0)];
    orderArtworkTour(works, spawn, 0, walls);
    expect(works.map((w) => w.id)).toEqual(["b", "a"]);
  });
});
