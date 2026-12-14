// Exhibition background music: royalty-free (CC0 / public-domain) classical piano recordings served from
// public/music/ — sources and licences in public/music/CREDITS.md. Played as one continuous playlist,
// starting at a random track so return visitors don't always hear the same piece first.

export interface AmbientTrack {
  id: string;
  src: string;
}

export const AMBIENT_TRACKS: readonly AmbientTrack[] = [
  { id: "chopin-nocturne-op9-no2", src: "/music/chopin-nocturne-op9-no2.mp3" },
  { id: "bach-goldberg-aria", src: "/music/bach-goldberg-aria.mp3" },
  { id: "schumann-traumerei", src: "/music/schumann-traumerei.mp3" },
  { id: "beethoven-pathetique-adagio", src: "/music/beethoven-pathetique-adagio.mp3" },
];

/** Background level: music under the visit, not over it. */
export const AMBIENT_MUSIC_VOLUME = 0.45;

/** Track after `current`, wrapping round to the first. */
export function nextTrackIndex(current: number, count: number): number {
  if (count <= 0) return 0;
  return (current + 1) % count;
}

/** Track before `current`, wrapping round to the last. */
export function previousTrackIndex(current: number, count: number): number {
  if (count <= 0) return 0;
  return (current - 1 + count) % count;
}

/** "Previous" restarts the current track once it has played this long (seconds), like most players. */
export const RESTART_THRESHOLD_S = 3;

/** Index of the first track to play, from a random value in [0, 1). */
export function startTrackIndex(count: number, random: number = Math.random()): number {
  if (count <= 0) return 0;
  return Math.min(count - 1, Math.max(0, Math.floor(random * count)));
}
