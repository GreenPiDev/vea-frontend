import { useTranslation } from "react-i18next";
import { useAmbientMusic } from "../../lib/useAmbientMusic";
import {
  PauseIcon,
  PlayIcon,
  SkipBackIcon,
  SkipForwardIcon,
  VolumeIcon,
  VolumeMutedIcon,
} from "../layout/icons";
import { ActionBarButton } from "./ExhibitionActionBar";

// Owns the music player itself, so the music lives exactly as long as these buttons: mounted with the
// exhibition scene (inside ExhibitionActionBar, which only hides itself), stopped when the visitor leaves.
export default function MusicControls() {
  const { t } = useTranslation();
  const { playing, muted, toggle, next, previous, toggleMute } = useAmbientMusic();
  return (
    <>
      <ActionBarButton label={t("musicPreviousTrack")} onClick={previous}>
        <SkipBackIcon className="h-4 w-4" />
      </ActionBarButton>
      <ActionBarButton label={t(playing ? "musicPause" : "musicPlay")} active={playing} onClick={toggle}>
        {playing ? <PauseIcon className="h-5 w-5" /> : <PlayIcon className="h-5 w-5" />}
      </ActionBarButton>
      <ActionBarButton label={t("musicNextTrack")} onClick={next}>
        <SkipForwardIcon className="h-4 w-4" />
      </ActionBarButton>
      <ActionBarButton label={t(muted ? "musicUnmute" : "musicMute")} active={muted} onClick={toggleMute}>
        {muted ? <VolumeMutedIcon className="h-5 w-5" /> : <VolumeIcon className="h-5 w-5" />}
      </ActionBarButton>
    </>
  );
}
