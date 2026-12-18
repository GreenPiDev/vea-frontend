import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BlueprintLayout } from '../3d/backendAdapter';
import { MAX_PARTITIONS, PARTITION_COLOR } from '../3d/partitions';
import BlueprintExtras, { partitionRect } from './BlueprintExtras';
import BlueprintRuler, { BlueprintGrid } from './BlueprintRuler';
import { rulerMargin } from './blueprintScale';
import ChoiceRow from './ChoiceRow';
import MetresField from './MetresField';
import type { PartitionEditorState, PartitionRefusal, PartitionRoom } from './usePartitionEditor';

/** Air between the walls and the ruler (m). */
const RULER_PAD = 0.5;
const WALL_STROKE = 0.15;
/** Walls snap to this while dragged (m). */
const SNAP = 0.1;
/** Pointer travel (px) below which a press is a click, not a drag. */
const DRAG_THRESHOLD_PX = 4;
const snap = (v: number) => Math.round(v / SNAP) * SNAP;

const REFUSAL_KEY: Record<PartitionRefusal, string> = {
  noRoom: 'partitionRefusalNoRoom',
  locked: 'partitionRefusalLocked',
  max: 'partitionRefusalMax',
};

/**
 * Top-down editor for a rectangle template's free-standing walls (usePartitionEditor.ts): click the floor to put one
 * up, drag it to move it, set its size, direction and colour. Works are hung on both its faces from the placement screen.
 */
export default function PartitionEditor({ blueprint, room, editor }: { blueprint: BlueprintLayout; room: PartitionRoom; editor: PartitionEditorState }) {
  const { t } = useTranslation();
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; startX: number; startY: number; dx: number; dz: number; moved: boolean } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const explain = (r: PartitionRefusal | null) => setNotice(r ? t(REFUSAL_KEY[r], { max: MAX_PARTITIONS }) : null);

  const { bounds, furniture } = blueprint;
  const margin = rulerMargin(bounds.maxX - bounds.minX, RULER_PAD);
  const view = {
    minX: bounds.minX - margin,
    minZ: bounds.minZ - margin,
    width: bounds.maxX - bounds.minX + margin * 2,
    depth: bounds.maxZ - bounds.minZ + margin * 2,
  };
  const selected = editor.selected;

  function toRoom(e: { clientX: number; clientY: number }) {
    const svg = svgRef.current!;
    const p = svg.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const local = p.matrixTransform(svg.getScreenCTM()?.inverse());
    return { x: local.x, z: local.y };
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg bg-brand-50 p-4 shadow-sm">
      <p className="text-sm font-medium text-brand-800">{t('partitionEditorTitle')}</p>
      <svg
        ref={svgRef}
        viewBox={`${view.minX} ${view.minZ} ${view.width} ${view.depth}`}
        className="w-full max-w-md cursor-crosshair touch-none self-center"
        style={{ aspectRatio: `${view.width} / ${view.depth}` }}
        onClick={(e) => {
          const p = toRoom(e);
          explain(editor.add(snap(p.x), snap(p.z), room));
        }}
      >
        <rect
          x={bounds.minX}
          y={bounds.minZ}
          width={bounds.maxX - bounds.minX}
          height={bounds.maxZ - bounds.minZ}
          strokeWidth={WALL_STROKE}
          className="fill-brand-200 stroke-brand-700"
        />
        <BlueprintGrid bounds={bounds} viewWidth={view.width} />
        <BlueprintExtras blueprint={{ ...blueprint, partitions: undefined }} />
        {furniture.map((f, i) => (
          <rect
            key={i}
            x={f.x - f.footprint.width / 2}
            y={f.z - f.footprint.depth / 2}
            width={f.footprint.width}
            height={f.footprint.depth}
            transform={`rotate(${(-f.rotationY * 180) / Math.PI} ${f.x} ${f.z})`}
            pointerEvents="none"
            className="fill-amber-700/25"
          />
        ))}
        {editor.partitions.map((p) => {
          const r = partitionRect(p);
          const grab = 0.25;
          return (
            <g key={p.id}>
              <rect {...r} pointerEvents="none" className={p.id === selected?.id ? 'fill-green-600' : 'fill-brand-700'} />
              {/* Wide invisible grip: the wall itself is thin at this scale. */}
              <rect
                x={r.x - grab}
                y={r.y - grab}
                width={r.width + 2 * grab}
                height={r.height + 2 * grab}
                fill="transparent"
                className="cursor-move"
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const at = toRoom(e);
                  drag.current = { id: p.id, startX: e.clientX, startY: e.clientY, dx: p.x - at.x, dz: p.z - at.z, moved: false };
                  editor.select(p.id);
                  setNotice(null);
                }}
                onPointerMove={(e) => {
                  const d = drag.current;
                  if (!d || d.id !== p.id) return;
                  if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < DRAG_THRESHOLD_PX) return;
                  d.moved = true;
                  const at = toRoom(e);
                  // Refused spots are simply skipped: the wall waits at the last one that worked.
                  editor.update(p.id, { x: snap(at.x + d.dx), z: snap(at.z + d.dz) }, room);
                }}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
              >
                <title>{t('partitionEditorDragHint')}</title>
              </rect>
            </g>
          );
        })}
        <g pointerEvents="none" transform={`translate(${blueprint.spawn.x} ${blueprint.spawn.z}) rotate(${blueprint.spawn.rotationDeg})`}>
          <circle r={0.3} className="fill-brand-900" />
          <polygon points="0,-0.75 0.3,-0.2 -0.3,-0.2" className="fill-brand-900" />
        </g>
        <BlueprintRuler bounds={bounds} view={view} />
      </svg>
      <p className={`text-center text-xs ${notice ? 'text-red-600' : 'text-brand-500'}`}>{notice ?? t('partitionEditorHint')}</p>

      {selected && (
        <div className="flex flex-col gap-2 rounded-md border border-brand-200 bg-white p-3 text-sm text-brand-800">
          <div className="flex items-center justify-between">
            <span className="font-medium">{t('partitionEditorSelected', { number: selected.id })}</span>
            <button type="button" onClick={() => explain(editor.remove(selected.id))} className="text-xs text-red-700 hover:underline">
              {t('partitionEditorRemove')}
            </button>
          </div>
          <MetresField label={t('partitionEditorLength')} value={selected.length} onCommit={(v) => explain(editor.update(selected.id, { length: v }, room))} />
          <MetresField label={t('partitionEditorHeight')} value={selected.height} onCommit={(v) => explain(editor.update(selected.id, { height: v }, room))} />
          <ChoiceRow
            label={t('partitionEditorAxis')}
            value={selected.axis}
            options={[
              { id: 'x', label: t('partitionEditorAxisX') },
              { id: 'z', label: t('partitionEditorAxisZ') },
            ]}
            onChange={(axis) => explain(editor.update(selected.id, { axis }, room))}
          />
          <label className="flex items-center justify-between gap-2">
            {t('partitionEditorColor')}
            <input
              type="color"
              value={selected.color ?? PARTITION_COLOR}
              onChange={(e) => explain(editor.update(selected.id, { color: e.target.value }, room))}
              className="h-8 w-20 cursor-pointer rounded-md border border-brand-300 bg-white"
            />
          </label>
        </div>
      )}
    </div>
  );
}
