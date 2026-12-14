import { useCallback, useEffect, useRef, useState } from "react";
import { AMBIENT_MUSIC_VOLUME, AMBIENT_TRACKS, nextTrackIndex, startTrackIndex } from "./ambientMusic";

/**
 * One <audio> element for the exhibition's background playlist. Nothing is downloaded until the visitor
 * presses play (browsers only allow audio after a user gesture anyway); each track streams as it plays.
 * Pauses while the tab/app is in the background and resumes on return; stops and releases the stream when
 * the scene unmounts (leaving the exhibition).
 */
export function useAmbientMusic() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const indexRef = useRef(0);
  const resumeOnVisibleRef = useRef(false);
  const [playing, setPlaying] = useState(false);

  const getAudio = useCallback(() => {
    if (audioRef.current) return audioRef.current;
    const audio = new Audio();
    audio.preload = "none";
    audio.volume = AMBIENT_MUSIC_VOLUME;
    indexRef.current = startTrackIndex(AMBIENT_TRACKS.length);
    audio.src = AMBIENT_TRACKS[indexRef.current].src;
    audio.addEventListener("play", () => setPlaying(true));
    audio.addEventListener("pause", () => setPlaying(false));
    audio.addEventListener("ended", () => {
      indexRef.current = nextTrackIndex(indexRef.current, AMBIENT_TRACKS.length);
      audio.src = AMBIENT_TRACKS[indexRef.current].src;
      void audio.play().catch(() => setPlaying(false));
    });
    audioRef.current = audio;
    return audio;
  }, []);

  const toggle = useCallback(() => {
    const audio = getAudio();
    if (audio.paused) void audio.play().catch(() => setPlaying(false));
    else audio.pause();
  }, [getAudio]);

  useEffect(() => {
    const onVisibility = () => {
      const audio = audioRef.current;
      if (!audio) return;
      if (document.hidden) {
        resumeOnVisibleRef.current = !audio.paused;
        audio.pause();
      } else if (resumeOnVisibleRef.current) {
        resumeOnVisibleRef.current = false;
        void audio.play().catch(() => setPlaying(false));
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
        audioRef.current = null;
      }
    };
  }, []);

  return { playing, toggle };
}
