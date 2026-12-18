import { DEFAULT_MACRO_VARIATION } from "./macroVariation";

// Curated, license-clear (CC0, ambientCG.com) PBR texture presets a custom
// exhibition can pick for its walls/floor/ceiling instead of a flat color.
// Diffuse + roughness + normal maps (OpenGL/"GL" tangent-space convention,
// matching three.js's default normalMapType) are used — the normal map is
// downscaled to 512px (vs. 1024px color/roughness) since per-pixel surface
// detail doesn't need the same resolution as the albedo to read correctly,
// keeping the added texture weight small.

export interface SurfaceTexture {
  id: string;
  /** i18n key of the name shown in the panel's texture picker. */
  labelKey: string;
  /** Small preview shown in the builder's texture picker. */
  thumbnail: string;
  map: string;
  roughnessMap: string;
  normalMap: string;
  /** World meters per texture tile — controls repeat so the pattern reads at real-world scale. */
  tileSize: number;
  /**
   * Multiplies the baked normal map's perturbation strength (MeshStandardMaterial's
   * `normalScale`). Pure lighting-shader cost — no extra geometry/vertices/texture
   * fetches — so it's free to push higher for materials with real physical relief
   * (mortar lines, cobblestone joints, diamond plate ridges) that read too flat at
   * [1,1] under this scene's lighting; left near [1,1] for materials that are
   * genuinely closer to flat (polished marble, plaster, fabric).
   */
  normalScale: [number, number];
  /**
   * ± albedo amplitude of the low-frequency anti-tiling variation (macroVariation.ts). Higher on scans
   * whose repetition the eye catches most (brick, paving, travertine); the ceiling always uses
   * CEILING_MACRO_VARIATION. Default DEFAULT_MACRO_VARIATION.
   */
  macroVariation: number;
}

function tex(
  id: string,
  labelKey: string,
  tileSize: number,
  normalScale: [number, number] = [1, 1],
  macroVariation: number = DEFAULT_MACRO_VARIATION
): SurfaceTexture {
  return {
    id,
    labelKey,
    thumbnail: `/textures/${id}/thumb.jpg`,
    map: `/textures/${id}/color.jpg`,
    roughnessMap: `/textures/${id}/roughness.jpg`,
    normalMap: `/textures/${id}/normal.jpg`,
    tileSize,
    normalScale,
    macroVariation,
  };
}

export const FLOOR_TEXTURES: SurfaceTexture[] = [
  tex("WoodFloor051", "textureLightParquet", 3, [1.3, 1.3], 0.08),
  tex("WoodFloor034", "textureHerringboneParquet", 2, [1.4, 1.4], 0.08),
  tex("Wood051", "textureDarkWoodParquet", 3, [1.3, 1.3], 0.08),
  tex("Marble012", "textureGreyMarble", 2.5, [0.8, 0.8]),
  tex("Marble004", "textureCreamMarble", 3, [0.8, 0.8]),
  tex("Terrazzo003", "textureTerrazzo", 2, [1.2, 1.2], 0.08),
  tex("PavingStones142", "textureStonePaving", 1.5, [2.4, 2.4], 0.12),
  tex("MetalPlates006", "textureIndustrialMetalFloor", 2, [1.8, 1.8], 0.06),
  tex("Carpet013", "textureRedCarpet", 2, [1.4, 1.4], 0.06),
  tex("Concrete048", "texturePolishedConcrete", 3, [1, 1], 0.08),
];

export const WALL_TEXTURES: SurfaceTexture[] = [
  tex("Plaster001", "texturePlainPlaster", 3, [1, 1], 0.06),
  tex("Bricks097", "textureBrick", 2, [2.5, 2.5], 0.12),
  tex("WoodSiding009", "textureWoodPanel", 2.5, [1.5, 1.5]),
  tex("Wood062", "textureDarkWoodCladding", 2.5, [1.3, 1.3]),
  tex("Fabric026", "textureFabricCladding", 2, [1.3, 1.3]),
  tex("Marble012", "textureMarbleCladding", 3, [0.8, 0.8]),
  tex("Travertine009", "textureTravertine", 2.5, [1.6, 1.6], 0.1),
  tex("Concrete033", "textureRawConcreteWall", 3, [1.2, 1.2], 0.1),
  tex("Concrete014", "textureCastConcreteWall", 2.4, [1.3, 1.3], 0.1),
];

export const CEILING_TEXTURES: SurfaceTexture[] = [
  tex("Plaster003", "textureMatteWhitePlaster", 4),
  tex("Plaster007", "textureWarmCreamPlaster", 4),
  tex("Metal048A", "textureMetalCeiling", 3),
  tex("Concrete014", "textureRawConcreteCeiling", 4),
  tex("WoodSiding007", "textureWoodPanelCeiling", 3),
];

export function findTexture(list: SurfaceTexture[], id: string | undefined): SurfaceTexture | null {
  if (!id) return null;
  return list.find((t) => t.id === id) ?? null;
}

// Neutral base scans used to give a *custom-color* room (artist picked an RGB color instead of a preset
// texture) subtle real-world surface variation — the color tints these instead of painting a perfectly flat
// MeshStandardMaterial, which read as artificial/matte-paint-swatch flat. Picked for being visually neutral
// enough that tinting reads as "painted plaster/sealed concrete", not as their own distinct pattern.
export const DEFAULT_WALL_TEXTURE = findTexture(WALL_TEXTURES, "Plaster001")!; // flat plaster
export const DEFAULT_FLOOR_TEXTURE = findTexture(FLOOR_TEXTURES, "Concrete048")!; // sealed concrete
export const DEFAULT_CEILING_TEXTURE = findTexture(CEILING_TEXTURES, "Plaster003")!; // matte plaster
