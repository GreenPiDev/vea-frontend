/**
 * For searching text already in the browser: lower case, with I, İ, ı and i
 * treated as one letter, so "ışık" finds "Işık" and "IŞIK" in either UI
 * language. (Server-side lists: vea-api's searchSpellings.)
 */
export function foldForSearch(text: string): string {
  return text.trim().replace(/[Iİı]/g, 'i').toLowerCase();
}
