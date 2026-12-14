import { useTranslation } from "react-i18next";
import { useAmbientMusic } from "../../lib/useAmbientMusic";
import { PauseIcon, PlayIcon } from "../layout/icons";
import { ActionBarButton } from "./ExhibitionActionBar";

// Owns the music player itself, so the music lives exactly as long as this button: mounted with the
// exhibition scene (inside ExhibitionActionBar, which only hides itself), stopped when the visitor leaves.
export default function MusicToggleButton() {
  const { t } = useTranslation();
  const { playing, toggle } = useAmbientMusic();
  return (
    <ActionBarButton label={t(playing ? "musicPause" : "musicPlay")} active={playing} onClick={toggle}>
      {playing ? <PauseIcon className="h-5 w-5" /> : <PlayIcon className="h-5 w-5" />}
    </ActionBarButton>
  );
}
