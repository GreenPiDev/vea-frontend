import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BlueprintLayout } from '../3d/backendAdapter';
import { PANEL_SIZE_RANGE, type CeilingLightEditorState } from './useCeilingLightEditor';
import type { CeilingLightPoint } from '../../lib/api/domains/exhibitionTemplates';
import BlueprintExtras from './BlueprintExtras';
import BlueprintRuler, { BlueprintGrid } from './BlueprintRuler';
import { rulerMargin } from './blueprintScale';

/** Air between the walls and the ruler (m). */
const RULER_PAD = 0.5;
const WALL_STROKE = 0.15;
const LIGHT_RADIUS = 0.3;
const LIGHT_TYPES = [
  { id: 'spot', labelKey: 'ceilingLightEditorTypeSpot' },
  { id: 'panel', labelKey: 'ceilingLightEditorTypePanel' },
] as const;

/** One fixture on the floor plan, drawn to scale for panels. */
function LightShape({ light, ...props }: { light: CeilingLightPoint } & React.SVGProps<SVGElement>) {
  const { ref: _ref, ...rest } = props;
  if (light.type === 'panel' && light.width && light.depth) {
    return (
      <rect
        {...(rest as React.SVGProps<SVGRectElement>)}
        x={light.x - light.width / 2}
        y={light.z - light.depth / 2}
        width={light.width}
        height={light.depth}
      />
    );
  }
  return <circle {...(rest as React.SVGProps<SVGCircleElement>)} cx={light.x} cy={light.z} r={LIGHT_RADIUS} />;
}

interface CeilingLightEditorProps {
  /** The in-progress room shape being edited — see backendAdapter.ts's exported rectangleBlueprint/customBlueprint, built live from the form's own local state (no save round-trip needed). Null while the shape isn't resolvable yet (e.g. custom room with no spawn picked). */
  blueprint: BlueprintLayout | null;
  editor: CeilingLightEditorState;
}

/**
 * Top-down floor-plan editor for curator-placed ceiling fixtures (see
 * useCeilingLightEditor.ts) — click an empty point on the floor to add a
 * light of the picked type (a hover preview shows the area it will cover),
 * click an existing marker to remove it. Rendering mirrors
 * ExhibitionBlueprint.tsx's floor/wall SVG (small enough to duplicate rather
 * than share — that component also does wall-picking/artwork-thumbnail
 * concerns this editor doesn't need).
 */
export default function CeilingLightEditor({ blueprint, editor }: CeilingLightEditorProps) {
  const { t } = useTranslation();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<{ x: number; z: number } | null>(null);

  if (!blueprint) return null;

  const { bounds, wallRuns, cells } = blueprint;
  const margin = rulerMargin(bounds.maxX - bounds.minX, RULER_PAD);
  const minX = bounds.minX - margin;
  const minZ = bounds.minZ - margin;
  const width = bounds.maxX - bounds.minX + margin * 2;
  const depth = bounds.maxZ - bounds.minZ + margin * 2;

  function toRoomPoint(e: React.MouseEvent) {
    const svg = svgRef.current;
    if (!svg) return null;
    const point = svg.createSVGPoint();
    point.x = e.clientX;
    point.y = e.clientY;
    const local = point.matrixTransform(svg.getScreenCTM()?.inverse());
    return { x: local.x, z: local.y };
  }

  function handleFloorClick(e: React.MouseEvent<SVGSVGElement>) {
    const point = toRoomPoint(e);
    if (!point || !editor.canAddMore) return;
    editor.addLight(point.x, point.z, bounds);
  }

  const preview = hover && editor.canAddMore ? editor.draftAt(hover.x, hover.z, bounds) : null;

  return (
    <div className="flex flex-col gap-2 rounded-lg bg-brand-50 p-4 shadow-sm">
      <p className="text-sm font-medium text-brand-800">{t('ceilingLightEditorTitle')}</p>
      <div className="flex gap-4 text-sm text-brand-800">
        {LIGHT_TYPES.map(({ id, labelKey }) => (
          <label key={id} className="flex items-center gap-1.5">
            <input type="radio" name="ceilingLightType" checked={editor.type === id} onChange={() => editor.setType(id)} />
            {t(labelKey)}
          </label>
        ))}
      </div>
      {editor.type === 'panel' && (
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-end gap-3">
            {(['width', 'depth'] as const).map((side) => (
              <label key={side} className="flex flex-col gap-1 text-sm text-brand-800">
                {t(side === 'width' ? 'ceilingLightEditorPanelWidth' : 'ceilingLightEditorPanelDepth')}
                <input
                  type="number"
                  min={PANEL_SIZE_RANGE.min}
                  max={PANEL_SIZE_RANGE.max}
                  step={0.1}
                  value={editor.panelSize[side]}
                  onChange={(e) => editor.setPanelSize({ ...editor.panelSize, [side]: e.target.value })}
                  // Enter here must not submit the surrounding template/exhibition form.
                  onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                  className="w-28 rounded-md border border-brand-300 bg-white px-3 py-2 text-sm text-brand-900 outline-none focus:border-brand-500"
                />
              </label>
            ))}
            <button
              type="button"
              onClick={editor.rotatePanel}
              className="rounded-md border border-brand-300 px-3 py-2 text-sm text-brand-700 hover:bg-brand-100"
            >
              {t('ceilingLightEditorPanelRotate')}
            </button>
          </div>
          <span className={`text-xs ${editor.isPanelSizeValid ? 'text-brand-500' : 'text-red-600'}`}>
            {t('ceilingLightEditorPanelSizeHint', PANEL_SIZE_RANGE)}
          </span>
        </div>
      )}
      <svg
        ref={svgRef}
        viewBox={`${minX} ${minZ} ${width} ${depth}`}
        className="w-full max-w-md cursor-crosshair self-center"
        style={{ aspectRatio: `${width} / ${depth}` }}
        onClick={handleFloorClick}
        onPointerMove={(e) => setHover(toRoomPoint(e))}
        onPointerLeave={() => setHover(null)}
      >
        {cells ? (
          cells.map((cell) => (
            <rect key={`${cell.x},${cell.z}`} x={cell.x} y={cell.z} width={1} height={1} className="fill-brand-200" />
          ))
        ) : (
          <rect
            x={bounds.minX}
            y={bounds.minZ}
            width={bounds.maxX - bounds.minX}
            height={bounds.maxZ - bounds.minZ}
            className="fill-brand-200"
          />
        )}

        <BlueprintGrid bounds={bounds} viewWidth={width} />
        <BlueprintExtras blueprint={blueprint} />

        {wallRuns.map((run) => {
          const x1 = run.orientation === 'horizontal' ? run.start : run.fixed;
          const y1 = run.orientation === 'horizontal' ? run.fixed : run.start;
          const x2 = run.orientation === 'horizontal' ? run.end : run.fixed;
          const y2 = run.orientation === 'horizontal' ? run.fixed : run.end;
          return (
            <line
              key={run.id}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              strokeWidth={WALL_STROKE}
              strokeLinecap="square"
              className="stroke-brand-700"
            />
          );
        })}

        {editor.placed.map((light) => (
          <LightShape
            key={light.id}
            light={light}
            className="cursor-pointer fill-amber-400/80 stroke-amber-700"
            strokeWidth={0.06}
            onClick={(e) => {
              e.stopPropagation();
              editor.removeLight(light.id);
            }}
            // Over an existing fixture a click removes it, so no placement preview there.
            onPointerMove={(e) => {
              e.stopPropagation();
              setHover(null);
            }}
          >
            <title>{t('ceilingLightEditorRemoveHint')}</title>
          </LightShape>
        ))}

        {preview && (
          <LightShape
            light={preview}
            className="pointer-events-none fill-amber-400/30 stroke-amber-700"
            strokeWidth={0.06}
            strokeDasharray="0.2 0.12"
          />
        )}

        <BlueprintRuler bounds={bounds} view={{ minX, minZ, width, depth }} />
      </svg>
      {editor.type === 'panel' && (
        <p className="text-center text-xs font-medium text-brand-700">
          {t('ceilingLightEditorRoomSize', {
            width: +(bounds.maxX - bounds.minX).toFixed(1),
            depth: +(bounds.maxZ - bounds.minZ).toFixed(1),
          })}
        </p>
      )}
      <p className="text-center text-xs text-brand-500">
        {editor.canAddMore ? t('ceilingLightEditorHint') : t('ceilingLightEditorMaxReached')}
      </p>
    </div>
  );
}
