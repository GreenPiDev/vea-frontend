import { useTranslation } from 'react-i18next';
import { GLASS_FRONT_LEAN_MAX, GLASS_FRONT_LEAN_MIN, type GlassFrontSpec, type GlassFrontWall } from '../3d/glassFront';
import ChoiceRow from './ChoiceRow';
import MetresField from './MetresField';

const DEFAULT_FRONT: GlassFrontSpec = { wallId: 'west', lean: 1.8, pier: true };
const WALLS: { id: GlassFrontWall; labelKey: string }[] = [
  { id: 'north', labelKey: 'glassFrontWallNorth' },
  { id: 'east', labelKey: 'glassFrontWallEast' },
  { id: 'south', labelKey: 'glassFrontWallSouth' },
  { id: 'west', labelKey: 'glassFrontWallWest' },
];

/** One wall as a leaning glass facade with a terrace (3d/glassFront.ts). */
export default function GlassFrontEditor({
  value,
  onChange,
  blocked,
  stored,
  inUse,
}: {
  value: GlassFrontSpec | null;
  onChange: (next: GlassFrontSpec | null) => void;
  /** The room has a mezzanine: no glass front with it. */
  blocked: boolean;
  /** The saved facade of a template an exhibition uses: works may hang on the other walls, so it can't go on another one. */
  stored: GlassFrontSpec | null;
  inUse: boolean;
}) {
  const { t } = useTranslation();
  const locked = inUse && !stored;
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-brand-50 p-4 text-sm text-brand-800 shadow-sm">
      <label className="flex items-center gap-2 font-medium">
        <input
          type="checkbox"
          checked={!!value}
          disabled={locked}
          onChange={(e) => onChange(e.target.checked ? (stored ?? DEFAULT_FRONT) : null)}
          className="h-4 w-4 accent-brand-700"
        />
        {t('glassFrontToggle')}
      </label>
      <p className="text-xs text-brand-500">{t(inUse ? 'glassFrontLocked' : 'glassFrontHint')}</p>
      {value && blocked && <p className="text-xs text-red-600">{t('roomExtrasMezzanineConflict')}</p>}
      {value && !blocked && (
        <div className="flex flex-col gap-2 rounded-md border border-brand-200 bg-white p-3">
          {!inUse && (
            <ChoiceRow
              label={t('glassFrontWall')}
              value={value.wallId}
              options={WALLS.map(({ id, labelKey }) => ({ id, label: t(labelKey) }))}
              onChange={(wallId) => onChange({ ...value, wallId })}
            />
          )}
          <MetresField
            label={t('glassFrontLean')}
            hint={t('glassFrontLeanHint')}
            value={value.lean}
            onCommit={(v) => onChange({ ...value, lean: Math.min(Math.max(v, GLASS_FRONT_LEAN_MIN), GLASS_FRONT_LEAN_MAX) })}
          />
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={!!value.pier}
              onChange={(e) => onChange({ ...value, pier: e.target.checked })}
              className="h-4 w-4 accent-brand-700"
            />
            {t('glassFrontPier')}
          </label>
        </div>
      )}
    </div>
  );
}
