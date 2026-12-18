// Converts a backend ApiExhibition (vea-api's GET /exhibitions/:id shape,
// see lib/api/domains/exhibitions.ts) into the renderable Exhibition/Artwork
// shapes this codebase's Scene/Gallery already consume (see exhibitions.ts,
// artworks.ts). View-only for now (Faz 3b) — no builder UI writes through
// this yet, that's Faz 3c/3d.
//
// Every renderable exhibition comes through here: the static demo rooms
// (EXHIBITIONS/ARTWORKS, vitrin-N) were removed before launch (2026-11-25), so
// a "template" sceneConfig always resolves against a backend
// ExhibitionTemplate.
import type {
  ApiExhibition,
  ApiExhibitionArtwork,
  ApiSceneConfig,
  CustomSceneConfig,
} from "../../lib/api/domains/exhibitions";
import type { ApiExhibitionTemplate, FurniturePlacement, WindowPlacementData } from "../../lib/api/domains/exhibitionTemplates";
import { openingSpansOnWall, type WindowOpening } from "./windowOpenings";
import type { Artwork } from "./artworks";
import type { Exhibition, ExhibitionTheme } from "./exhibitions";
import type { FurnitureDef } from "./furniture";
import type { SeatSpot } from "./seating";
import {
  WALL_THICKNESS,
  buildCustomRoomLayout,
  buildRoomLayout,
  placeArtworksAlongWall,
  type GridCell,
  type PlacedFurnitureInput,
  type SpawnOverride,
  type WallRunGeometry,
  type WallSpan,
  type RoomLayout,
} from "./galleryLayout";
import type { MezzanineData } from "../../lib/api/domains/exhibitionTemplates";
import { buildableMezzanine, mezzanineGroundRules, mezzanineSpecFor, mezzanineWallRuns, MEZZ_RUN_SUFFIX } from "./mezzanineTemplate";
import { resolveStair } from "./mezzanine";
import type { FloorRect } from "./balcony";
import { builtinFurnitureDef } from "./builtinFurniture";
import { partitionRuns, type Partition, type PartitionSpec } from "./partitions";
import type { GlassFrontSpec, GlassFrontWall } from "./glassFront";
import type { SkylightSpec } from "./skylight";
import i18n from "../../lib/i18n";
import { artworkDisplaySize } from "./artworkDisplayScale";

/**
 * Resolves a template's stored furniture placements against a fetched
 * furniture catalog (see lib/api/domains/furnitureAssets.ts's
 * useMyFurnitureAssets/useFurnitureAssetsByOrganization + furniture.ts's
 * toFurnitureDef — callers fetch this, it's no longer a static import),
 * producing both the collider inputs galleryLayout.ts needs and the
 * render-ready list Exhibition.furniture/GalleryFurniture.tsx consume. An
 * unknown furnitureId (deleted asset, or a catalog that hasn't loaded yet)
 * is silently dropped — same "don't let stale stored data break the scene"
 * approach as a wallRunId that no longer resolves to a real wall.
 */
function resolveFurniture(
  placements: FurniturePlacement[] | undefined,
  catalog: FurnitureDef[],
  /** The room's mezzanine — level-1 pieces whose centre is on its slab stand on it (else on the floor). */
  mezzanine?: { top: number; rect: FloorRect }
): {
  colliderInputs: PlacedFurnitureInput[];
  renderList: Exhibition["furniture"];
  seats: SeatSpot[];
} {
  const colliderInputs: PlacedFurnitureInput[] = [];
  const renderList: Exhibition["furniture"] = [];
  const seats: SeatSpot[] = [];
  for (const placement of placements ?? []) {
    const def = builtinFurnitureDef(placement.furnitureId) ?? catalog.find((f) => f.id === placement.furnitureId);
    if (!def) continue;
    const r = mezzanine?.rect;
    const onSlab = placement.level === 1 && !!r && placement.x > r.minX && placement.x < r.maxX && placement.z > r.minZ && placement.z < r.maxZ;
    const y = onSlab ? mezzanine!.top : 0;
    colliderInputs.push({
      x: placement.x,
      z: placement.z,
      rotationY: placement.rotationY,
      halfWidth: def.footprint.width / 2,
      halfDepth: def.footprint.depth / 2,
      round: def.round,
      ...(onSlab ? { level: 1 } : {}),
    });
    renderList.push({
      modelUrl: def.modelUrl,
      position: [placement.x, y, placement.z],
      rotationY: placement.rotationY,
      scale: def.scale,
      round: def.round,
    });
    if (def.isSeating) {
      const piece = String(colliderInputs.length - 1);
      const cos = Math.cos(placement.rotationY);
      const sin = Math.sin(placement.rotationY);
      (def.seats ?? [{ x: 0, z: 0, rotationY: 0 }]).forEach((s, i) =>
        seats.push({
          id: def.seats ? `${piece}-${i}` : piece,
          x: placement.x + s.x * cos + s.z * sin,
          z: placement.z - s.x * sin + s.z * cos,
          rotationY: placement.rotationY + s.rotationY,
          ...(onSlab ? { y } : {}),
        })
      );
    }
  }
  return { colliderInputs, renderList, seats };
}

/** The 4 fixed walls of a rectangular template room, in the same {start,end,orientation,fixed,outward} shape buildCustomRoomLayout's CustomWallRun uses — lets template and custom rooms share one placement function. Geometry/ids match buildRoomLayout exactly (see galleryLayout.ts). */
export function templateWallRuns(roomSize: [number, number]): (WallRunGeometry & { id: string })[] {
  const [W, D] = roomSize;
  return [
    { id: "north", orientation: "horizontal", start: -W / 2, end: W / 2, fixed: -D / 2, outward: -1 },
    { id: "south", orientation: "horizontal", start: -W / 2, end: W / 2, fixed: D / 2, outward: 1 },
    { id: "east", orientation: "vertical", start: -D / 2, end: D / 2, fixed: W / 2, outward: 1 },
    { id: "west", orientation: "vertical", start: -D / 2, end: D / 2, fixed: -W / 2, outward: -1 },
  ];
}

/** Groups artworkLinks by their positionData.wallRunId, sorted by the sibling `order` column (nulls last, then by id for a stable tie-break). Links with no positionData/wallRunId aren't placed (not hung yet). */
export function groupByWallRun(links: ApiExhibitionArtwork[]): Map<string, ApiExhibitionArtwork[]> {
  const byWall = new Map<string, ApiExhibitionArtwork[]>();
  for (const link of links) {
    const wallRunId = link.positionData?.wallRunId;
    if (!wallRunId) continue;
    const list = byWall.get(wallRunId);
    if (list) list.push(link);
    else byWall.set(wallRunId, [link]);
  }
  for (const list of byWall.values()) {
    list.sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER) || a.id.localeCompare(b.id));
  }
  return byWall;
}

function toRenderableArtwork(
  link: ApiExhibitionArtwork,
  exhibitionId: string,
  placement: ReturnType<typeof placeArtworksAlongWall>[number],
  floorY = 0,
  hung: Pick<Artwork, "partition" | "stretcher"> = {}
): Artwork {
  const { artwork } = link;
  return {
    ...(floorY ? { floorY } : {}),
    ...hung,
    id: link.id,
    title: artwork.title,
    artist: artwork.artistDisplayName || artwork.artistProfile?.displayName || i18n.t("artworkUnknownArtist"),
    year: artwork.yearCreated ? String(artwork.yearCreated) : "",
    exhibitionId,
    image: artwork.imageUrl,
    aspect: artworkDisplaySize(artwork).aspect,
    height: placement.height,
    // No frame mesh either way: framed: true means the uploaded image already shows its own frame, and an
    // unframed work hangs as a bare stretched canvas (user decision 2026-11-20 — no frame the artist didn't add).
    frame: null,
    position: floorY ? [placement.position[0], placement.position[1] + floorY, placement.position[2]] : placement.position,
    rotationY: placement.rotationY,
    artworkId: link.artworkId,
    technique: artwork.technique,
    framed: artwork.framed,
    category: artwork.category,
    heightCm: artwork.heightCm,
    widthCm: artwork.widthCm,
    story: artwork.story,
    note: artwork.note,
    priceAmount: artwork.priceAmount,
    currency: artwork.currency,
    maxDiscountPercent: artwork.maxDiscountPercent,
    shippingDays: artwork.shippingDays,
    status: artwork.status,
    sellerId: artwork.artistProfile?.userId,
    hasApprovedOffer: artwork.hasApprovedOffer,
  };
}

/** How works hang on one wall run: its own ceiling (m above its floor), its floor height, extra no-go spans. */
interface RunRule {
  ceiling?: number;
  floorY?: number;
  blocked?: WallSpan[];
  /** The run is a face of a free-standing wall. */
  partition?: Artwork["partition"];
}

/**
 * Per-run rules of a template with a mezzanine (mezzanineTemplate.ts): the `@mezz` runs hang on the slab
 * (floor = its top, ceiling = what's left above it); the room-floor walls keep works off the slab's underside,
 * the stair and the side walls' covered stretch.
 */
function mezzanineRunRules(data: MezzanineData, size: [number, number], wallHeight: number): Map<string, RunRule> {
  const rules = new Map<string, RunRule>();
  for (const [id, rule] of mezzanineGroundRules(data, size)) rules.set(id, rule);
  for (const run of mezzanineWallRuns(data, size)) rules.set(run.id, { floorY: data.top, ceiling: wallHeight - data.top });
  return rules;
}

function placeAll(
  runs: (WallRunGeometry & { id: string })[],
  wallHeight: number,
  byWall: Map<string, ApiExhibitionArtwork[]>,
  exhibitionId: string,
  /** The room's resolved windows — artworks are kept off them (placeArtworksAlongWall's blocked spans). */
  openings: WindowOpening[] = [],
  rules: Map<string, RunRule> = new Map(),
  /** The room's way of stretching unframed works (RoomLook.canvas). */
  stretcher?: Artwork["stretcher"]
): Artwork[] {
  const artworks: Artwork[] = [];
  for (const run of runs) {
    const links = byWall.get(run.id);
    if (!links || links.length === 0) continue;
    const rule = rules.get(run.id) ?? {};
    const floorY = rule.floorY ?? 0;
    // A mezzanine run shares its wall's windows, but only those reaching above the slab.
    const wallId = run.id.endsWith(MEZZ_RUN_SUFFIX) ? run.id.slice(0, -MEZZ_RUN_SUFFIX.length) : run.id;
    const wallOpenings = floorY ? openings.filter((o) => o.sill + o.height > floorY) : openings;
    const hung = { ...(rule.partition ? { partition: rule.partition } : {}), ...(stretcher ? { stretcher } : {}) };
    const placements = placeArtworksAlongWall(
      run,
      rule.ceiling ?? wallHeight,
      links.map((link) => ({
        ...artworkDisplaySize(link.artwork),
        heightYOverride: link.positionData?.heightY,
        alongFraction: link.positionData?.alongFraction,
      })),
      [...openingSpansOnWall(wallId, wallOpenings), ...(rule.blocked ?? [])]
    );
    links.forEach((link, i) => artworks.push(toRenderableArtwork(link, exhibitionId, placements[i], floorY, hung)));
  }
  return artworks;
}

/** The user only picks 3 flat colors + optional textures (panel/ExhibitionForm.tsx); everything else (roughness, fog/background/ambient/spot colors, hemisphere) is a fixed/derived value tuned for a neutral, gallery-appropriate look — same formula the retired local-demo ExhibitionBuilder.tsx used to compute inline. Keep this in sync with ExhibitionForm.tsx if the picked-color set ever changes. */
export function buildTemplateTheme(
  config: Pick<CustomSceneConfig, "wallColor" | "floorColor" | "ceilingColor" | "textureIds">
): ExhibitionTheme {
  return {
    wallColor: config.wallColor,
    wallRoughness: 0.85,
    floorColor: config.floorColor,
    floorRoughness: 0.35,
    floorMetalness: 0.05,
    ceilingColor: config.ceilingColor,
    fogColor: config.floorColor,
    backgroundColor: config.wallColor,
    ambientColor: "#fff4e0",
    ambientIntensity: 0.42,
    hemisphereSkyColor: "#ffffff",
    hemisphereGroundColor: config.floorColor,
    spotColor: "#fff4e0",
    spotIntensity: 22,
    floorTextureId: config.textureIds?.floor,
    wallTextureId: config.textureIds?.wall,
    ceilingTextureId: config.textureIds?.ceiling,
  };
}

/**
 * A cheap accent color for an ExhibitionSelect card, computed straight from
 * sceneConfig alone (no artworkLinks needed) — used to render the public
 * gallery's list of backend exhibitions without fetching each one's full
 * detail (that only happens lazily on selection, see adaptApiExhibition).
 */
export function previewAccentColor(config: ApiSceneConfig | null): string {
  if (!config || config.kind === "template") return "#b9924a";
  return config.wallColor;
}

/**
 * The wall runs a given sceneConfig produces, regardless of kind — used by
 * the panel's artwork-placement screen (Faz 3d) to know which wallRunIds
 * exist and how long each one is, without needing to render anything.
 * Returns null under the same "can't resolve" conditions as
 * adaptApiExhibition (missing sceneConfig, unknown templateId).
 */
/** A backend ExhibitionTemplate's wall runs, regardless of its roomShape.kind (rectangle or custom-drawn — same grid contract useRoomGridEditor/galleryLayout.ts's buildCustomRoomLayout uses for a custom Exhibition room). */
function backendTemplateWallRuns(template: ApiExhibitionTemplate): (WallRunGeometry & { id: string })[] {
  if (template.roomShape.kind !== "rectangle") {
    return buildCustomRoomLayout(template.roomShape.cells, template.wallHeight, template.roomShape.spawn).wallRuns;
  }
  const size: [number, number] = [template.roomShape.width, template.roomShape.depth];
  const mezz = templateMezzanine(template);
  // The mezzanine's own walls come after the room's four, then the free-standing ones — numbered on from them
  // (ExhibitionBlueprint uses the same order).
  return [
    ...templateWallRuns(size).filter((run) => run.id !== templateGlassFront(template)?.wallId),
    ...(mezz ? mezzanineWallRuns(mezz, size) : []),
    ...templatePartitions(template).flatMap((p) => partitionRuns(p, WALL_THICKNESS)),
  ];
}

/** A rectangle template's mezzanine, when it has one that fits its room (stale data is ignored, never fatal). */
export function templateMezzanine(template: ApiExhibitionTemplate): MezzanineData | undefined {
  const { roomShape } = template;
  if (roomShape.kind !== "rectangle" || !roomShape.mezzanine) return undefined;
  return buildableMezzanine(roomShape.mezzanine, [roomShape.width, roomShape.depth], template.wallHeight) ? roomShape.mezzanine : undefined;
}

/** A rectangle template's glass front, unless a mezzanine rules it out. */
export function templateGlassFront(template: ApiExhibitionTemplate): GlassFrontSpec | undefined {
  return template.roomShape.kind === "rectangle" && !templateMezzanine(template) ? template.roomShape.glassFront : undefined;
}

/** A rectangle template's free-standing walls as they stand in its room (clamped; misfits dropped). */
export function templatePartitions(template: Pick<ApiExhibitionTemplate, "roomShape" | "wallHeight">): Partition[] {
  const { roomShape, wallHeight } = template;
  if (roomShape.kind !== "rectangle" || !roomShape.partitions?.length) return [];
  if (roomShape.mezzanine && buildableMezzanine(roomShape.mezzanine, [roomShape.width, roomShape.depth], wallHeight)) return [];
  return fittedPartitions([roomShape.width, roomShape.depth], wallHeight, roomShape.partitions, roomShape.spawn);
}

/** `specs` as they stand in a rectangle room: the panel's editor settles its walls with this too. */
export function fittedPartitions(size: [number, number], wallHeight: number, specs: PartitionSpec[], spawn?: SpawnOverride): Partition[] {
  return buildRoomLayout(size, wallHeight, undefined, undefined, undefined, undefined, spawn, undefined, specs).partitions ?? [];
}

/** Hanging rules of a backend template's mezzanine and free-standing wall runs (empty without either). */
function templateRunRules(template: ApiExhibitionTemplate): Map<string, RunRule> {
  const mezz = templateMezzanine(template);
  if (!mezz || template.roomShape.kind !== "rectangle") {
    return new Map(
      templatePartitions(template).flatMap((p) =>
        partitionRuns(p, WALL_THICKNESS).map((run): [string, RunRule] => [
          run.id,
          { ceiling: p.height, partition: { top: p.height, from: run.start, to: run.end } },
        ])
      )
    );
  }
  return mezzanineRunRules(mezz, [template.roomShape.width, template.roomShape.depth], template.wallHeight);
}

export function wallRunsForSceneConfig(
  config: ApiSceneConfig | null,
  resolvedTemplate?: ApiExhibitionTemplate | null
): (WallRunGeometry & { id: string })[] | null {
  if (!config) return null;
  if (config.kind === "template") {
    if (resolvedTemplate) return backendTemplateWallRuns(resolvedTemplate);
    return null;
  }
  return buildCustomRoomLayout(config.cells, config.wallHeight, config.spawn).wallRuns;
}

/** A curator-placed furniture piece, resolved against the catalog (footprint in meters) — just enough to draw its top-down icon, same shape FurnitureEditor.tsx's live pieces use for rendering. */
export interface BlueprintFurniturePiece {
  x: number;
  z: number;
  rotationY: number;
  footprint: { width: number; depth: number };
  thumbnailUrl?: string | null;
}

export interface BlueprintLayout {
  /** Occupied unit cells for a "custom" room's exact footprint (draw each as a 1x1 square) — null for "template", whose floor is just the bounding rectangle in `bounds`. */
  cells: GridCell[] | null;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  wallRuns: (WallRunGeometry & { id: string })[];
  /** Spawn position (x/z, meters) + facing already converted to SVG rotate() degrees (clockwise), for a top-down floor-plan marker. */
  spawn: { x: number; z: number; rotationDeg: number };
  /** Curator-placed furniture (template-only, same "furniture?" field as roomShape — see TemplateRoomShape), already resolved against a furniture catalog. Empty when the room has none or the catalog hasn't loaded yet. */
  furniture: BlueprintFurniturePiece[];
  /** The room's resolved windows (only their along-wall spans matter on a plan). */
  windows: WindowOpening[];
  /**
   * A rectangle template's mezzanine: slab and stair footprints, which way the stair climbs (for its step
   * lines), and the mezzanine-level wall runs (`<wall>@mezz`, numbered after `wallRuns`).
   */
  mezzanine?: BlueprintMezzanine;
  /** Free-standing walls and their faces' runs (numbered after every other wall), and the skylight's opening. */
  partitions?: { walls: Partition[]; runs: (WallRunGeometry & { id: string })[] };
  skylight?: FloorRect;
  /** The wall that is a glass front (it has no run). */
  glassFront?: GlassFrontWall;
}

export interface BlueprintMezzanine {
  /** What's stored, and the room it's in (for the room-floor hanging rules, mezzanineGroundRules). */
  data: MezzanineData;
  roomSize: [number, number];
  slab: FloorRect;
  stair: FloorRect;
  stairAxis: "x" | "z";
  risers: number;
  runs: (WallRunGeometry & { id: string })[];
}

/** The plan view of a mezzanine (the editor validates it; this just draws what's stored). */
export function blueprintMezzanine(data: MezzanineData, roomSize: [number, number]): BlueprintMezzanine {
  const spec = mezzanineSpecFor(data, roomSize);
  const stair = resolveStair(spec.stair, spec.top, []);
  return { data, roomSize, slab: spec.rect, stair: stair.rect, stairAxis: stair.axis, risers: stair.risers, runs: mezzanineWallRuns(data, roomSize) };
}

/** A plan never clamps a window's height, only its along-wall size — any tall-enough wall height will do. */
const BLUEPRINT_WALL_HEIGHT = 20;

/** Resolved window openings of a backend template (artworks are placed around them). */
export function templateOpenings(template: ApiExhibitionTemplate): WindowOpening[] {
  const { roomShape } = template;
  if (!roomShape.windows?.length) return [];
  return roomShape.kind === "rectangle"
    ? buildRoomLayout([roomShape.width, roomShape.depth], template.wallHeight, undefined, undefined, roomShape.windows).windows ?? []
    : buildCustomRoomLayout(roomShape.cells, template.wallHeight, roomShape.spawn, undefined, undefined, roomShape.windows).layout.windows ?? [];
}

/** Resolves a template's stored furniture placements against a fetched catalog into just enough to draw a top-down icon — the floor-plan-sketch counterpart to resolveFurniture's collider/render-ready output above. An unknown furnitureId is silently dropped, same as resolveFurniture. */
function resolveBlueprintFurniture(
  placements: FurniturePlacement[] | undefined,
  catalog: FurnitureDef[]
): BlueprintFurniturePiece[] {
  const pieces: BlueprintFurniturePiece[] = [];
  for (const placement of placements ?? []) {
    const def = builtinFurnitureDef(placement.furnitureId) ?? catalog.find((f) => f.id === placement.furnitureId);
    if (!def) continue;
    pieces.push({
      x: placement.x,
      z: placement.z,
      rotationY: placement.rotationY,
      footprint: def.footprint,
      thumbnailUrl: def.thumbnailUrl,
    });
  }
  return pieces;
}

/**
 * Same idea as wallRunsForSceneConfig, but for panel/ExhibitionBlueprint.tsx's
 * top-down floor-plan sketch — also needs the floor shape and spawn point,
 * not just wall runs. wallHeight passed to buildRoomLayout/buildCustomRoomLayout
 * below is arbitrary (1) since none of the x/z values this reads depend on it,
 * only the unused ceiling/collider math does.
 */
/** Windows on the wall a glass front replaces are ignored. */
function glassFrontWindows<T extends { wallId: string }>(windows: T[] | undefined, front: GlassFrontSpec | undefined): T[] | undefined {
  return front ? windows?.filter((w) => w.wallId !== front.wallId) : windows;
}

// Exported (beyond blueprintForSceneConfig's own use) so CeilingLightEditor.tsx's
// callers (ExhibitionTemplateForm.tsx/ExhibitionForm.tsx) can render a live
// floor-plan preview of the *in-progress*, not-yet-saved room shape the curator
// is currently editing — there's no ApiSceneConfig/ApiExhibitionTemplate to feed
// blueprintForSceneConfig until that first save round-trips.
export function rectangleBlueprint(
  roomSize: [number, number],
  furniture: BlueprintFurniturePiece[] = [],
  windowPlacements?: WindowPlacementData[],
  mezzanine?: MezzanineData,
  spawn?: SpawnOverride,
  /** Drawn only without a mezzanine, as in 3D. */
  extras: { wallHeight?: number; partitions?: PartitionSpec[]; skylight?: SkylightSpec; glassFront?: GlassFrontSpec } = {}
): BlueprintLayout {
  const [W, D] = roomSize;
  const { playerStart, playerStartYaw, windows, skylight } = buildRoomLayout(
    roomSize,
    BLUEPRINT_WALL_HEIGHT,
    undefined,
    undefined,
    glassFrontWindows(windowPlacements, mezzanine ? undefined : extras.glassFront),
    undefined,
    spawn,
    mezzanine ? undefined : extras.skylight
  );
  const glassFront = mezzanine ? undefined : extras.glassFront?.wallId;
  const partitions = mezzanine || !extras.partitions?.length ? [] : fittedPartitions(roomSize, extras.wallHeight ?? BLUEPRINT_WALL_HEIGHT, extras.partitions, spawn);
  return {
    cells: null,
    bounds: { minX: -W / 2, maxX: W / 2, minZ: -D / 2, maxZ: D / 2 },
    wallRuns: templateWallRuns(roomSize).filter((run) => run.id !== glassFront),
    // rotate() is clockwise in SVG; yaw's convention (0 = -Z/"up" in this
    // top-down mapping, increasing toward +X/"east") is the opposite
    // sense, hence the negation — see SpawnOverride's yaw doc comment.
    spawn: { x: playerStart[0], z: playerStart[2], rotationDeg: -(playerStartYaw * 180) / Math.PI },
    furniture,
    windows: windows ?? [],
    ...(mezzanine ? { mezzanine: blueprintMezzanine(mezzanine, roomSize) } : {}),
    ...(partitions.length ? { partitions: { walls: partitions, runs: partitions.flatMap((p) => partitionRuns(p, WALL_THICKNESS)) } } : {}),
    ...(skylight ? { skylight: skylight.opening } : {}),
    ...(glassFront ? { glassFront } : {}),
  };
}

export function customBlueprint(
  cells: GridCell[],
  wallHeight: number,
  spawn: { x: number; z: number; yaw: number },
  furniture: BlueprintFurniturePiece[] = [],
  windowPlacements?: WindowPlacementData[]
): BlueprintLayout {
  const { layout, wallRuns } = buildCustomRoomLayout(cells, Math.max(wallHeight, BLUEPRINT_WALL_HEIGHT), spawn, undefined, undefined, windowPlacements);
  const [cx, cz] = layout.room.center;
  const [W, D] = layout.room.size;
  return {
    cells,
    bounds: { minX: cx - W / 2, maxX: cx + W / 2, minZ: cz - D / 2, maxZ: cz + D / 2 },
    wallRuns,
    spawn: {
      x: layout.playerStart[0],
      z: layout.playerStart[2],
      rotationDeg: -(layout.playerStartYaw * 180) / Math.PI,
    },
    furniture,
    windows: layout.windows ?? [],
  };
}

export function blueprintForSceneConfig(
  config: ApiSceneConfig | null,
  resolvedTemplate?: ApiExhibitionTemplate | null,
  furnitureCatalog: FurnitureDef[] = []
): BlueprintLayout | null {
  if (!config) return null;
  if (config.kind === "template") {
    if (!resolvedTemplate) return null;
    const furniture = resolveBlueprintFurniture(resolvedTemplate.roomShape.furniture, furnitureCatalog);
    const { roomShape } = resolvedTemplate;
    return roomShape.kind === "rectangle"
      ? rectangleBlueprint([roomShape.width, roomShape.depth], furniture, roomShape.windows, templateMezzanine(resolvedTemplate), roomShape.spawn, {
          wallHeight: resolvedTemplate.wallHeight,
          partitions: roomShape.partitions,
          skylight: roomShape.skylight,
          glassFront: roomShape.glassFront,
        })
      : customBlueprint(roomShape.cells, resolvedTemplate.wallHeight, roomShape.spawn, furniture, roomShape.windows);
  }
  return customBlueprint(config.cells, config.wallHeight, config.spawn, [], config.windows);
}

/**
 * Converts a backend ApiExhibition (must include artworkLinks — i.e. come
 * from useExhibition(id), not usePublicExhibitions/useMyExhibitions) into a
 * renderable Exhibition, or null if it can't be rendered yet (no
 * sceneConfig, or a "template" whose ExhibitionTemplate relation wasn't included).
 */
export function adaptApiExhibition(exhibition: ApiExhibition, furnitureCatalog: FurnitureDef[] = []): Exhibition | null {
  const config = exhibition.sceneConfig;
  if (!config) return null;

  const byWall = groupByWallRun(exhibition.artworkLinks ?? []);

  if (config.kind === "template") {
    // Resolved against the org's own backend ExhibitionTemplate (only present when GET included the
    // relation, i.e. came from useExhibition/useOwnExhibition, not a list endpoint).
    const backendTemplate = exhibition.exhibitionTemplate;
    if (!backendTemplate) return null;

    const runs = backendTemplateWallRuns(backendTemplate);
    return exhibitionFromBackendTemplate(
      backendTemplate,
      { id: exhibition.id, name: exhibition.title },
      placeAll(
        runs,
        backendTemplate.wallHeight,
        byWall,
        exhibition.id,
        templateOpenings(backendTemplate),
        templateRunRules(backendTemplate),
        backendTemplate.roomShape.kind === "rectangle" ? backendTemplate.roomShape.look?.canvas : undefined
      ),
      furnitureCatalog
    );
  }

  const { layout, wallRuns } = buildCustomRoomLayout(
    config.cells,
    config.wallHeight,
    config.spawn,
    config.ceilingLights,
    undefined,
    config.windows
  );
  return {
    id: exhibition.id,
    name: exhibition.title,
    subtitle: exhibition.description ?? "",
    wallHeight: config.wallHeight,
    custom: true,
    customLayout: layout,
    outdoor: config.outdoor,
    artworks: placeAll(wallRuns, config.wallHeight, byWall, exhibition.id, layout.windows),
    theme: buildTemplateTheme(config),
  };
}

/**
 * The room with its ceiling fixtures hidden — placed, automatic and under-mezzanine ones alike. They stay in the
 * layout so the room is lit exactly as with visible lamps; only the fixtures themselves aren't drawn.
 */
export function withHiddenCeilingFixtures(layout: RoomLayout): RoomLayout {
  return { ...layout, ceilingFixturesHidden: true };
}

/** Shared by adaptApiExhibition's backend-template branch and adaptExhibitionTemplate below — builds the renderable Exhibition shell from an ApiExhibitionTemplate, with whichever id/name/artworks the caller has (a real exhibition's own, or the template's own for an empty preview). */
function exhibitionFromBackendTemplate(
  backendTemplate: ApiExhibitionTemplate,
  identity: { id: string; name: string },
  artworks: Artwork[],
  furnitureCatalog: FurnitureDef[] = []
): Exhibition {
  const mezz = templateMezzanine(backendTemplate);
  const mezzSpec =
    mezz && backendTemplate.roomShape.kind === "rectangle"
      ? mezzanineSpecFor(mezz, [backendTemplate.roomShape.width, backendTemplate.roomShape.depth])
      : undefined;
  const { colliderInputs, renderList, seats } = resolveFurniture(backendTemplate.roomShape.furniture, furnitureCatalog, mezzSpec);
  const base = {
    id: identity.id,
    name: identity.name,
    subtitle: backendTemplate.subtitle ?? "",
    wallHeight: backendTemplate.wallHeight,
    theme: backendTemplate.theme,
    artworks,
    furniture: renderList,
    seats,
    outdoor: backendTemplate.roomShape.outdoor,
  };
  const windows = backendTemplate.roomShape.windows;
  const lightsOn = backendTemplate.roomShape.ceilingLightsEnabled !== false;
  if (backendTemplate.roomShape.kind === "rectangle") {
    const { width, depth, ceilingLights, spawn, skylight, partitions, glassFront, artworkLighting, look } = backendTemplate.roomShape;
    const { wallTextureTint, wallPanels, baseboardColor } = look ?? {};
    const room = {
      ...base,
      theme: {
        ...base.theme,
        ...(wallTextureTint ? { wallTextureTint } : {}),
        ...(wallPanels ? { wallPanels } : {}),
        ...(baseboardColor ? { baseboardColor } : {}),
      },
      ...(artworkLighting ? { artworkLighting } : {}),
    };
    // Rectangle templates normally render via roomSize alone (Scene.tsx computes
    // the layout at render time via buildRoomLayout) — but that call site has no
    // way to pass curator-placed ceiling lights/furniture through, so when either
    // exists, eagerly build the full layout here instead and piggyback on the same
    // `customLayout` field a custom-shaped room already uses (Scene.tsx's
    // `customLayout ?? buildRoomLayout(...)` fallback picks it up with no further
    // changes needed).
    if (!lightsOn || ceilingLights?.length || colliderInputs.length || windows?.length || mezz || spawn || skylight || partitions?.length || glassFront) {
      const layout = buildRoomLayout(
        [width, depth],
        backendTemplate.wallHeight,
        ceilingLights,
        colliderInputs,
        windows,
        mezzSpec,
        spawn,
        skylight,
        partitions,
        glassFront
      );
      return { ...room, customLayout: lightsOn ? layout : withHiddenCeilingFixtures(layout) };
    }
    return { ...room, roomSize: [width, depth] };
  }
  const { layout } = buildCustomRoomLayout(
    backendTemplate.roomShape.cells,
    backendTemplate.wallHeight,
    backendTemplate.roomShape.spawn,
    backendTemplate.roomShape.ceilingLights,
    colliderInputs,
    windows
  );
  return { ...base, custom: true, customLayout: lightsOn ? layout : withHiddenCeilingFixtures(layout) };
}

/**
 * Renders a backend ExhibitionTemplate on its own, with no exhibition/
 * artworks — used by the curator panel's "Önizle" action on the templates
 * table (ExhibitionTemplatePreviewPage.tsx) so an admin can walk through
 * what a template's empty room looks like before picking it for a real
 * exhibition, the same 3D Scene component exhibition previews use.
 */
export function adaptExhibitionTemplate(template: ApiExhibitionTemplate, furnitureCatalog: FurnitureDef[] = []): Exhibition {
  return exhibitionFromBackendTemplate(template, { id: template.id, name: template.name }, [], furnitureCatalog);
}
