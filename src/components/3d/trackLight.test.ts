import { describe, expect, it } from "vitest";
import * as THREE from "three";
import type { Artwork } from "./artworks";
import { buildRoomLayout } from "./galleryLayout";
import { pictureLightIrradiance, pictureLightPlacement } from "./pictureLight";
import type { SkylightSpec } from "./skylight";
import { artworkLights, trackInstances, trackLightPlacement, trackRig, usesTrack } from "./trackLight";

const SKY: SkylightSpec = { margin: 1.2, rise: 1.2, transition: "cove", glass: "frosted", lattice: "grid", spacing: 1.4, color: "#888" };
const art = (id: string, position: [number, number, number], rotationY: number): Artwork => ({
  id, title: "", artist: "", year: "", exhibitionId: "x", image: "", aspect: 1.2, height: 1.2, frame: null, position, rotationY,
});
const north = art("n", [1, 1.6, -5.78], 0);
const east = art("e", [7.78, 1.6, 0], -Math.PI / 2);
const flat = buildRoomLayout([16, 12], 4);

describe("track lights", () => {
  it("shine from the room side, under the ceiling, and keep off a skylight's opening", () => {
    const layout = buildRoomLayout([16, 12], 4, undefined, undefined, undefined, undefined, undefined, SKY);
    for (const a of [north, east]) {
      const p = trackLightPlacement(a, trackRig({ type: "track" }, layout)).position;
      const o = layout.skylight!.opening;
      expect(p.y).toBeLessThan(4);
      expect(p.y).toBeGreaterThan(2.2);
      expect(p.x > o.maxX || p.z < o.minZ).toBe(true);
      expect(Math.abs(p.x)).toBeLessThan(7.85);
      expect(Math.abs(p.z)).toBeLessThan(5.85);
    }
  });

  it("give the canvas the same exposure as a picture lamp", () => {
    const n = new THREE.Vector3(0, 0, 1);
    const lamp = pictureLightPlacement(north, 4);
    for (const type of ["track", "pendantTrack"] as const) {
      const spot = trackLightPlacement(north, trackRig({ type }, flat));
      for (const dy of [-0.55, 0, 0.55]) {
        const p = new THREE.Vector3(1, 1.6 + dy, lamp.position.z - lamp.standoff);
        expect(pictureLightIrradiance(p, n, spot)).toBeCloseTo(pictureLightIrradiance(p, n, lamp), 3);
      }
    }
  });

  it("a pendant rail hangs lower than one on the ceiling", () => {
    expect(trackRig({ type: "pendantTrack" }, flat).railY).toBeLessThan(trackRig({ type: "track" }, flat).railY);
  });

  it("rooms without the setting, and mezzanine rooms, keep their picture lamps", () => {
    const lamps = [north].map((a) => pictureLightPlacement(a, 4));
    expect(artworkLights([north], undefined, flat)).toEqual(lamps);
    expect(usesTrack({ type: "track" }, { mezzanine: {} as never })).toBe(false);
  });

  it("rails of neighbouring walls meet in a flush corner, neither sticking out past the other", () => {
    const rails = trackInstances([north, east], { type: "track" }, flat).boxes.filter((b) => Math.max(...(b.scale as readonly number[])) > 5);
    expect(rails).toHaveLength(2);
    const edge = (b: (typeof rails)[number], axis: 0 | 2, sign: 1 | -1) => b.position[axis] + (sign * (b.scale as readonly number[])[axis]) / 2;
    // North-east corner: outer edges at +x and −z.
    expect(edge(rails[0], 0, 1)).toBeCloseTo(edge(rails[1], 0, 1), 6);
    expect(edge(rails[0], 2, -1)).toBeCloseTo(edge(rails[1], 2, -1), 6);
  });

  it("one spot per painting, aimed at it; rails stay inside the room", () => {
    const { spots, boxes } = trackInstances([north, east], { type: "pendantTrack" }, flat);
    expect(spots).toHaveLength(2);
    const aim = new THREE.Vector3(0, -1, 0).applyQuaternion(spots[0].quaternion!);
    const want = new THREE.Vector3(...north.position).sub(new THREE.Vector3(...spots[0].position)).normalize();
    expect(aim.distanceTo(want)).toBeLessThan(1e-6);
    for (const b of boxes) {
      const [sx, sy, sz] = b.scale as [number, number, number];
      expect(Math.abs(b.position[0]) + sx / 2).toBeLessThan(7.85);
      expect(b.position[1] + sy / 2).toBeLessThanOrEqual(4 + 1e-6);
      expect(Math.abs(b.position[2]) + sz / 2).toBeLessThan(5.85);
    }
  });
});
