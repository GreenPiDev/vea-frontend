import { useTranslation } from 'react-i18next';
import type { BlueprintLayout } from '../3d/backendAdapter';
import { PARTITION_THICKNESS, type Partition } from '../3d/partitions';

/** A free-standing wall's footprint as svg rect attributes (drawn a little thicker than it is, to stay visible). */
export function partitionRect(p: Pick<Partition, 'x' | 'z' | 'axis' | 'length'>) {
  const across = PARTITION_THICKNESS * 1.6;
  const [width, height] = p.axis === 'x' ? [p.length, across] : [across, p.length];
  return { x: p.x - width / 2, y: p.z - height / 2, width, height };
}

/** The skylight's opening (dashed) and the free-standing walls, for the plans that only need to show them. */
export default function BlueprintExtras({ blueprint }: { blueprint: BlueprintLayout }) {
  const { t } = useTranslation();
  const { skylight, partitions, glassFront, bounds: b } = blueprint;
  const front = glassFront && {
    north: { x1: b.minX, y1: b.minZ, x2: b.maxX, y2: b.minZ },
    south: { x1: b.minX, y1: b.maxZ, x2: b.maxX, y2: b.maxZ },
    west: { x1: b.minX, y1: b.minZ, x2: b.minX, y2: b.maxZ },
    east: { x1: b.maxX, y1: b.minZ, x2: b.maxX, y2: b.maxZ },
  }[glassFront];
  return (
    <g>
      {skylight && (
        <rect
          x={skylight.minX}
          y={skylight.minZ}
          width={skylight.maxX - skylight.minX}
          height={skylight.maxZ - skylight.minZ}
          strokeWidth={0.05}
          strokeDasharray="0.25 0.15"
          pointerEvents="none"
          className="fill-sky-200/40 stroke-sky-600"
        >
          <title>{t('skylightEditorTitle')}</title>
        </rect>
      )}
      {front && (
        <line {...front} strokeWidth={0.28} pointerEvents="none" className="stroke-sky-500">
          <title>{t('glassFrontToggle')}</title>
        </line>
      )}
      {partitions?.walls.map((p) => (
        <rect key={p.id} {...partitionRect(p)} pointerEvents="none" className="fill-brand-700" />
      ))}
    </g>
  );
}
