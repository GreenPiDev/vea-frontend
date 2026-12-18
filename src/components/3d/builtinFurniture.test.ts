import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { adaptExhibitionTemplate, buildTemplateTheme } from "./backendAdapter";
import { collides } from "./clickNavigationGeometry";
import { ROOM_PRESETS } from "./roomPresets";
import { levelNav, standUpPoint } from "./levels";
import { findNearestSeat } from "./seating";
import { BENCH_HEIGHT, PLATFORM_HEIGHT, buildBuiltinParts, builtinUrl, isBuiltinFurniture, parseBuiltin } from "./builtinFurniture";

function bounds(url: string) {
  const box = new THREE.Box3();
  const parts = buildBuiltinParts(parseBuiltin(url)!);
  for (const { geometry } of parts) {
    geometry.computeBoundingBox();
    box.union(geometry.boundingBox!);
  }
  return { box, parts };
}

describe("built-in furniture", () => {
  it("reads kind and size from the URL, clamped; unknown ones are dropped", () => {
    expect(parseBuiltin(builtinUrl("platform", 3.8, 2.6))).toEqual({ kind: "platform", width: 3.8, depth: 2.6, deck: "oak" });
    expect(parseBuiltin("builtin:bench?w=99&d=x")).toEqual({ kind: "bench", width: 2.6, depth: 0.46, deck: "oak" });
    expect(parseBuiltin("builtin:throne")).toBeNull();
    expect(isBuiltinFurniture("/furnitures/galeri_banki.glb")).toBe(false);
  });

  it("a platform's deck is chosen in the URL (oak by default, unknown ones fall back) and changes only its top", () => {
    expect(builtinUrl("platform", 3.8, 2.6)).toBe("builtin:platform?w=3.8&d=2.6");
    expect(parseBuiltin(builtinUrl("platform", 3.8, 2.6, "walnut"))?.deck).toBe("walnut");
    expect(parseBuiltin(builtinUrl("platform", 3.8, 2.6, "concrete"))?.deck).toBe("concrete");
    expect(parseBuiltin("builtin:platform?w=3&d=2&deck=gold")?.deck).toBe("oak");
    expect(parseBuiltin("builtin:bench?w=1.6&d=0.46&deck=walnut")?.deck).toBe("oak");
    const materials = (u: string) => buildBuiltinParts(parseBuiltin(u)!).map((p) => p.material);
    expect(materials(builtinUrl("platform", 3, 2))).toEqual(["marble", "oak"]);
    expect(materials(builtinUrl("platform", 3, 2, "walnut"))).toEqual(["marble", "walnut"]);
    expect(bounds(builtinUrl("platform", 3, 2, "walnut")).box.max.y).toBeCloseTo(PLATFORM_HEIGHT, 5);
  });

  it("fills its footprint exactly and stands on the floor", () => {
    for (const [url, w, h, d] of [
      [builtinUrl("platform", 3.8, 2.6), 3.8, PLATFORM_HEIGHT, 2.6],
      [builtinUrl("bench", 1.6, 0.46), 1.6, BENCH_HEIGHT, 0.46],
    ] as const) {
      const { box } = bounds(url);
      expect(box.min.y).toBeCloseTo(0, 5);
      expect(box.max.y).toBeCloseTo(h, 5);
      expect(box.max.x - box.min.x).toBeCloseTo(w, 5);
      expect(box.max.z - box.min.z).toBeCloseTo(d, 5);
    }
  });

  it("the bench is open underneath and every surface faces outward", () => {
    const { parts } = bounds(builtinUrl("bench", 1.6, 0.46));
    const mesh = new THREE.Mesh(parts[0].geometry, new THREE.MeshBasicMaterial());
    const cast = (o: [number, number, number], d: [number, number, number]) =>
      new THREE.Raycaster(new THREE.Vector3(...o), new THREE.Vector3(...d)).intersectObject(mesh)[0];
    expect(cast([0, 2, 0.1], [0, -1, 0]).point.y).toBeCloseTo(BENCH_HEIGHT, 5);
    expect(cast([0, 0.1, 0.1], [0, 1, 0]).point.y).toBeCloseTo(BENCH_HEIGHT - 0.045, 5);
    expect(cast([0, 0.2, 2], [0, 0, -1])).toBeUndefined();
    expect(cast([2, 0.2, 0.1], [-1, 0, 0]).point.x).toBeCloseTo(0.8, 5);
    const n = parts[0].geometry.attributes.normal;
    for (let i = 0; i < n.count; i++) expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))).toBeCloseTo(1, 5);
  });
});

describe("sitting on built-in furniture", () => {
  const roomWith = (url: string, rotationY: number) => {
    const preset = ROOM_PRESETS[0];
    return adaptExhibitionTemplate({
      ...preset,
      id: "t",
      organizationId: "",
      name: "",
      createdAt: "",
      theme: buildTemplateTheme(preset),
      roomShape: { ...preset.roomShape, furniture: [{ furnitureId: url, x: 1, z: -0.5, rotationY }] },
    });
  };
  /** The way a seated visitor looks (Player.tsx: rotationY + π, camera yaw 0 = −z). */
  const look = (rotationY: number): [number, number] => [Math.sin(rotationY), Math.cos(rotationY)];

  it.each([
    ["platform", builtinUrl("platform", 3.8, 2.6), 1.9, 1.3, 4],
    ["small platform", builtinUrl("platform", 2.4, 1.6), 1.2, 0.8, 4],
    ["bench", builtinUrl("bench", 1.6, 0.46), 0.8, 0.23, 2],
  ] as const)("%s: from anywhere along a side one sits there, looks outward and can stand up again", (_n, url, hw, hd, sides) => {
    for (const turn of [0, 0.6, Math.PI / 2]) {
      const room = roomWith(url, turn);
      const world = (x: number, z: number): [number, number] => [x * Math.cos(turn) + z * Math.sin(turn), -x * Math.sin(turn) + z * Math.cos(turn)];
      const normals = ([[0, 1], [0, -1], [1, 0], [-1, 0]] as [number, number][]).slice(0, sides);
      for (const [nx, nz] of normals) {
        for (const f of [-0.95, 0, 0.95]) {
          // Standing 0.5 m off the side.
          const [dx, dz] = world(nx ? nx * (hw + 0.5) : f * hw, nz ? nz * (hd + 0.5) : f * hd);
          const hit = findNearestSeat(room.seats!, 1 + dx, -0.5 + dz);
          expect(hit).not.toBeNull();
          // Near a corner the neighbouring side may be as close; in the middle it's this one.
          if (f !== 0) continue;
          const [lx, lz] = look(hit!.seat.rotationY);
          const [ox, oz] = world(nx, nz);
          expect(lx * ox + lz * oz).toBeCloseTo(1, 6);
        }
      }
      for (const s of room.seats!) {
        const [lx, lz] = look(s.rotationY);
        const up = standUpPoint(levelNav(room.customLayout!), s, 0, { x: lx, z: lz })!;
        expect(up).not.toBeNull();
        expect(collides(up.x, up.z, room.customLayout!.colliders)).toBe(false);
      }
    }
  });
});

describe("standUpPoint", () => {
  const box = (minX: number, maxX: number) => ({ minX, maxX, minZ: -2, maxZ: 2 });
  const nav = (walls: ReturnType<typeof box>[]) => ({ levels: [{ y: 0, colliders: [box(-1, 1), ...walls], walls }], stair: null, blockers: [], slab: null });

  it("stays put when already free, and never steps through a wall", () => {
    expect(standUpPoint(nav([]), { x: 3, z: 0 }, 0, { x: 1, z: 0 })).toBeNull();
    expect(standUpPoint(nav([]), { x: 0.8, z: 0 }, 0, { x: 1, z: 0 })!.x).toBeCloseTo(1.7);
    // A wall right in front: the far side is free, but not reachable.
    expect(standUpPoint(nav([box(1.5, 1.7)]), { x: 0.8, z: 0 }, 0, { x: 1, z: 0 })).toBeNull();
  });
});
