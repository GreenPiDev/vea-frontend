import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildRoomLayout } from "./galleryLayout";
import { glazingShare, latticeBeams, vaultProfile, type SkylightSpec } from "./skylight";
import { buildCeilingBandGeometry, buildSkylightGeometry } from "./skylightGeometry";
import { skylightLighting } from "./skylightLight";
import { sunBounceLights } from "./daylightBounce";
import { PANORAMA_LIGHT } from "./outdoorPanoramaLight";
import { sunSetupFor, sunVisibility } from "./sunLight";
import { TEST_THEME } from "./__fixtures__/testTheme";

const SPEC: SkylightSpec = { margin: 2, rise: 1.2, transition: "cove", glass: "frosted", lattice: "grid", spacing: 1.4, color: "#8d8378" };
const room = (spec: Partial<SkylightSpec> = {}, size: [number, number] = [16, 12]) =>
  buildRoomLayout(size, 4, undefined, undefined, undefined, undefined, undefined, { ...SPEC, ...spec });

describe("resolveSkylight", () => {
  it("keeps the low band's width from the walls' inner faces and the soffit at wallHeight", () => {
    const s = room().skylight!;
    expect(s.opening.minX).toBeCloseTo(-8 + 0.15 + 2);
    expect(s.opening.maxZ).toBeCloseTo(6 - 0.15 - 2);
    expect(s.openingY).toBe(4);
    expect(s.glassY).toBeGreaterThan(5.2);
  });

  it("shrinks a band that is too wide and gives up in a room too small for an opening", () => {
    const s = room({ margin: 10 }).skylight!;
    expect(s.opening.maxZ - s.opening.minZ).toBeCloseTo(2);
    expect(room({}, [4, 3]).skylight).toBeUndefined();
  });

  it("leaves walls and colliders exactly as in a flat-ceilinged room", () => {
    const flat = buildRoomLayout([16, 12], 4);
    expect(room().walls).toEqual(flat.walls);
    expect(room().colliders).toEqual(flat.colliders);
  });
});

describe("ceiling fixtures under a skylight", () => {
  it("hang from the low band only", () => {
    const { skylight, ceilingSpots } = room();
    const o = skylight!.opening;
    expect(ceilingSpots.length).toBeGreaterThan(4);
    for (const [x, y, z] of ceilingSpots) {
      expect(y).toBeLessThan(4);
      expect(x < o.minX || x > o.maxX || z < o.minZ || z > o.maxZ).toBe(true);
      expect(Math.abs(x)).toBeLessThan(8);
      expect(Math.abs(z)).toBeLessThan(6);
    }
  });

  it("drops a placed lamp and a panel that would float in the opening, keeps the others", () => {
    const layout = buildRoomLayout(
      [16, 12],
      4,
      [
        { x: 0, z: 0 },
        { x: -7, z: 0 },
        { x: 3, z: 0, type: "panel", width: 2, depth: 2 },
      ],
      undefined,
      undefined,
      undefined,
      undefined,
      SPEC
    );
    expect(layout.ceilingSpots.map(([x]) => x)).toEqual([-7]);
    expect(layout.ceilingPanels).toEqual([]);
  });
});

describe("vault and lattice", () => {
  it("the cross-section runs from the opening's edge to the glazing's", () => {
    for (const transition of ["cove", "well"] as const) {
      const s = room({ transition }).skylight!;
      const p = vaultProfile(s);
      expect(p[0]).toMatchObject({ inset: 0, y: 0 });
      expect(p.at(-1)!.inset).toBeCloseTo(s.glazing.minX - s.opening.minX);
      for (let i = 1; i < p.length; i++) expect(p[i].y).toBeGreaterThanOrEqual(p[i - 1].y - 1e-9);
    }
  });

  it("every beam stays inside the glazing, for every pattern", () => {
    for (const lattice of ["grid", "triangle", "louver"] as const) {
      const s = room({ lattice }).skylight!;
      const beams = latticeBeams(s);
      expect(beams.length).toBeGreaterThan(8);
      for (const b of beams)
        for (const [x, z] of [b.from, b.to]) {
          expect(x).toBeGreaterThanOrEqual(s.glazing.minX - 1e-6);
          expect(x).toBeLessThanOrEqual(s.glazing.maxX + 1e-6);
          expect(z).toBeGreaterThanOrEqual(s.glazing.minZ - 1e-6);
          expect(z).toBeLessThanOrEqual(s.glazing.maxZ + 1e-6);
        }
      const share = glazingShare(s);
      expect(share).toBeGreaterThan(0.35);
      expect(share).toBeLessThan(0.97);
    }
  });

  it("a denser lattice lets less through", () => {
    expect(glazingShare(room({ spacing: 0.6 }).skylight!)).toBeLessThan(glazingShare(room({ spacing: 2 }).skylight!));
  });
});

describe("geometry", () => {
  it("the ceiling band covers the room minus the opening and keeps the full plane's UVs", () => {
    const { skylight, room: r } = room();
    const o = skylight!.opening;
    const g = buildCeilingBandGeometry(r.size, r.center, o);
    const pos = g.attributes.position;
    const index = g.index!;
    const v = (i: number) => new THREE.Vector3().fromBufferAttribute(pos, index.getX(i));
    let area = 0;
    for (let i = 0; i < index.count; i += 3) {
      const cross = v(i + 1).sub(v(i)).cross(v(i + 2).sub(v(i)));
      expect(cross.z).toBeGreaterThan(0);
      area += cross.z / 2;
    }
    expect(area).toBeCloseTo(16 * 12 - (o.maxX - o.minX) * (o.maxZ - o.minZ), 4);
    expect([g.attributes.uv.getX(0), g.attributes.uv.getY(0)]).toEqual([0, 0]);
    expect([g.attributes.uv.getX(15), g.attributes.uv.getY(15)]).toEqual([1, 1]);
  });

  it("every surface but the glowing pane carries the ceiling's scan, crossing beams the same one", () => {
    const layout = room({ lattice: "grid" });
    const s = layout.skylight!;
    const g = buildSkylightGeometry(s, skylightLighting(s, layout, TEST_THEME, "garden", 0), [0.8, 0.8, 0.8], 4);
    const { position: pos, scan, scanUv: uv } = g.attributes;
    const bare = Array.from(scan.array).filter((v) => v === 0);
    expect(bare).toHaveLength(4);
    const lowest = s.glassY - 0.01 - 0.09;
    let undersides = 0;
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getY(i) - lowest) > 1e-5 || scan.getX(i) > 0.9) continue;
      // Bevel corners touch this height too; undersides come four in a row with plan coordinates.
      if (Math.abs(uv.getX(i) - pos.getX(i) / 4) < 1e-6 && Math.abs(uv.getY(i) - pos.getZ(i) / 4) < 1e-6) undersides++;
    }
    expect(undersides).toBeGreaterThan(20);
  });

  it("the vault faces the room and has finite, non-negative light", () => {
    for (const transition of ["cove", "well"] as const) {
      const layout = room({ transition });
      const s = layout.skylight!;
      const g = buildSkylightGeometry(s, skylightLighting(s, layout, TEST_THEME, "garden", 0), [0.8, 0.8, 0.8]);
      for (const c of g.attributes.color.array) expect(Number.isFinite(c) && c >= 0).toBe(true);
      const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
      // From the room's centre, up and out at the vault's lower part on all four sides.
      const eye = new THREE.Vector3(0, 1.7, 0);
      for (const [x, z] of [[s.opening.minX, 0], [s.opening.maxX, 0], [0, s.opening.minZ], [0, s.opening.maxZ]]) {
        const dir = new THREE.Vector3(x, s.openingY + 0.1, z).sub(eye).normalize();
        const hit = new THREE.Raycaster(eye, dir).intersectObject(mesh)[0];
        expect(hit?.point.y).toBeCloseTo(s.openingY + 0.1, 1);
      }
    }
  });
});

describe("sun through the skylight", () => {
  const layout = room({ glass: "sky", transition: "well", lattice: "triangle", spacing: 1.2 });
  const s = layout.skylight!;
  const setup = sunSetupFor([], "garden", 0.4, s);
  const sun = setup.direction!;
  /** Floor point whose sun ray crosses the glass at (x, z). */
  const under = (x: number, z: number) => new THREE.Vector3(x - (sun.x * s.glassY) / sun.y, 0, z - (sun.z * s.glassY) / sun.y);

  it("falls on the floor in a broken pattern, and only where the ray clears the low ceiling", () => {
    let lit = 0;
    let dark = 0;
    for (let x = -7.8; x < 7.8; x += 0.13) {
      for (let z = -5.8; z < 5.8; z += 0.13) {
        const p = new THREE.Vector3(x, 0, z);
        const v = sunVisibility(p, setup);
        const t = s.openingY / sun.y;
        const [qx, qz] = [x + sun.x * t, z + sun.z * t];
        const o = s.opening;
        if (qx < o.minX || qx > o.maxX || qz < o.minZ || qz > o.maxZ) expect(v).toBe(0);
        else if (v > 0.9) lit++;
        else if (v < 0.1) dark++;
      }
    }
    expect(lit).toBeGreaterThan(300);
    expect(dark).toBeGreaterThan(100);
  });

  it("is blocked exactly under a beam", () => {
    // The triangular lattice's middle line runs along x through the glazing's centre.
    expect(sunVisibility(under(0.35, 0), setup)).toBeLessThan(0.2);
  });

  it("frosted glass passes a fainter sun with softer shadows", () => {
    const frosted = sunSetupFor([], "garden", 0.4, { ...s, glass: "frosted" }).windows[0];
    const clear = setup.windows[0];
    expect(frosted.strength!).toBeLessThan(clear.strength!);
    const partly = (m: Float32Array) => m.filter((v) => v > 0.02 && v < 0.98).length;
    expect(partly(frosted.mask)).toBeGreaterThan(partly(clear.mask));
  });

  it("an overcast sky casts none", () => {
    expect(PANORAMA_LIGHT.city.sun).toBeNull();
    expect(sunSetupFor([], "city", 0, s).windows).toHaveLength(0);
  });

  it("its patch bounces light back up from inside the room", () => {
    const light = skylightLighting(s, layout, TEST_THEME, "garden", 0.4).light;
    const [bounce] = sunBounceLights([light], setup, layout, [0.5, 0.5, 0.5]);
    expect(bounce.normal.y).toBe(1);
    expect(bounce.radiance[0]).toBeGreaterThan(0);
  });
});
