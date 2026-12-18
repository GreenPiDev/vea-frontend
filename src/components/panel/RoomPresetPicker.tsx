import { useTranslation } from 'react-i18next';
import { ROOM_PRESETS, type RoomPreset } from '../3d/roomPresets';

/** A small drawing of the room in its own colours: ceiling with the skylight, back wall with three works, floor. */
function RoomSketch({ preset }: { preset: RoomPreset }) {
  const { skylight, partitions, glassFront } = preset.roomShape;
  // The three pictures and the sky are illustration, not brand UI — svg classes keep them on the theme's scales.
  return (
    <svg viewBox="0 0 160 96" className="block w-full" aria-hidden="true">
      <polygon points="0,0 160,0 120,30 40,30" fill={preset.ceilingColor} />
      <polygon points="0,0 40,30 40,66 0,96" fill={preset.wallColor} />
      <polygon points="160,0 120,30 120,66 160,96" fill={preset.wallColor} />
      <rect x={40} y={30} width={80} height={36} fill={preset.wallColor} />
      <polygon points="0,96 40,66 120,66 160,96" fill={preset.floorColor} />
      <polygon points="0,0 40,30 40,66 0,96" className="fill-black/15" />
      <polygon points="160,0 120,30 120,66 160,96" className="fill-black/15" />
      {skylight && (
        <>
          <polygon points="38,4 122,4 104,22 56,22" className={skylight.glass === 'sky' ? 'fill-sky-500' : 'fill-indigo-200'} />
          <path
            d={skylight.lattice === 'triangle' ? 'M50,4 L72,22 M78,4 L92,22 M110,4 L88,22 M82,4 L68,22 M47,13 H113' : 'M59,4 L68,22 M80,4 V22 M101,4 L92,22 M47,13 H113'}
            stroke={skylight.color}
            strokeWidth={1.6}
            fill="none"
          />
        </>
      )}
      {glassFront && (
        <>
          <polygon points="0,0 40,30 40,66 0,96" className="fill-sky-300" />
          <path d="M2,0 L14,86 M14,8 L26,77 M27,18 L37,68" className="stroke-brand-900" strokeWidth={2} fill="none" />
        </>
      )}
      {[52, 74, 96].map((x, i) => (
        <rect key={x} x={x} y={40} width={12} height={14} className={['fill-amber-500', 'fill-rose-500', 'fill-teal-500'][i]} />
      ))}
      {partitions ? (
        <rect x={60} y={44} width={24} height={30} className="fill-white stroke-brand-500" strokeWidth={1} />
      ) : (
        <polygon points="58,76 102,76 108,84 52,84" className="fill-brand-950" />
      )}
    </svg>
  );
}

/** Ready-made rooms to start a new template from; picking one fills the whole form, and everything stays editable. */
export default function RoomPresetPicker({ selectedId, onPick }: { selectedId: string | null; onPick: (preset: RoomPreset | null) => void }) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-3 rounded-lg bg-brand-50 p-6 shadow-sm">
      <div>
        <h3 className="text-sm font-semibold text-brand-900">{t('roomPresetTitle')}</h3>
        <p className="text-xs text-brand-600">{t('roomPresetHint')}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ROOM_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            aria-pressed={selectedId === preset.id}
            onClick={() => onPick(preset)}
            className={`flex flex-col overflow-hidden rounded-md border bg-white text-left ${
              selectedId === preset.id ? 'border-brand-700 ring-2 ring-brand-700' : 'border-brand-300 hover:border-brand-500'
            }`}
          >
            <RoomSketch preset={preset} />
            <span className="flex flex-col gap-0.5 p-2">
              <span className="text-sm font-medium text-brand-900">{t(preset.nameKey)}</span>
              <span className="text-xs text-brand-600">{t(preset.descriptionKey)}</span>
            </span>
          </button>
        ))}
        <button
          type="button"
          aria-pressed={selectedId === null}
          onClick={() => onPick(null)}
          className={`flex min-h-24 items-center justify-center rounded-md border border-dashed p-3 text-sm ${
            selectedId === null ? 'border-brand-700 text-brand-900 ring-2 ring-brand-700' : 'border-brand-400 text-brand-700 hover:bg-brand-100'
          }`}
        >
          {t('roomPresetBlank')}
        </button>
      </div>
    </section>
  );
}
