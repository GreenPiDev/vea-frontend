import { useTranslation } from 'react-i18next';
import type { RoomLook } from '../../lib/api/domains/exhibitionTemplates';
import type { ArtworkLighting } from '../3d/trackLight';
import { PANEL_JOINT, PANEL_WIDTH_MIN } from '../3d/wallPanels';
import ChoiceRow from './ChoiceRow';
import MetresField from './MetresField';

const BLACK_EDGE = '#141414';
/** vea-api's upper bound (WallPanelsDto). */
const PANEL_WIDTH_MAX = 10;
const DEFAULT_PANEL_WIDTH = 1.25;

/** An optional colour: a checkbox that switches it on, then a colour input. */
function OptionalColor({ label, value, fallback, onChange }: { label: string; value?: string; fallback: string; onChange: (v?: string) => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={!!value}
          onChange={(e) => onChange(e.target.checked ? fallback : undefined)}
          className="h-4 w-4 accent-brand-700"
        />
        {label}
      </label>
      {value && (
        <input
          type="color"
          aria-label={label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-8 w-20 cursor-pointer rounded-md border border-brand-300 bg-white"
        />
      )}
    </div>
  );
}

/** How the works are lit and stretched, and the walls' details: panels, tinted scan, skirting (RoomLook). */
export default function RoomLookEditor({
  look,
  onLook,
  lighting,
  onLighting,
  hasWallTexture,
  trackBlocked,
}: {
  look: RoomLook;
  onLook: (next: RoomLook) => void;
  lighting: ArtworkLighting | undefined;
  onLighting: (next: ArtworkLighting | undefined) => void;
  hasWallTexture: boolean;
  /** A room with a mezzanine keeps its picture lamps. */
  trackBlocked: boolean;
}) {
  const { t } = useTranslation();
  const set = (patch: Partial<RoomLook>) => onLook({ ...look, ...patch });
  const canvas = !look.canvas ? 'bare' : look.canvas.depth > 0.06 ? 'deep' : 'black';
  // A stored pendant track stays selectable as what it is; new rooms choose between the two the gallery uses.
  const type = lighting?.type ?? 'pictureLamp';
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-brand-50 p-4 text-sm text-brand-800 shadow-sm">
      <p className="font-medium">{t('roomLookTitle')}</p>
      <ChoiceRow
        label={t('roomLookLighting')}
        value={type}
        options={[
          { id: 'pictureLamp', label: t('roomLookLightingLamp') },
          { id: 'track', label: t('roomLookLightingTrack') },
          ...(type === 'pendantTrack' ? [{ id: 'pendantTrack' as const, label: t('roomLookLightingPendant') }] : []),
        ]}
        onChange={(id) => onLighting(id === 'pictureLamp' ? undefined : { color: 'black', ...lighting, type: id })}
      />
      {lighting && trackBlocked && <p className="text-xs text-red-600">{t('roomLookTrackMezzanine')}</p>}
      <ChoiceRow
        label={t('roomLookCanvas')}
        value={canvas}
        options={[
          { id: 'bare', label: t('roomLookCanvasBare') },
          { id: 'black', label: t('roomLookCanvasBlack') },
          { id: 'deep', label: t('roomLookCanvasDeep') },
        ]}
        onChange={(id) => set({ canvas: id === 'bare' ? undefined : { depth: id === 'deep' ? 0.08 : 0.05, color: BLACK_EDGE } })}
      />
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={!!look.wallPanels}
          onChange={(e) => set({ wallPanels: e.target.checked ? { width: DEFAULT_PANEL_WIDTH } : undefined })}
          className="h-4 w-4 accent-brand-700"
        />
        {t('roomLookPanels')}
      </label>
      {look.wallPanels && (
        <div className="flex flex-col gap-2 rounded-md border border-brand-200 bg-white p-3">
          <MetresField
            label={t('roomLookPanelWidth')}
            hint={t('roomLookPanelWidthHint')}
            value={look.wallPanels.width}
            onCommit={(v) => set({ wallPanels: { ...look.wallPanels, width: Math.min(Math.max(v, PANEL_WIDTH_MIN), PANEL_WIDTH_MAX) } })}
          />
          <ChoiceRow
            label={t('roomLookPanelJoint')}
            value={(look.wallPanels.joint ?? PANEL_JOINT) > 0.016 ? 'wide' : 'thin'}
            options={[
              { id: 'thin', label: t('roomLookPanelJointThin') },
              { id: 'wide', label: t('roomLookPanelJointWide') },
            ]}
            onChange={(id) => set({ wallPanels: { width: look.wallPanels!.width, ...(id === 'wide' ? { joint: 0.02 } : {}) } })}
          />
        </div>
      )}
      {hasWallTexture && (
        <OptionalColor label={t('roomLookTint')} value={look.wallTextureTint} fallback="#9a9490" onChange={(wallTextureTint) => set({ wallTextureTint })} />
      )}
      <OptionalColor label={t('roomLookBaseboard')} value={look.baseboardColor} fallback="#55585c" onChange={(baseboardColor) => set({ baseboardColor })} />
    </div>
  );
}
