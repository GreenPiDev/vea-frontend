// Action bar's "first / previous / next artwork" buttons: which painting to teleport to, in the exhibition's
// artwork order (the same order as the thumbnail rail).

/**
 * Index of the artwork one step from `current` in direction `dir`, wrapping at both ends (previous from the
 * first → the last). `current` −1 = not at any artwork yet: next → the first, previous → the last.
 * Returns −1 for an empty exhibition.
 */
export function stepArtworkIndex(current: number, count: number, dir: 1 | -1): number {
  if (count <= 0) return -1;
  if (current < 0 || current >= count) return dir === 1 ? 0 : count - 1;
  return (current + dir + count) % count;
}
