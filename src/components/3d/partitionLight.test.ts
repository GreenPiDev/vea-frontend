import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { partitionLampVisibility, polygonForm, skylightForm } from "./partitionLight";
import type { Partition } from "./partitions";

const Y = 4;
const R = { minX: -4, maxX: 4, minZ: -3, maxZ: 3 };
// Same winding as skylightLight.ts's downward emitter.
const corners = [[R.minX, R.minZ], [R.maxX, R.minZ], [R.maxX, R.maxZ], [R.minX, R.maxZ]].map(([x, z]) => new THREE.Vector3(x, Y, z));
const wall = (o: Partial<Partition> = {}): Partition => ({ id: "1", x: 1, z: -0.5, axis: "x", length: 2.5, height: 2.8, color: "#fff", ...o });

/** Brute force: sums the opening cell by cell, testing each sight line against the partitions as thin rectangles. */
function integrate(p: THREE.Vector3, n: THREE.Vector3, partitions: Partition[], N = 260): number {
  let e = 0;
  const dA = ((R.maxX - R.minX) * (R.maxZ - R.minZ)) / (N * N);
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const x = R.minX + ((R.maxX - R.minX) * (i + 0.5)) / N;
      const z = R.minZ + ((R.maxZ - R.minZ) * (j + 0.5)) / N;
      const d = new THREE.Vector3(x, Y, z).sub(p);
      const r2 = d.lengthSq();
      const cos = d.dot(n) / Math.sqrt(r2);
      if (cos <= 0) continue;
      const hidden = partitions.some((w) => {
        const [a, b, at, along] = w.axis === "x" ? [p.z - w.z, z - w.z, p.x, x] : [p.x - w.x, x - w.x, p.z, z];
        if (a * b >= 0) return false;
        const t = a / (a - b);
        return Math.abs(at + (along - at) * t - (w.axis === "x" ? w.x : w.z)) < w.length / 2 && p.y + (Y - p.y) * t < w.height;
      });
      if (!hidden) e += ((cos * d.y) / Math.sqrt(r2) / r2) * dA;
    }
  }
  return e;
}

const up = new THREE.Vector3(0, 1, 0);
const points: [number, number, number][] = [[0, 0, 0], [1, 0, 0.4], [1, 0, -1.2], [-3, 0, 2], [3.4, 0, -2.5], [1.5, 1, -2]];

describe("skylightForm", () => {
  it("without partitions is the plain polygon formula", () => {
    for (const q of points) {
      const p = new THREE.Vector3(...q);
      expect(skylightForm(p, up, corners, [])).toBeCloseTo(polygonForm(p, up, corners), 10);
    }
  });

  it("matches brute-force integration behind, beside and in front of a partition, in both directions", () => {
    for (const w of [wall(), wall({ axis: "z", x: 0.6, z: 0.3 })]) {
      for (const q of points) {
        const p = new THREE.Vector3(...q);
        expect(Math.abs(skylightForm(p, up, corners, [w]) - integrate(p, up, [w]))).toBeLessThan(0.02);
      }
    }
  });

  it("lights a wall standing under the opening from the half in front of it", () => {
    for (const n of [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0)]) {
      const p = new THREE.Vector3(0.5, 1.5, 0);
      const e = skylightForm(p, n, corners, []);
      expect(e).toBeGreaterThan(0.3);
      expect(Math.abs(e - integrate(p, n, []))).toBeLessThan(0.02);
    }
  });
});

describe("partitionLampVisibility", () => {
  const lamp = new THREE.Vector3(1, 3.9, 2);
  it("a lamp is hidden behind the board, seen beside it and over it", () => {
    expect(partitionLampVisibility(new THREE.Vector3(1, 0, -0.8), lamp, [wall()])).toBe(0);
    expect(partitionLampVisibility(new THREE.Vector3(-3, 0, -0.8), lamp, [wall()])).toBe(1);
    expect(partitionLampVisibility(new THREE.Vector3(1, 2.7, -2.5), lamp, [wall({ height: 2 })])).toBe(1);
    expect(partitionLampVisibility(new THREE.Vector3(1, 0, 0.5), lamp, [wall()])).toBe(1);
  });
});
