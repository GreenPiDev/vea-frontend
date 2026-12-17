import { describe, expect, it } from "vitest";
import { adaptApiExhibition, adaptExhibitionTemplate, groupByWallRun, wallRunsForSceneConfig } from "./backendAdapter";
import { TEST_THEME } from "./__fixtures__/testTheme";
import type { ApiExhibition, ApiExhibitionArtwork } from "../../lib/api/domains/exhibitions";
import type { ApiArtwork } from "../../lib/api/domains/artworks";
import type { ApiExhibitionTemplate } from "../../lib/api/domains/exhibitionTemplates";
import type { FurnitureDef } from "./furniture";
import i18n from "../../lib/i18n";

function makeArtwork(overrides: Partial<ApiArtwork> = {}): ApiArtwork {
  return {
    id: "artwork-1",
    artistProfileId: "profile-1",
    title: "Test Painting",
    artistDisplayName: "Test Artist",
    technique: null,
    yearCreated: 1900,
    heightCm: 180,
    widthCm: 120,
    orientation: "PORTRAIT",
    framed: false,
    story: null,
    conditionStatus: null,
    conditionNotes: null,
    note: null,
    category: "PAINTING",
    priceAmount: 100000,
    maxDiscountPercent: null,
    shippingDays: 3,
    currency: "TRY",
    imageUrl: "https://example.com/painting.jpg",
    model3dUrl: null,
    status: "IN_EXHIBITION",
    createdAt: "2026-01-01T00:00:00.000Z",
    artistProfile: { displayName: "Test Artist", userId: "user-1" },
    ...overrides,
  };
}

function makeLink(overrides: Partial<ApiExhibitionArtwork> = {}): ApiExhibitionArtwork {
  return {
    id: "link-1",
    exhibitionId: "exhibition-1",
    artworkId: "artwork-1",
    positionData: { wallRunId: "north" },
    order: 0,
    artwork: makeArtwork(),
    ...overrides,
  };
}

function makeExhibition(overrides: Partial<ApiExhibition> = {}): ApiExhibition {
  return {
    id: "exhibition-1",
    curatorUserId: "user-1",
    title: "Test Exhibition",
    description: "A description",
    startDate: "2026-01-01T00:00:00.000Z",
    endDate: "2026-02-01T00:00:00.000Z",
    status: "ACTIVE",
    sceneConfig: null,
    maxArtworks: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    artworkLinks: [],
    ...overrides,
  };
}

/** A backend ExhibitionTemplate: plain 14 × 10 m rectangle, 6 m high. */
function makeRoomTemplate(overrides: Partial<ApiExhibitionTemplate> = {}): ApiExhibitionTemplate {
  return {
    id: "template-room",
    organizationId: "org-1",
    name: "Test Room",
    roomShape: { kind: "rectangle", width: 14, depth: 10 },
    wallHeight: 6,
    wallColor: "#efe4cf",
    floorColor: "#8a6a45",
    ceilingColor: "#f7f0e0",
    theme: TEST_THEME,
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

/** An exhibition on that template, with the relation included (as useExhibition returns it). */
function makeTemplateExhibition(overrides: Partial<ApiExhibition> = {}): ApiExhibition {
  const template = makeRoomTemplate();
  return makeExhibition({ sceneConfig: { kind: "template", templateId: template.id }, exhibitionTemplate: template, ...overrides });
}

describe("adaptApiExhibition", () => {
  it("returns null when sceneConfig is missing", () => {
    expect(adaptApiExhibition(makeExhibition({ sceneConfig: null }))).toBeNull();
  });

  it("returns null for a template whose ExhibitionTemplate isn't included (e.g. a removed static demo id)", () => {
    const result = adaptApiExhibition(
      makeExhibition({ sceneConfig: { kind: "template", templateId: "renaissance" } })
    );
    expect(result).toBeNull();
  });

  it("builds a template exhibition from its backend template's room/theme and places artworks on named walls", () => {
    const result = adaptApiExhibition(
      makeTemplateExhibition({
        title: "My Room",
        artworkLinks: [makeLink({ positionData: { wallRunId: "north" } })],
      })
    );

    expect(result).not.toBeNull();
    expect(result!.id).toBe("exhibition-1");
    expect(result!.name).toBe("My Room");
    expect(result!.roomSize).toEqual([14, 10]);
    expect(result!.wallHeight).toBe(6);
    expect(result!.theme).toEqual(TEST_THEME);
    expect(result!.artworks).toHaveLength(1);
    // Default makeArtwork() sets framed: false: it hangs as a bare canvas, no frame is added.
    expect(result!.artworks![0].frame).toBeNull();
    expect(result!.artworks![0].framed).toBe(false);
    expect(result!.artworks![0].artist).toBe("Test Artist");
  });

  it("skips the default frame mesh when the artist marked their artwork as already framed", () => {
    const result = adaptApiExhibition(
      makeTemplateExhibition({
        artworkLinks: [
          makeLink({ positionData: { wallRunId: "north" }, artwork: makeArtwork({ framed: true }) }),
        ],
      })
    );

    expect(result!.artworks![0].frame).toBeNull();
    expect(result!.artworks![0].framed).toBe(true);
  });

  it("uses positionData.heightY as a curator hang-height override when set", () => {
    const result = adaptApiExhibition(
      makeTemplateExhibition({
        artworkLinks: [makeLink({ positionData: { wallRunId: "north", heightY: 2.2 } })],
      })
    );

    expect(result!.artworks![0].position[1]).toBeCloseTo(2.2);
  });

  it("falls back to a Turkish placeholder artist name when artistProfile isn't embedded", () => {
    const result = adaptApiExhibition(
      makeTemplateExhibition({
        artworkLinks: [
          makeLink({ artwork: makeArtwork({ artistDisplayName: "", artistProfile: undefined }) }),
        ],
      })
    );

    expect(result!.artworks![0].artist).toBe(i18n.t("artworkUnknownArtist"));
  });

  it("builds a custom exhibition from cells/spawn and derives a full theme from the 3 picked colors", () => {
    const result = adaptApiExhibition(
      makeExhibition({
        sceneConfig: {
          kind: "custom",
          cells: [
            { x: 0, z: 0 },
            { x: 1, z: 0 },
          ],
          wallHeight: 4,
          wallColor: "#112233",
          floorColor: "#445566",
          ceilingColor: "#778899",
          spawn: { x: 0, z: 0, yaw: 0 },
        },
        artworkLinks: [],
      })
    );

    expect(result).not.toBeNull();
    expect(result!.custom).toBe(true);
    expect(result!.customLayout).toBeDefined();
    expect(result!.theme.wallColor).toBe("#112233");
    expect(result!.theme.backgroundColor).toBe("#112233"); // derived from wallColor
    expect(result!.theme.fogColor).toBe("#445566"); // derived from floorColor
    expect(result!.artworks).toEqual([]);
  });

  it("places multiple artworks sharing the same wall run, ordered by the `order` column", () => {
    const result = adaptApiExhibition(
      makeTemplateExhibition({
        artworkLinks: [
          makeLink({ id: "link-b", order: 1, artwork: makeArtwork({ id: "b", title: "Second" }) }),
          makeLink({ id: "link-a", order: 0, artwork: makeArtwork({ id: "a", title: "First" }) }),
        ],
      })
    );

    expect(result!.artworks).toHaveLength(2);
    expect(result!.artworks!.map((a) => a.title)).toEqual(["First", "Second"]);
    // Two artworks split the north wall into two slots -> different x positions.
    expect(result!.artworks![0].position[0]).not.toBeCloseTo(result!.artworks![1].position[0]);
  });

  it("ignores links with no positionData (not hung on a wall yet)", () => {
    const result = adaptApiExhibition(
      makeTemplateExhibition({
        artworkLinks: [makeLink({ positionData: null })],
      })
    );

    expect(result!.artworks).toEqual([]);
  });

  it("treats a missing artworkLinks (e.g. from a list endpoint) as an empty room", () => {
    const result = adaptApiExhibition(
      makeTemplateExhibition({
        artworkLinks: undefined,
      })
    );

    expect(result!.artworks).toEqual([]);
  });
});

describe("adaptExhibitionTemplate's seating resolution", () => {
  function makeTemplate(overrides: Partial<ApiExhibitionTemplate> = {}): ApiExhibitionTemplate {
    return {
      id: "template-1",
      organizationId: "org-1",
      name: "Test Template",
      roomShape: { kind: "rectangle", width: 10, depth: 10 },
      wallHeight: 4,
      wallColor: "#112233",
      floorColor: "#445566",
      ceilingColor: "#778899",
      theme: TEST_THEME,
      createdAt: "2026-01-01T00:00:00.000Z",
      ...overrides,
    };
  }

  function makeFurnitureDef(overrides: Partial<FurnitureDef> = {}): FurnitureDef {
    return {
      id: "furniture-1",
      label: "Koltuk",
      modelUrl: "https://example.com/armchair.glb",
      footprint: { width: 0.8, depth: 0.8 },
      isSeating: false,
      ...overrides,
    };
  }

  it("includes a seat for an isSeating furniture placement", () => {
    const template = makeTemplate({
      roomShape: {
        kind: "rectangle",
        width: 10,
        depth: 10,
        furniture: [{ furnitureId: "furniture-1", x: 1.5, z: -2.5, rotationY: Math.PI / 2 }],
      },
    });
    const catalog = [makeFurnitureDef({ isSeating: true })];

    const result = adaptExhibitionTemplate(template, catalog);

    expect(result.seats).toEqual([{ id: "0", x: 1.5, z: -2.5, rotationY: Math.PI / 2 }]);
  });

  it("excludes a placement whose furniture is not isSeating", () => {
    const template = makeTemplate({
      roomShape: {
        kind: "rectangle",
        width: 10,
        depth: 10,
        furniture: [{ furnitureId: "furniture-1", x: 1.5, z: -2.5, rotationY: 0 }],
      },
    });
    const catalog = [makeFurnitureDef({ isSeating: false })];

    const result = adaptExhibitionTemplate(template, catalog);

    expect(result.seats).toEqual([]);
  });
});

describe("wallRunsForSceneConfig", () => {
  it("returns null for a missing sceneConfig", () => {
    expect(wallRunsForSceneConfig(null)).toBeNull();
  });

  it("returns null for a template sceneConfig without its resolved ExhibitionTemplate", () => {
    expect(wallRunsForSceneConfig({ kind: "template", templateId: "renaissance" })).toBeNull();
  });

  it("returns the 4 named walls for a rectangle template sceneConfig", () => {
    const template = makeRoomTemplate();
    const runs = wallRunsForSceneConfig({ kind: "template", templateId: template.id }, template);

    expect(runs?.map((r) => r.id).sort()).toEqual(["east", "north", "south", "west"]);
  });

  it("returns one run per boundary edge for a custom sceneConfig", () => {
    const runs = wallRunsForSceneConfig({
      kind: "custom",
      cells: [{ x: 0, z: 0 }],
      wallHeight: 4,
      wallColor: "#112233",
      floorColor: "#445566",
      ceilingColor: "#778899",
      spawn: { x: 0, z: 0, yaw: 0 },
    });

    // A single 1x1 cell has 4 boundary edges (no shared/interior edges to merge away).
    expect(runs).toHaveLength(4);
  });
});

describe("groupByWallRun", () => {
  it("groups links by wallRunId and sorts by the order column", () => {
    const links = [
      makeLink({ id: "b", order: 1, positionData: { wallRunId: "north" } }),
      makeLink({ id: "a", order: 0, positionData: { wallRunId: "north" } }),
      makeLink({ id: "c", order: 0, positionData: { wallRunId: "south" } }),
    ];

    const byWall = groupByWallRun(links);

    expect(byWall.get("north")?.map((l) => l.id)).toEqual(["a", "b"]);
    expect(byWall.get("south")?.map((l) => l.id)).toEqual(["c"]);
  });

  it("ignores links with no positionData", () => {
    const links = [makeLink({ id: "a", positionData: null })];

    expect(groupByWallRun(links).size).toBe(0);
  });
});

describe("windows + outdoor view from the backend", () => {
  const windows = [
    { id: "w1", wallId: "north", alongFraction: 0.5, width: 2, height: 2, sillHeight: 1, styleId: "classic" as const },
  ];
  const template: ApiExhibitionTemplate = {
    id: "template-w",
    organizationId: "org-1",
    name: "Pencereli",
    roomShape: { kind: "rectangle", width: 10, depth: 8, windows, outdoor: { panoramaId: "seaside", rotationY: 1 } },
    wallHeight: 4,
    wallColor: "#112233",
    floorColor: "#445566",
    ceilingColor: "#778899",
    theme: TEST_THEME,
    createdAt: "2026-01-01T00:00:00.000Z",
  };

  it("builds a rectangle template's layout with its windows and passes the view through", () => {
    const ex = adaptExhibitionTemplate(template);
    expect(ex.customLayout?.windows).toHaveLength(1);
    expect(ex.customLayout?.windows?.[0].wallId).toBe("north");
    expect(ex.outdoor).toEqual({ panoramaId: "seaside", rotationY: 1 });
  });

  it("resolves a custom room's windows against its own wall runs", () => {
    const cells = [0, 1, 2, 3].flatMap((x) => [0, 1, 2].map((z) => ({ x, z })));
    const sceneConfig = {
      kind: "custom" as const,
      cells,
      wallHeight: 3,
      wallColor: "#ffffff",
      floorColor: "#888888",
      ceilingColor: "#ffffff",
      spawn: { x: 1, z: 1, yaw: 0 },
    };
    const runs = wallRunsForSceneConfig(sceneConfig)!;
    const result = adaptApiExhibition(
      makeExhibition({
        sceneConfig: { ...sceneConfig, windows: [{ ...windows[0], wallId: runs[0].id }], outdoor: { panoramaId: "city" } },
      })
    );
    expect(result?.customLayout?.windows).toHaveLength(1);
    expect(result?.outdoor?.panoramaId).toBe("city");
  });

  it("leaves rooms without windows closed", () => {
    const ex = adaptExhibitionTemplate({ ...template, roomShape: { kind: "rectangle", width: 10, depth: 8 } });
    expect(ex.customLayout?.windows ?? []).toHaveLength(0);
    expect(ex.outdoor).toBeUndefined();
  });
});

describe("artwork placement around windows", () => {
  it("hangs a template room's artworks off its windows", () => {
    const template: ApiExhibitionTemplate = {
      id: "template-aw",
      organizationId: "org-1",
      name: "Pencereli",
      roomShape: {
        kind: "rectangle",
        width: 10,
        depth: 8,
        windows: [{ id: "w1", wallId: "north", alongFraction: 0.5, width: 3, height: 2, sillHeight: 1, styleId: "modern" }],
      },
      wallHeight: 4,
      wallColor: "#112233",
      floorColor: "#445566",
      ceilingColor: "#778899",
      theme: TEST_THEME,
      createdAt: "2026-01-01T00:00:00.000Z",
    };
    const result = adaptApiExhibition(
      makeExhibition({
        sceneConfig: { kind: "template", templateId: "template-aw" },
        exhibitionTemplate: template,
        // One work on the north wall: alone it would be centred — right on the window.
        artworkLinks: [makeLink({ artwork: makeArtwork({ heightCm: 60, widthCm: 60 }) })],
      })
    );
    const [art] = result!.artworks!;
    expect(Math.abs(art.position[0])).toBeGreaterThan(1.5 + 0.3);
  });
});

describe("ceiling lamps hidden by the template checkbox", () => {
  const template = (roomShape: ApiExhibitionTemplate["roomShape"]): ApiExhibitionTemplate => ({
    id: "template-lamps",
    organizationId: "org-1",
    name: "Lamps",
    roomShape,
    wallHeight: 4,
    wallColor: "#112233",
    floorColor: "#445566",
    ceilingColor: "#778899",
    theme: TEST_THEME,
    createdAt: "2026-01-01T00:00:00.000Z",
  });
  const lamps = [
    { x: 1, z: 1 },
    { x: -2, z: 0, type: "panel" as const, width: 3, depth: 4 },
  ];

  it("keeps the same fixtures (so the same light) and only marks them hidden — rectangle room", () => {
    const on = adaptExhibitionTemplate(template({ kind: "rectangle", width: 10, depth: 10, ceilingLights: lamps }));
    const off = adaptExhibitionTemplate(
      template({ kind: "rectangle", width: 10, depth: 10, ceilingLights: lamps, ceilingLightsEnabled: false })
    );
    expect(on.customLayout!.ceilingFixturesHidden).toBeFalsy();
    expect(off.customLayout!.ceilingFixturesHidden).toBe(true);
    expect(off.customLayout!.ceilingSpots).toEqual(on.customLayout!.ceilingSpots);
    expect(off.customLayout!.ceilingPanels).toEqual(on.customLayout!.ceilingPanels);
  });

  it("keeps the automatic grid lighting the room when no lamps were placed", () => {
    const off = adaptExhibitionTemplate(template({ kind: "rectangle", width: 10, depth: 10, ceilingLightsEnabled: false }));
    expect(off.customLayout!.ceilingFixturesHidden).toBe(true);
    expect(off.customLayout!.ceilingSpots.length).toBeGreaterThan(0);
  });
});
