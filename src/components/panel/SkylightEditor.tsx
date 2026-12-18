import { useTranslation } from 'react-i18next';
import type { FloorRect } from '../3d/balcony';
import {
  SKYLIGHT_MARGIN_MIN,
  SKYLIGHT_RISE_MAX,
  SKYLIGHT_RISE_MIN,
  SKYLIGHT_SPACING_MAX,
  SKYLIGHT_SPACING_MIN,
  type SkylightSpec,
} from '../3d/skylight';
import ChoiceRow from './ChoiceRow';
import MetresField from './MetresField';

const DEFAULT_SKYLIGHT: SkylightSpec = {
  margin: 1.9,
  rise: 1.3,
  transition: 'cove',
  glass: 'frosted',
  lattice: 'grid',
  spacing: 1.5,
  color: '#8f857b',
};
/** vea-api's upper bound (SkylightDto); the room clamps it further. */
const MARGIN_MAX = 20;
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/** Raised ceiling with a skylight (3d/skylight.ts): on/off and its design. `opening` = what the room really gets. */
export default function SkylightEditor({
  value,
  onChange,
  opening,
  blocked,
}: {
  value: SkylightSpec | null;
  onChange: (next: SkylightSpec | null) => void;
  /** Null when the room is too small for it. */
  opening: FloorRect | null;
  /** The room has a mezzanine: no skylight with it. */
  blocked: boolean;
}) {
  const { t } = useTranslation();
  const set = (patch: Partial<SkylightSpec>) => value && onChange({ ...value, ...patch });
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-brand-50 p-4 text-sm text-brand-800 shadow-sm">
      <label className="flex items-center gap-2 font-medium">
        <input
          type="checkbox"
          checked={!!value}
          onChange={(e) => onChange(e.target.checked ? DEFAULT_SKYLIGHT : null)}
          className="h-4 w-4 accent-brand-700"
        />
        {t('skylightEditorToggle')}
      </label>
      {value && blocked && <p className="text-xs text-red-600">{t('roomExtrasMezzanineConflict')}</p>}
      {value && !blocked && (
        <div className="flex flex-col gap-2 rounded-md border border-brand-200 bg-white p-3">
          <p className="text-xs text-brand-500">
            {opening
              ? t('skylightEditorOpening', { width: (opening.maxX - opening.minX).toFixed(1), depth: (opening.maxZ - opening.minZ).toFixed(1) })
              : t('skylightEditorTooSmall')}
          </p>
          <ChoiceRow
            label={t('skylightEditorTransition')}
            value={value.transition}
            options={[
              { id: 'cove', label: t('skylightTransitionCove') },
              { id: 'well', label: t('skylightTransitionWell') },
            ]}
            onChange={(transition) => set({ transition })}
          />
          <ChoiceRow
            label={t('skylightEditorGlass')}
            value={value.glass}
            options={[
              { id: 'frosted', label: t('skylightGlassFrosted') },
              { id: 'sky', label: t('skylightGlassSky') },
            ]}
            onChange={(glass) => set({ glass })}
          />
          <ChoiceRow
            label={t('skylightEditorLattice')}
            value={value.lattice}
            options={[
              { id: 'grid', label: t('skylightLatticeGrid') },
              { id: 'triangle', label: t('skylightLatticeTriangle') },
              { id: 'louver', label: t('skylightLatticeLouver') },
            ]}
            onChange={(lattice) => set({ lattice })}
          />
          <MetresField
            label={t('skylightEditorMargin')}
            hint={t('skylightEditorMarginHint')}
            value={value.margin}
            onCommit={(v) => set({ margin: clamp(v, SKYLIGHT_MARGIN_MIN, MARGIN_MAX) })}
          />
          <MetresField
            label={t('skylightEditorRise')}
            value={value.rise}
            onCommit={(v) => set({ rise: clamp(v, SKYLIGHT_RISE_MIN, SKYLIGHT_RISE_MAX) })}
          />
          <MetresField
            label={t('skylightEditorSpacing')}
            value={value.spacing}
            onCommit={(v) => set({ spacing: clamp(v, SKYLIGHT_SPACING_MIN, SKYLIGHT_SPACING_MAX) })}
          />
          <label className="flex items-center justify-between gap-2">
            {t('skylightEditorColor')}
            <input
              type="color"
              value={value.color}
              onChange={(e) => set({ color: e.target.value })}
              className="h-8 w-20 cursor-pointer rounded-md border border-brand-300 bg-white"
            />
          </label>
        </div>
      )}
    </div>
  );
}
