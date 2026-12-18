import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { CEILING_TEXTURES, FLOOR_TEXTURES, WALL_TEXTURES } from '../3d/surfaceTextures';
import { rectangleBlueprint, customBlueprint } from '../3d/backendAdapter';
import {
  useExhibitionTemplateMutations,
  type ApiExhibitionTemplate,
} from '../../lib/api/domains/exhibitionTemplates';
import { useMyFurnitureAssets } from '../../lib/api/domains/furnitureAssets';
import { ApiError } from '../../lib/api/client';
import TexturePicker from './TexturePicker';
import RoomGrid from './RoomGrid';
import CeilingLightEditor from './CeilingLightEditor';
import FurnitureEditor from './FurnitureEditor';
import { useRoomGridEditor } from './useRoomGridEditor';
import { useCeilingLightEditor } from './useCeilingLightEditor';
import { useFurnitureEditor } from './useFurnitureEditor';
import WindowEditor from './WindowEditor';
import { useWindowEditor } from './useWindowEditor';
import MezzanineEditor from './MezzanineEditor';
import { useMezzanineEditor } from './useMezzanineEditor';
import { roomSizeLabel } from './roomShapeLabel';
import type { RoomLook } from '../../lib/api/domains/exhibitionTemplates';
import { builtinFurnitureDef } from '../3d/builtinFurniture';
import type { RoomPreset } from '../3d/roomPresets';
import type { GlassFrontSpec } from '../3d/glassFront';
import type { SkylightSpec } from '../3d/skylight';
import type { ArtworkLighting } from '../3d/trackLight';
import GlassFrontEditor from './GlassFrontEditor';
import PartitionEditor from './PartitionEditor';
import RoomLookEditor from './RoomLookEditor';
import RoomPresetPicker from './RoomPresetPicker';
import SkylightEditor from './SkylightEditor';
import { usePartitionEditor } from './usePartitionEditor';
import './ExhibitionForm.css';

type ShapeKind = 'rectangle' | 'custom';

const RECT_WIDTH_RANGE = { min: 4, max: 60 };
const RECT_DEPTH_RANGE = { min: 4, max: 60 };
const WALL_HEIGHT_RANGE = { min: 2.5, max: 20 };

function parseDimension(raw: string, range: { min: number; max: number }) {
  const value = Number(raw);
  const isEmpty = raw.trim() === '';
  const isValid = !isEmpty && Number.isFinite(value) && value >= range.min && value <= range.max;
  return { value, isEmpty, isValid };
}

interface ExhibitionTemplateFormProps {
  editing?: ApiExhibitionTemplate;
  onDone: () => void;
}

/**
 * Create/edit a backend-driven room preset (Organization-scoped). Room
 * shape is either a fixed rectangle (width×depth) or a hand-drawn grid —
 * the exact same paint-to-wall grid editor as ExhibitionForm.tsx's "kendi
 * salonumu çizeyim" custom exhibition room (see useRoomGridEditor/RoomGrid,
 * shared between the two forms). See vea-api's exhibition-templates module
 * for how the full ExhibitionTheme is derived server-side from the 3 picked
 * colors, regardless of shape.
 */
export default function ExhibitionTemplateForm({ editing, onDone }: ExhibitionTemplateFormProps) {
  // A new template can start from a ready-made room. Picking one remounts the fields with its values.
  const [preset, setPreset] = useState<RoomPreset | null>(null);
  return (
    <div className="flex flex-col gap-6">
      {!editing && <RoomPresetPicker selectedId={preset?.id ?? null} onPick={setPreset} />}
      <TemplateFields key={preset?.id ?? 'blank'} editing={editing} preset={preset} onDone={onDone} />
    </div>
  );
}

function TemplateFields({ editing, preset, onDone }: ExhibitionTemplateFormProps & { preset: RoomPreset | null }) {
  const { t } = useTranslation();
  const { create, update } = useExhibitionTemplateMutations();
  const [error, setError] = useState<string | null>(null);

  // What the fields start from: the template being edited, or the ready-made room picked for a new one.
  const source = editing ?? preset;
  const sourceRect = source?.roomShape.kind === 'rectangle' ? source.roomShape : undefined;
  const [name, setName] = useState(editing?.name ?? (preset ? t(preset.nameKey) : ''));
  const [subtitle, setSubtitle] = useState(editing?.subtitle ?? '');
  const [shapeKind, setShapeKind] = useState<ShapeKind>(source?.roomShape.kind ?? 'rectangle');
  const [rectWidth, setRectWidth] = useState(
    String(source?.roomShape.kind === 'rectangle' ? source.roomShape.width : 14)
  );
  const [rectDepth, setRectDepth] = useState(
    String(source?.roomShape.kind === 'rectangle' ? source.roomShape.depth : 10)
  );
  const [wallHeight, setWallHeight] = useState(String(source?.wallHeight ?? 6));
  const [wallColor, setWallColor] = useState(source?.wallColor ?? '#efe4cf');
  const [floorColor, setFloorColor] = useState(source?.floorColor ?? '#8a6a45');
  const [ceilingColor, setCeilingColor] = useState(source?.ceilingColor ?? '#f7f0e0');
  const [floorTextureId, setFloorTextureId] = useState<string | undefined>(source?.floorTextureId ?? undefined);
  const [wallTextureId, setWallTextureId] = useState<string | undefined>(source?.wallTextureId ?? undefined);
  const [ceilingTextureId, setCeilingTextureId] = useState<string | undefined>(source?.ceilingTextureId ?? undefined);
  const grid = useRoomGridEditor(
    source?.roomShape.kind === 'custom'
      ? { cells: source.roomShape.cells, spawn: source.roomShape.spawn }
      : undefined
  );
  const ceilingLights = useCeilingLightEditor(source?.roomShape.ceilingLights);
  const [ceilingLightsEnabled, setCeilingLightsEnabled] = useState(source?.roomShape.ceilingLightsEnabled ?? true);
  const furniture = useFurnitureEditor(source?.roomShape.furniture);
  const windows = useWindowEditor(source?.roomShape.windows, source?.roomShape.outdoor);
  const mezzanine = useMezzanineEditor(source?.roomShape.kind === 'rectangle' ? source.roomShape.mezzanine : undefined);
  // Rectangle rooms only (3d/skylight.ts, partitions.ts, RoomLook).
  const [skylight, setSkylight] = useState<SkylightSpec | null>(sourceRect?.skylight ?? null);
  const [glassFront, setGlassFront] = useState<GlassFrontSpec | null>(sourceRect?.glassFront ?? null);
  const [lighting, setLighting] = useState<ArtworkLighting | undefined>(sourceRect?.artworkLighting);
  const [look, setLook] = useState<RoomLook>(sourceRect?.look ?? {});
  const partitions = usePartitionEditor(sourceRect?.partitions, (editing?._count?.exhibitions ?? 0) > 0 ? sourceRect?.partitions : undefined);
  const { data: furnitureAssets } = useMyFurnitureAssets();

  // A template already used by at least one Exhibition has its room shape
  // locked (server-enforced too, see vea-api's ExhibitionTemplatesService.
  // update) — changing rectangle dimensions or a custom grid's cells/spawn
  // would invalidate the wallRunId every already-placed artwork's
  // positionData points at, silently dropping them from the scene. Color/
  // texture/wallHeight stay editable regardless (cosmetic only).
  // Exception: a locked *rectangle* may still grow (never shrink). Its wall
  // ids (north/south/east/west) don't depend on the size, artworks are placed
  // by wall + order/alongFraction, and furniture/lamps/spawn keep their
  // absolute positions inside the larger, still-centred room — so nothing
  // already placed is lost. Shrinking could push those outside the walls.
  const usageCount = editing?._count?.exhibitions ?? 0;
  const isShapeLocked = usageCount > 0;
  const lockedRect = isShapeLocked && editing?.roomShape.kind === 'rectangle' ? editing.roomShape : null;
  const widthRange = lockedRect ? { ...RECT_WIDTH_RANGE, min: lockedRect.width } : RECT_WIDTH_RANGE;
  const depthRange = lockedRect ? { ...RECT_DEPTH_RANGE, min: lockedRect.depth } : RECT_DEPTH_RANGE;
  const canEditRectSize = shapeKind === 'rectangle' && (!isShapeLocked || !!lockedRect);

  const rectWidthCheck = parseDimension(rectWidth, widthRange);
  const rectDepthCheck = parseDimension(rectDepth, depthRange);
  const wallHeightCheck = parseDimension(wallHeight, WALL_HEIGHT_RANGE);

  const isPending = create.isPending || update.isPending;
  const isRectangleValid = !canEditRectSize || (rectWidthCheck.isValid && rectDepthCheck.isValid);
  const canSubmit = wallHeightCheck.isValid && isRectangleValid && (isShapeLocked || shapeKind === 'rectangle' || grid.canSubmit);

  // Live floor-plan preview of the in-progress (not-yet-saved) room shape, for
  // CeilingLightEditor.tsx below — built from this form's own local state via
  // backendAdapter.ts's exported rectangleBlueprint/customBlueprint, not from a
  // round-tripped API response. Shape-locked templates use the original stored
  // shape (same values handleSubmit echoes back unchanged).
  const lockedShapeForPreview = isShapeLocked ? editing!.roomShape : null;
  // Rectangle room size as edited (a locked rectangle can still grow) — the mezzanine editor's room.
  const rectSize: [number, number] | null =
    rectWidthCheck.isValid && rectDepthCheck.isValid
      ? [rectWidthCheck.value, rectDepthCheck.value]
      : lockedRect
        ? [lockedRect.width, lockedRect.depth]
        : null;
  // Mezzanines exist in rectangle rooms only (mezzanineTemplate.ts).
  const liveMezzanine = shapeKind === 'rectangle' ? (mezzanine.mezzanine ?? undefined) : undefined;
  const roomHeight = wallHeightCheck.isValid ? wallHeightCheck.value : null;
  // No editor for it yet — the stored entry point is kept as it is.
  const spawn = sourceRect?.spawn;
  // Built-in pieces carry their size in their id, so the partition editor can show them without the asset catalogue.
  const builtinPieces = useMemo(
    () =>
      furniture.placed.flatMap(({ furnitureId, x, z, rotationY }) => {
        const def = builtinFurnitureDef(furnitureId);
        return def ? [{ x, z, rotationY, footprint: def.footprint }] : [];
      }),
    [furniture.placed]
  );
  const liveBlueprint = useMemo(() => {
    if (shapeKind === 'rectangle') {
      return rectSize
        ? rectangleBlueprint(rectSize, builtinPieces, undefined, liveMezzanine, spawn, {
            wallHeight: roomHeight ?? undefined,
            partitions: partitions.partitions,
            skylight: skylight ?? undefined,
            glassFront: glassFront ?? undefined,
          })
        : null;
    }
    if (lockedShapeForPreview?.kind === 'custom') {
      return customBlueprint(lockedShapeForPreview.cells, 1, lockedShapeForPreview.spawn);
    }
    if (!grid.canSubmit) return null;
    return customBlueprint(grid.floorCellList, 1, { x: grid.spawnCell!.x, z: grid.spawnCell!.z, yaw: grid.spawnYaw });
  }, [
    shapeKind,
    lockedShapeForPreview,
    rectSize?.[0],
    rectSize?.[1],
    grid.canSubmit,
    grid.floorCellList,
    grid.spawnCell,
    grid.spawnYaw,
    liveMezzanine,
    roomHeight,
    partitions.partitions,
    skylight,
    glassFront,
    spawn,
    builtinPieces,
  ]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    // Always sent now, even shape-locked — ceilingLights is editable regardless
    // of the lock (see vea-api's shapeChanged), echoing the original
    // cells/spawn (and the mezzanine) unchanged in that case so the server's
    // shape-diff check sees no real shape change. A locked rectangle's
    // width/depth are sent as edited — the server accepts growth only.
    const lockedShape = isShapeLocked ? editing!.roomShape : null;
    const hasMezzanine = lockedShape?.kind === 'rectangle' ? !!lockedShape.mezzanine : !!liveMezzanine;
    // Without a mezzanine, everything stands on the floor.
    const floorFurniture = furniture.items.map(({ level: _level, ...rest }) => rest);
    const roomShape =
      shapeKind === 'rectangle'
        ? {
            kind: 'rectangle' as const,
            width: rectWidthCheck.value,
            depth: rectDepthCheck.value,
            ceilingLightsEnabled,
            ceilingLights: ceilingLights.lights,
            furniture: hasMezzanine ? furniture.items : floorFurniture,
            ...windows.payload,
            // Shape-locked: the mezzanine is echoed as stored (its walls carry artworks).
            ...(lockedShape?.kind === 'rectangle' ? (lockedShape.mezzanine ? { mezzanine: lockedShape.mezzanine } : {}) : mezzanine.payload),
            ...(spawn ? { spawn } : {}),
            // A skylight and free-standing walls can't share a room with a mezzanine (both are ignored there).
            ...(skylight && !hasMezzanine ? { skylight } : {}),
            ...(partitions.partitions.length && !hasMezzanine ? { partitions: partitions.partitions } : {}),
            ...(glassFront && !hasMezzanine ? { glassFront } : {}),
            // The view through a clear skylight or a glass front, when no window brings one along already.
            ...((skylight?.glass === 'sky' || glassFront) && !hasMezzanine ? { outdoor: windows.outdoor } : {}),
            ...(lighting ? { artworkLighting: lighting } : {}),
            ...(Object.values(look).some(Boolean) ? { look: wallTextureId ? look : { ...look, wallTextureTint: undefined } } : {}),
          }
        : {
            kind: 'custom' as const,
            cells: lockedShape?.kind === 'custom' ? lockedShape.cells : grid.floorCellList,
            spawn:
              lockedShape?.kind === 'custom'
                ? lockedShape.spawn
                : { x: grid.spawnCell!.x, z: grid.spawnCell!.z, yaw: grid.spawnYaw },
            ceilingLightsEnabled,
            ceilingLights: ceilingLights.lights,
            // No mezzanine in a drawn room: everything stands on the floor.
            furniture: floorFurniture,
            ...windows.payload,
          };

    const payload = {
      name,
      subtitle: subtitle || undefined,
      roomShape,
      wallHeight: wallHeightCheck.value,
      wallColor,
      floorColor,
      ceilingColor,
      textureIds: { floor: floorTextureId, wall: wallTextureId, ceiling: ceilingTextureId },
    };

    const onError = (err: unknown) => setError(err instanceof ApiError ? err.message : t('exhibitionTemplateFormError'));
    if (editing) {
      update.mutate({ id: editing.id, updates: payload }, { onSuccess: onDone, onError });
    } else {
      create.mutate(payload, { onSuccess: onDone, onError });
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 rounded-lg bg-brand-50 p-6 shadow-sm">
      <label className="flex flex-col gap-1 text-sm text-brand-800">
        {t('exhibitionTemplateFormName')}
        <input
          required
          maxLength={200}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-md border border-brand-300 bg-white px-3 py-2 text-sm text-brand-900 outline-none focus:border-brand-500"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm text-brand-800">
        {t('exhibitionTemplateFormSubtitle')}
        <input
          maxLength={300}
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          className="rounded-md border border-brand-300 bg-white px-3 py-2 text-sm text-brand-900 outline-none focus:border-brand-500"
        />
      </label>

      {isShapeLocked ? (
        <p className="rounded-md border border-brand-300 bg-brand-100 px-3 py-2 text-sm text-brand-800">
          {lockedRect
            ? t('exhibitionTemplateShapeGrowOnly', { count: usageCount, size: roomSizeLabel(editing!) })
            : t('exhibitionTemplateShapeLocked', { count: usageCount, size: roomSizeLabel(editing!) })}
        </p>
      ) : (
        <div className="flex flex-col gap-1 text-sm text-brand-800">
          <span>{t('exhibitionFormRoomType')}</span>
          <div className="flex gap-4">
            <label className="flex items-center gap-1.5">
              <input type="radio" checked={shapeKind === 'rectangle'} onChange={() => setShapeKind('rectangle')} />
              {t('exhibitionTemplateFormShapeRectangle')}
            </label>
            <label className="flex items-center gap-1.5">
              <input type="radio" checked={shapeKind === 'custom'} onChange={() => setShapeKind('custom')} />
              {t('exhibitionFormRoomTypeCustom')}
            </label>
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        {canEditRectSize && (
          <>
            <label className="flex flex-col gap-1 text-sm text-brand-800">
              {t('exhibitionTemplateFormRoomWidth')}
              <input
                type="number"
                min={widthRange.min}
                max={widthRange.max}
                step={0.5}
                value={rectWidth}
                onChange={(e) => setRectWidth(e.target.value)}
                className="rounded-md border border-brand-300 bg-white px-3 py-2 text-sm text-brand-900 outline-none focus:border-brand-500"
              />
              {rectWidthCheck.isEmpty ? (
                <span className="text-xs text-red-600">{t('exhibitionTemplateFormEmptyError')}</span>
              ) : !rectWidthCheck.isValid ? (
                <span className="text-xs text-red-600">
                  {t('exhibitionTemplateFormRangeError', widthRange)}
                </span>
              ) : (
                <span className="text-xs text-brand-500">{t('exhibitionTemplateFormRangeHint', widthRange)}</span>
              )}
            </label>
            <label className="flex flex-col gap-1 text-sm text-brand-800">
              {t('exhibitionTemplateFormRoomDepth')}
              <input
                type="number"
                min={depthRange.min}
                max={depthRange.max}
                step={0.5}
                value={rectDepth}
                onChange={(e) => setRectDepth(e.target.value)}
                className="rounded-md border border-brand-300 bg-white px-3 py-2 text-sm text-brand-900 outline-none focus:border-brand-500"
              />
              {rectDepthCheck.isEmpty ? (
                <span className="text-xs text-red-600">{t('exhibitionTemplateFormEmptyError')}</span>
              ) : !rectDepthCheck.isValid ? (
                <span className="text-xs text-red-600">
                  {t('exhibitionTemplateFormRangeError', depthRange)}
                </span>
              ) : (
                <span className="text-xs text-brand-500">{t('exhibitionTemplateFormRangeHint', depthRange)}</span>
              )}
            </label>
          </>
        )}
        <label className="flex flex-col gap-1 text-sm text-brand-800">
          {t('exhibitionFormWallHeight')}
          <input
            type="number"
            min={WALL_HEIGHT_RANGE.min}
            max={WALL_HEIGHT_RANGE.max}
            step={0.1}
            value={wallHeight}
            onChange={(e) => setWallHeight(e.target.value)}
            className="rounded-md border border-brand-300 bg-white px-3 py-2 text-sm text-brand-900 outline-none focus:border-brand-500"
          />
          {wallHeightCheck.isEmpty ? (
            <span className="text-xs text-red-600">{t('exhibitionTemplateFormEmptyError')}</span>
          ) : !wallHeightCheck.isValid ? (
            <span className="text-xs text-red-600">
              {t('exhibitionTemplateFormRangeError', WALL_HEIGHT_RANGE)}
            </span>
          ) : (
            <span className="text-xs text-brand-500">
              {skylight && shapeKind === 'rectangle' ? t('skylightEditorWallHeightHint') : t('exhibitionTemplateFormRangeHint', WALL_HEIGHT_RANGE)}
            </span>
          )}
        </label>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <label className="flex flex-col gap-1 text-sm text-brand-800">
          {t('exhibitionFormWallColor')}
          <input type="color" value={wallColor} onChange={(e) => setWallColor(e.target.value)} className="h-9 w-full cursor-pointer rounded-md border border-brand-300 bg-white" />
        </label>
        <label className="flex flex-col gap-1 text-sm text-brand-800">
          {t('exhibitionFormFloorColor')}
          <input type="color" value={floorColor} onChange={(e) => setFloorColor(e.target.value)} className="h-9 w-full cursor-pointer rounded-md border border-brand-300 bg-white" />
        </label>
        <label className="flex flex-col gap-1 text-sm text-brand-800">
          {t('exhibitionFormCeilingColor')}
          <input type="color" value={ceilingColor} onChange={(e) => setCeilingColor(e.target.value)} className="h-9 w-full cursor-pointer rounded-md border border-brand-300 bg-white" />
        </label>
      </div>

      <TexturePicker label={t('exhibitionFormWallTexture')} options={WALL_TEXTURES} value={wallTextureId} onChange={setWallTextureId} />
      <TexturePicker label={t('exhibitionFormFloorTexture')} options={FLOOR_TEXTURES} value={floorTextureId} onChange={setFloorTextureId} />
      <TexturePicker label={t('exhibitionFormCeilingTexture')} options={CEILING_TEXTURES} value={ceilingTextureId} onChange={setCeilingTextureId} />

      {shapeKind === 'rectangle' && (
        <>
          <RoomLookEditor
            look={look}
            onLook={setLook}
            lighting={lighting}
            onLighting={setLighting}
            hasWallTexture={!!wallTextureId}
            trackBlocked={!!liveMezzanine}
          />
          <SkylightEditor value={skylight} onChange={setSkylight} opening={liveBlueprint?.skylight ?? null} blocked={!!liveMezzanine} />
          <GlassFrontEditor
            value={glassFront}
            onChange={setGlassFront}
            blocked={!!liveMezzanine}
            stored={(editing && sourceRect?.glassFront) ?? null}
            inUse={isShapeLocked}
          />
        </>
      )}

      {!isShapeLocked && shapeKind === 'custom' && <RoomGrid editor={grid} wallColor={wallColor} />}

      {/* Not gated by isShapeLocked — ceiling fixtures/furniture are purely cosmetic and never
          derive a wallRunId, so they stay editable even on a template already used by an exhibition. */}
      <div className="flex flex-col gap-1 rounded-lg bg-brand-50 px-4 py-2 shadow-sm">
        <label className="flex items-center gap-2 text-sm font-medium text-brand-800">
          <input
            type="checkbox"
            checked={ceilingLightsEnabled}
            onChange={(e) => setCeilingLightsEnabled(e.target.checked)}
            className="h-4 w-4 accent-brand-700"
          />
          {t('ceilingLightsToggle')}
        </label>
        {!ceilingLightsEnabled && <p className="text-xs text-brand-500">{t('ceilingLightsOffHint')}</p>}
      </div>
      {/* Shown even with the lamps hidden: hidden lamps still light the room, so where they sit still matters. */}
      <CeilingLightEditor blueprint={liveBlueprint} editor={ceilingLights} />
      <FurnitureEditor blueprint={liveBlueprint} editor={furniture} assets={furnitureAssets ?? []} />
      {/* Windows are cosmetic like the furniture (never a wallRunId), so they stay editable on a shape-locked template too. */}
      <WindowEditor
        blueprint={liveBlueprint}
        wallHeight={wallHeightCheck.isValid ? wallHeightCheck.value : null}
        editor={windows}
        mezzanine={liveMezzanine ?? null}
        skyOverhead={shapeKind === 'rectangle' && !liveMezzanine && (skylight?.glass === 'sky' || !!glassFront)}
      />
      {shapeKind === 'rectangle' && !liveMezzanine && liveBlueprint && rectSize && roomHeight && (
        <PartitionEditor blueprint={liveBlueprint} room={{ size: rectSize, wallHeight: roomHeight, spawn }} editor={partitions} />
      )}
      {shapeKind === 'rectangle' && (
        <MezzanineEditor
          size={rectSize}
          wallHeight={wallHeightCheck.isValid ? wallHeightCheck.value : null}
          windows={windows.windows}
          editor={mezzanine}
          locked={isShapeLocked}
        />
      )}

      <div className="mt-2 flex gap-2">
        <button
          type="submit"
          disabled={isPending || !canSubmit}
          className="rounded-md bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50"
        >
          {isPending ? t('exhibitionFormSaving') : editing ? t('exhibitionTemplateFormSubmitUpdate') : t('exhibitionTemplateFormSubmitCreate')}
        </button>
        <button type="button" onClick={onDone} className="rounded-md border border-brand-300 px-3 py-2 text-sm text-brand-700 hover:bg-brand-100">
          {t('exhibitionFormCancel')}
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
