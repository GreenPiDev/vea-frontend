import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { TERRACE, glassFrontLight, frontParts, frontPoint, glassPlane, type GlassFrontWall } from "./glassFront";
import { collides, hasLineOfSight, sightBoxes } from "./clickNavigationGeometry";
import { levelNav, walkableLevelPoint } from "./levels";
import { planRoute } from "./routePlanner";
import { buildGlassFrontCeiling, buildGlassFrontCheeks, buildGlassFrontExterior, buildGlassFrontPane, buildGlassFrontPier, buildGlassFrontSteel, columnFeet } from "./glassFrontGeometry";
import { buildRoomLayout } from "./galleryLayout";
import { sunSetupFor, sunVisibility } from "./sunLight";
import { panoramaToWorld, rotationForSunDirection, windowFormFactor } from "./windowLight";
import { PANORAMA_LIGHT } from "./outdoorPanoramaLight";

const WALLS: GlassFrontWall[] = ["north", "south", "east", "west"];
const layoutFor = (wallId: GlassFrontWall, lean = 1.9) =>
  buildRoomLayout([18, 14], 4.6, undefined, undefined, [{ id: "w", wallId, alongFraction: 0.5, width: 1, height: 1, sillHeight: 1, styleId: "modern" }], undefined, undefined, undefined, undefined, { wallId, lean, pier: true });

describe.each(WALLS)("glass front on the %s wall", (wallId) => {
  const layout = layoutFor(wallId);
  const front = layout.glassFront!;
  const centre = new THREE.Vector3(0, 1.5, 0);

  it("leans outward and looks into the room", () => {
    const { normal } = glassPlane(front);
    const foot = frontPoint(front, 0, 0, 0);
    const head = frontPoint(front, 0, 4.6, 1.9);
    expect(Math.hypot(head.x, head.z)).toBeGreaterThan(Math.hypot(foot.x, foot.z));
    expect(centre.clone().sub(foot).dot(normal)).toBeGreaterThan(0);
  });

  it("keeps the wall as a barrier, adds the columns' feet inside the room and drops that wall's windows", () => {
    expect(layout.walls.map((w) => w.id)).toContain(wallId);
    expect(layout.windows).toEqual([]);
    const feet = columnFeet(front);
    expect(feet.length).toBeGreaterThan(2);
    for (const [x, z] of feet) {
      expect(Math.abs(x)).toBeLessThan(9);
      expect(Math.abs(z)).toBeLessThan(7);
      expect(layout.colliders.some((c) => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ)).toBe(true);
    }
  });

  it("every room-side surface faces the visitor", () => {
    const meshes = [buildGlassFrontPane(front), buildGlassFrontCeiling(front, () => [0, 0]), buildGlassFrontCheeks(front, 2)].map(
      (g) => new THREE.Mesh(g, new THREE.MeshBasicMaterial())
    );
    const targets = [frontPoint(front, 0.4, 2, 0.06 + (1.9 * 2) / 4.6), frontPoint(front, 1, 4.6, 1), frontPoint(front, front.half, 3.5, 0.8)];
    targets.forEach((target, i) => {
      const hit = new THREE.Raycaster(centre, target.clone().sub(centre).normalize()).intersectObject(meshes[i])[0];
      expect(hit?.point.distanceTo(target)).toBeLessThan(1e-3);
    });
  });

  it("steel and pier stay between floor grille and sunshade, finite everywhere", () => {
    for (const g of [buildGlassFrontSteel(front), buildGlassFrontPier(front, 2)!]) {
      g.computeBoundingBox();
      const b = g.boundingBox!;
      expect([...b.min.toArray(), ...b.max.toArray()].every(Number.isFinite)).toBe(true);
      expect(b.min.y).toBeGreaterThan(-0.35);
      expect(b.max.y).toBeLessThan(5.1);
    }
  });

  it("the terrace is reached through the door, on foot or by clicking it through the glass", () => {
    const { door, pier } = frontParts(front);
    const middle = (door.from + door.to) / 2;
    expect(Math.abs(middle - pier!)).toBeGreaterThan(1);
    const inside = frontPoint(front, middle - 3, 0, -4);
    const outside = frontPoint(front, middle - 3, 0, 3);
    const nav = levelNav(layout);
    const { colliders, walls } = nav.levels[0];
    // Straight through the glass: visible, not walkable.
    expect(hasLineOfSight(inside, outside, sightBoxes(layout))).toBe(true);
    expect(hasLineOfSight(inside, outside, walls)).toBe(false);
    const eye = { x: inside.x, y: 1.7, z: inside.z };
    const dir = outside.clone().sub(new THREE.Vector3(eye.x, eye.y, eye.z)).normalize();
    expect(walkableLevelPoint(nav, eye, dir, sightBoxes(layout))).not.toBeNull();
    for (const [a, b] of [[inside, outside], [outside, inside]]) {
      const route = planRoute(a, b, colliders, walls);
      expect(route.passThrough).toBe(false);
      // Every step of the way is free, and it crosses the glass line inside the door bay.
      let p = { x: a.x, z: a.z };
      for (const q of route.points) {
        for (let i = 0; i <= 40; i++) {
          const x = p.x + ((q.x - p.x) * i) / 40;
          const z = p.z + ((q.z - p.z) * i) / 40;
          expect(collides(x, z, colliders)).toBe(false);
          const rel = [x - front.centre[0], z - front.centre[1]];
          const s = rel[0] * front.along[0] + rel[1] * front.along[1];
          const o = rel[0] * front.out[0] + rel[1] * front.out[1];
          if (o > -0.1 && o < 0.6) expect(s > door.from && s < door.to).toBe(true);
        }
        p = q;
      }
    }
  });

  it("nobody leaves the terrace: not past the railings, nor behind the building", () => {
    const { colliders } = layout;
    const end = front.half + TERRACE.beyond;
    const walk = (s: number, o: number, ds: number, dO: number) => {
      let last = [s, o];
      for (let i = 1; i < 200; i++) {
        const at = [s + ds * i * 0.1, o + dO * i * 0.1];
        const p = frontPoint(front, at[0], 0, at[1]);
        if (collides(p.x, p.z, colliders)) break;
        last = at;
      }
      return last;
    };
    expect(walk(0, 3, 0, 1)[1]).toBeLessThan(TERRACE.depth);
    expect(walk(0, 3, 1, 0)[0]).toBeLessThan(end);
    expect(walk(0, 3, -1, 0)[0]).toBeGreaterThan(-end);
    for (const s of [end - 1, 1 - end]) expect(walk(s, 3, 0, -1)[1]).toBeGreaterThan(0);
    // Clicks beyond the railing go nowhere.
    const eye = frontPoint(front, 0, 1.7, 3);
    const far = frontPoint(front, 0, 0, 9);
    expect(walkableLevelPoint(levelNav(layout), eye, far.sub(eye).normalize(), sightBoxes(layout))).toBeNull();
  });

  it("from the terrace the building shows its outside, which can't be seen from the room", () => {
    const mesh = new THREE.Mesh(buildGlassFrontExterior(front, 2), new THREE.MeshBasicMaterial());
    const eye = frontPoint(front, 0, 1.7, 4);
    const wing = frontPoint(front, front.half + 1.5, 2, 0.01);
    const hit = new THREE.Raycaster(eye, wing.clone().sub(eye).normalize()).intersectObject(mesh)[0];
    expect(hit.point.distanceTo(wing)).toBeLessThan(1e-3);
    for (const target of [wing, frontPoint(front, 0, 4.8, 2)]) {
      expect(new THREE.Raycaster(centre, target.clone().sub(centre).normalize()).intersectObject(mesh)).toEqual([]);
    }
  });

  it("lights the floor, more near the glass than across the room", () => {
    const light = glassFrontLight(front, "mountain", 0);
    const up = new THREE.Vector3(0, 1, 0);
    const near = windowFormFactor(frontPoint(front, 0, 0, -2), up, light);
    expect(near).toBeGreaterThan(windowFormFactor(frontPoint(front, 0, 0, -10), up, light));
    expect(windowFormFactor(frontPoint(front, 0, 0, 3), up, light)).toBe(0);
    expect(Math.max(...light.radiance)).toBeGreaterThan(0.5);
  });

  it("throws the columns' and pier's shadows where the sun really leaves them", () => {
    const sunData = PANORAMA_LIGHT.mountain.sun!;
    const rotation = rotationForSunDirection(sunData.phi, front.out[0] + front.along[0] * 0.5, front.out[1] + front.along[1] * 0.5);
    const sun = panoramaToWorld(sunData.phi, sunData.elevation, rotation);
    const setup = sunSetupFor([], "mountain", rotation, undefined, front);
    const { columns, pier } = frontParts(front);
    /** Floor point in the shadow of the point `inset` inside the glass at (s, height up the slope v). */
    const shadowOf = (s: number, v: number, inset: number) => {
      const { up, normal } = glassPlane(front);
      const p = frontPoint(front, s, 0, 0.06).addScaledVector(up, v).addScaledVector(normal, inset);
      return p.addScaledVector(sun, -p.y / sun.y);
    };
    expect(sunVisibility(shadowOf(columns[1], 1.1, 0.42), setup)).toBeLessThan(0.05);
    expect(sunVisibility(shadowOf(pier!, 1.1, 0.65), setup)).toBeLessThan(0.05);
    // Somewhere along the front the sun does get through.
    const lit = Array.from({ length: 60 }, (_, i) => sunVisibility(shadowOf(-5 + i / 6, 1.1, 0), setup)).filter((v) => v > 0.4);
    expect(lit.length).toBeGreaterThan(20);
  });
});

it("a room without one is untouched", () => {
  expect(buildRoomLayout([18, 14], 4.6).glassFront).toBeUndefined();
});
