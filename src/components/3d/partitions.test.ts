import { describe, expect, it } from "vitest";
import type { Artwork } from "./artworks";
import { pickArtwork, wallBoxes } from "./clickNavigationGeometry";
import { WALL_THICKNESS, buildRoomLayout, placeArtworksAlongWall } from "./galleryLayout";
import { PARTITION_THICKNESS, buildPartitionFrames, partitionRuns, type PartitionSpec } from "./partitions";
import { planRoute } from "./routePlanner";
import * as THREE from "three";
import { computeFixtureTransform } from "./fixtureGeometry";
import { artworkLights, usesSpot } from "./trackLight";
import { placeLabels } from "./wallLabelLayout";

const spec = (o: Partial<PartitionSpec> = {}): PartitionSpec => ({ id: "1", x: 0, z: 0, axis: "x", length: 3, height: 3, ...o });
const room = (...p: PartitionSpec[]) => buildRoomLayout([16, 12], 4, undefined, undefined, undefined, undefined, undefined, undefined, p);

function hang(p: PartitionSpec, side: 0 | 1, height = 1.2, aspect = 1): Artwork {
  const part = room(p).partitions![0];
  const run = partitionRuns(part, WALL_THICKNESS)[side];
  const [placed] = placeArtworksAlongWall(run, part.height, [{ aspect, height }]);
  return {
    id: `s${side}`, title: "", artist: "", year: "", exhibitionId: "", image: "", aspect, frame: null,
    partition: { top: part.height, from: run.start, to: run.end }, ...placed,
  };
}

describe("resolvePartitions (through buildRoomLayout)", () => {
  it("keeps a passage to the walls and air under the ceiling", () => {
    const [p] = room(spec({ x: 50, z: -50, length: 99, height: 9 })).partitions!;
    expect(p.x + p.length / 2).toBeLessThanOrEqual(8 - 0.15 - 1 + 1e-9);
    expect(p.z - PARTITION_THICKNESS / 2).toBeGreaterThanOrEqual(-6 + 0.15 + 1 - 1e-9);
    expect(p.height).toBeLessThan(4);
  });

  it("drops one standing on another or on the entrance point", () => {
    expect(room(spec(), spec({ id: "2", axis: "z" })).partitions).toHaveLength(1);
    expect(room(spec({ z: 4 })).partitions).toBeUndefined();
  });

  it("a room without any is unchanged", () => {
    expect(room()).toEqual(buildRoomLayout([16, 12], 4));
  });
});

describe("walking and clicking around a partition", () => {
  const layout = room(spec());

  it("a route goes around it", () => {
    const { points } = planRoute({ x: 0, z: 2 }, { x: 0, z: -2 }, layout.colliders, wallBoxes(layout));
    expect(points.some((p) => Math.abs(p.x) > 1.5)).toBe(true);
  });

  it("only the face toward the visitor can be clicked", () => {
    const works = [hang(spec(), 0), hang(spec(), 1)];
    const hit = (z: number) => pickArtwork({ x: 0, y: 1.2, z }, { x: 0, y: 0, z: -Math.sign(z) }, works, wallBoxes(layout), 0)?.artwork.id;
    expect(hit(3)).toBe("s0");
    expect(hit(-3)).toBe("s1");
  });
});

describe("works on a partition", () => {
  it("hang 7 cm off each face, facing away from it, for both directions", () => {
    for (const axis of ["x", "z"] as const) {
      for (const side of [0, 1] as const) {
        const a = hang(spec({ axis }), side);
        const out = axis === "x" ? a.position[2] : a.position[0];
        const normal = axis === "x" ? Math.cos(a.rotationY) : Math.sin(a.rotationY);
        expect(out).toBeCloseTo((side === 0 ? 1 : -1) * (PARTITION_THICKNESS / 2 + 0.07), 6);
        expect(normal).toBeCloseTo(side === 0 ? 1 : -1, 6);
      }
    }
  });

  it("the label never hangs past the board's end", () => {
    const layout = room(spec({ length: 2 }));
    for (const side of [0, 1] as const) {
      const a = hang(spec({ length: 2 }), side, 1.2, 1);
      expect(placeLabels([a], layout.walls, new Map([[a.id, 0.2]])).get(a.id)!.side).toBe("below");
    }
    const wide = hang(spec({ length: 5 }), 1, 1.2, 1);
    expect(placeLabels([wide], room(spec({ length: 5 })).walls, new Map([[wide.id, 0.2]])).get(wide.id)!.side).toBe("right");
  });

  it("keep their own picture lamp in a room with tracks, entirely below the board's top", () => {
    const layout = room(spec());
    const onBoard = hang(spec(), 0, 1.7);
    const onWall: Artwork = { ...onBoard, id: "w", partition: undefined, position: [0, 1.6, -5.78] };
    const track = { type: "track" } as const;
    expect([onBoard, onWall].map((a) => usesSpot(a, track, layout))).toEqual([false, true]);
    const [lamp] = artworkLights([onBoard], track, layout);
    const fixture = computeFixtureTransform(onBoard, layout.wallHeight);
    expect(lamp.position.y).toBeCloseTo(fixture.stripPosition[1], 6);
    expect(fixture.basePosition[1] + 0.055).toBeLessThanOrEqual(3);
    expect(lamp.position.y).toBeGreaterThan(onBoard.position[1] + onBoard.height / 2);
  });
});

describe("the steel frame", () => {
  it("wraps the board in both directions, stands on the floor and faces outward", () => {
    for (const axis of ["x", "z"] as const) {
      const [p] = room(spec({ axis })).partitions!;
      const g = buildPartitionFrames([p])!;
      g.computeBoundingBox();
      const size = g.boundingBox!.getSize(new THREE.Vector3());
      const [along, across] = axis === "x" ? [size.x, size.z] : [size.z, size.x];
      expect(g.boundingBox!.min.y).toBeCloseTo(0, 6);
      expect(size.y).toBeGreaterThan(p.height);
      expect(along).toBeGreaterThan(p.length);
      expect(across).toBeGreaterThan(PARTITION_THICKNESS);
      expect(across).toBeLessThan(PARTITION_THICKNESS + 0.04);
      const hit = new THREE.Raycaster(new THREE.Vector3(...(axis === "x" ? [5, 1, 0] : [0, 1, 5]) as [number, number, number]), new THREE.Vector3(...(axis === "x" ? [-1, 0, 0] : [0, 0, -1]) as [number, number, number]))
        .intersectObject(new THREE.Mesh(g, new THREE.MeshBasicMaterial()))[0];
      expect(hit.distance).toBeCloseTo(5 - along / 2, 4);
    }
  });
});
