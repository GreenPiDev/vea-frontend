// Ready-made rooms a curator can start a template from (sergi-premium-salonlar.md Adım 8). A preset is exactly what a
// saved template holds, so it goes through the same form, adapter and renderer as any other room — everything stays
// editable after picking it. The dev pages (/dev/rooms/:id) show these same presets.
//
// `isiklik` is the room the user signed off as flawless (2026-12-18): don't retune it without asking.

import type { RectangleRoomShape } from "../../lib/api/domains/exhibitionTemplates";
import { builtinUrl } from "./builtinFurniture";

export interface RoomPreset {
  id: "isiklik" | "lacivert" | "beyaz" | "cephe";
  /** i18n keys. */
  nameKey: string;
  descriptionKey: string;
  wallHeight: number;
  wallColor: string;
  floorColor: string;
  ceilingColor: string;
  floorTextureId?: string;
  wallTextureId?: string;
  ceilingTextureId?: string;
  roomShape: RectangleRoomShape;
}

const BENCH = builtinUrl("bench", 1.6, 0.46);
const bench = (x: number, z: number, rotationY = 0) => ({ furnitureId: BENCH, x, z, rotationY });
const BLACK_TRACK = { type: "track", color: "black" } as const;

export const ROOM_PRESETS: readonly RoomPreset[] = [
  {
    id: "isiklik",
    nameKey: "roomPresetIsiklikName",
    descriptionKey: "roomPresetIsiklikDescription",
    wallHeight: 3.8,
    // The wall colour is the tinted concrete's own tone: it feeds the bounce light and the skirting.
    wallColor: "#4c4a49",
    floorColor: "#c9a77c",
    ceilingColor: "#f3eee6",
    floorTextureId: "WoodFloor051",
    wallTextureId: "Concrete014",
    roomShape: {
      kind: "rectangle",
      width: 16,
      depth: 13,
      ceilingLightsEnabled: false,
      skylight: { margin: 1.9, rise: 1.3, transition: "cove", glass: "frosted", lattice: "grid", spacing: 1.5, color: "#8f857b" },
      artworkLighting: BLACK_TRACK,
      look: { wallTextureTint: "#776f6c", wallPanels: { width: 1.25 }, canvas: { depth: 0.08, color: "#141414" } },
      furniture: [{ furnitureId: builtinUrl("platform", 3.8, 2.6), x: 0, z: 0, rotationY: 0 }],
    },
  },
  {
    id: "lacivert",
    nameKey: "roomPresetLacivertName",
    descriptionKey: "roomPresetLacivertDescription",
    wallHeight: 4.2,
    wallColor: "#1c2454",
    floorColor: "#b79f82",
    ceilingColor: "#f1ece2",
    floorTextureId: "WoodFloor051",
    roomShape: {
      kind: "rectangle",
      width: 18,
      depth: 14,
      ceilingLightsEnabled: false,
      skylight: { margin: 3.2, rise: 1.4, transition: "well", glass: "sky", lattice: "triangle", spacing: 1.1, color: "#f4f2ee" },
      artworkLighting: BLACK_TRACK,
      partitions: [
        { id: "1", x: -3.2, z: 0.8, axis: "x", length: 2.6, height: 3 },
        { id: "2", x: 3, z: -2, axis: "x", length: 2.6, height: 3 },
      ],
      furniture: [bench(3, 1), bench(-3.2, -3)],
      outdoor: { panoramaId: "garden" },
    },
  },
  {
    id: "beyaz",
    nameKey: "roomPresetBeyazName",
    descriptionKey: "roomPresetBeyazDescription",
    wallHeight: 4.2,
    wallColor: "#e6e1d8",
    floorColor: "#c4ab8b",
    ceilingColor: "#f1ece2",
    floorTextureId: "WoodFloor051",
    roomShape: {
      kind: "rectangle",
      width: 18,
      depth: 14,
      ceilingLightsEnabled: false,
      skylight: { margin: 3, rise: 1.8, transition: "well", glass: "sky", lattice: "triangle", spacing: 1.3, color: "#f4f2ee" },
      artworkLighting: BLACK_TRACK,
      look: { wallPanels: { width: 3.2, joint: 0.02 }, baseboardColor: "#55585c", canvas: { depth: 0.05, color: "#17171a" } },
      partitions: [
        { id: "1", x: 0, z: -1.2, axis: "x", length: 3, height: 3 },
        { id: "2", x: 5, z: 1.5, axis: "z", length: 2.8, height: 3 },
      ],
      furniture: [bench(-3, 1.6), bench(2.2, 1.8, Math.PI / 2), bench(-3, -3.4)],
      outdoor: { panoramaId: "garden", rotationY: 2.2 },
    },
  },
  {
    id: "cephe",
    nameKey: "roomPresetCepheName",
    descriptionKey: "roomPresetCepheDescription",
    wallHeight: 4.6,
    wallColor: "#303134",
    floorColor: "#bba78e",
    ceilingColor: "#8f9193",
    floorTextureId: "WoodFloor051",
    ceilingTextureId: "Concrete014",
    roomShape: {
      kind: "rectangle",
      width: 18,
      depth: 14,
      ceilingLights: [-3.5, 1, 5.5].flatMap((x) => [-3.8, 0, 3.8].map((z) => ({ x, z }))),
      glassFront: { wallId: "west", lean: 1.9, pier: true },
      artworkLighting: BLACK_TRACK,
      look: { canvas: { depth: 0.05, color: "#141414" } },
      partitions: [{ id: "1", x: 4.2, z: 1.4, axis: "x", length: 4.6, height: 3.4, color: "#303134" }],
      furniture: [bench(0.2, -2.2)],
      // The sun stands outside the glass, a little to the south: long diagonal shadows across the floor.
      outdoor: { panoramaId: "mountain", rotationY: 4.38 },
    },
  },
];
