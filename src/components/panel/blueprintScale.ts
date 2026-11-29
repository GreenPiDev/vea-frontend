// Sizing shared by BlueprintRuler.tsx and the floor-plan editors that make room for it. Plan units are metres.

/** Ruler band thickness and label size, as shares of the visible width — constant on screen at any room size or zoom. */
export const RULER_BAND = 0.06;
export const RULER_FONT = 0.024;

/** Margin to leave around a room of `roomWidth` so the ruler bands fit outside it, with `pad` metres of air in between. */
export function rulerMargin(roomWidth: number, pad: number): number {
  return (pad + RULER_BAND * roomWidth) / (1 - 2 * RULER_BAND);
}

/** Metres between ruler labels: the smallest round step whose labels don't run into each other. */
export function labelStep(viewWidth: number): number {
  return [0.5, 1, 2, 5, 10].find((step) => step >= viewWidth * RULER_FONT * 2.5) ?? 20;
}

/** Marks from `min` to `max` every `step`, with their distance from `min`. */
export function marks(min: number, max: number, step: number): { at: number; distance: number }[] {
  const count = Math.floor((max - min) / step + 1e-6);
  return Array.from({ length: count + 1 }, (_, i) => ({ at: min + i * step, distance: +(i * step).toFixed(2) }));
}
