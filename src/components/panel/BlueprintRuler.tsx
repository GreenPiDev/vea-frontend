import type { BlueprintLayout } from '../3d/backendAdapter';
import { RULER_BAND, RULER_FONT, labelStep, marks } from './blueprintScale';

type Bounds = BlueprintLayout['bounds'];

/**
 * Alignment grid over a floor plan's room, in metres from its top-left corner (same zero as the ruler):
 * a solid line at every ruler label, a dashed one halfway between. Draw it above the floor, below the content.
 */
export function BlueprintGrid({ bounds, viewWidth }: { bounds: Bounds; viewWidth: number }) {
  const half = labelStep(viewWidth) / 2;
  const line = (i: number) => ({
    className: i % 2 === 0 ? 'stroke-brand-600/60' : 'stroke-brand-500/40',
    strokeDasharray: i % 2 === 0 ? undefined : '3 3',
    strokeWidth: 1,
    vectorEffect: 'non-scaling-stroke',
  });
  return (
    <g pointerEvents="none">
      {marks(bounds.minX, bounds.maxX, half).map(({ at }, i) => (
        <line key={`x${i}`} x1={at} x2={at} y1={bounds.minZ} y2={bounds.maxZ} {...line(i)} />
      ))}
      {marks(bounds.minZ, bounds.maxZ, half).map(({ at }, i) => (
        <line key={`z${i}`} y1={at} y2={at} x1={bounds.minX} x2={bounds.maxX} {...line(i)} />
      ))}
    </g>
  );
}

interface BlueprintRulerProps {
  bounds: Bounds;
  /** The svg's current viewBox: the ruler sticks to its edges, so it follows zoom and pan. */
  view: { minX: number; minZ: number; width: number; depth: number };
}

/** Rulers along all four edges of a floor plan, labelled in metres from the room's top-left corner. */
export default function BlueprintRuler({ bounds, view }: BlueprintRulerProps) {
  const band = view.width * RULER_BAND;
  const font = view.width * RULER_FONT;
  const step = labelStep(view.width);
  const right = view.minX + view.width;
  const bottom = view.minZ + view.depth;

  // Five ticks per label; only those clear of the corner squares.
  const ticks = (min: number, max: number, from: number, to: number) =>
    marks(min, max, step / 5)
      .map((m, i) => ({ ...m, major: i % 5 === 0 }))
      .filter(({ at }) => at >= from + band && at <= to - band);
  const xTicks = ticks(bounds.minX, bounds.maxX, view.minX, right);
  const zTicks = ticks(bounds.minZ, bounds.maxZ, view.minZ, bottom);
  const tickProps = { className: 'stroke-brand-700', strokeWidth: 1, vectorEffect: 'non-scaling-stroke' };
  const textProps = { fontSize: font, textAnchor: 'middle', dominantBaseline: 'central', className: 'fill-brand-800' } as const;

  return (
    <g pointerEvents="none" className="select-none">
      <g className="fill-white">
        <rect x={view.minX} y={view.minZ} width={view.width} height={band} />
        <rect x={view.minX} y={bottom - band} width={view.width} height={band} />
        <rect x={view.minX} y={view.minZ} width={band} height={view.depth} />
        <rect x={right - band} y={view.minZ} width={band} height={view.depth} />
      </g>
      <rect
        x={view.minX + band}
        y={view.minZ + band}
        width={view.width - band * 2}
        height={view.depth - band * 2}
        fill="none"
        {...tickProps}
      />
      {xTicks.map(({ at, distance, major }) => {
        const length = band * (major ? 0.35 : 0.18);
        return (
          <g key={`x${distance}`}>
            <line x1={at} x2={at} y1={view.minZ + band - length} y2={view.minZ + band} {...tickProps} />
            <line x1={at} x2={at} y1={bottom - band} y2={bottom - band + length} {...tickProps} />
            {major && (
              <>
                <text x={at} y={view.minZ + band * 0.35} {...textProps}>
                  {distance}
                </text>
                <text x={at} y={bottom - band * 0.35} {...textProps}>
                  {distance}
                </text>
              </>
            )}
          </g>
        );
      })}
      {zTicks.map(({ at, distance, major }) => {
        const length = band * (major ? 0.2 : 0.12);
        return (
          <g key={`z${distance}`}>
            <line y1={at} y2={at} x1={view.minX + band - length} x2={view.minX + band} {...tickProps} />
            <line y1={at} y2={at} x1={right - band} x2={right - band + length} {...tickProps} />
            {major && (
              <>
                <text y={at} x={view.minX + band * 0.43} {...textProps}>
                  {distance}
                </text>
                <text y={at} x={right - band * 0.43} {...textProps}>
                  {distance}
                </text>
              </>
            )}
          </g>
        );
      })}
    </g>
  );
}
