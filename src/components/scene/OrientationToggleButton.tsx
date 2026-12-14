import { useState } from "react";
import { useTranslation } from "react-i18next";
import { isTouchPrimaryDevice } from "../../lib/navigationMode";
import { lockMobileOrientation } from "../../lib/mobileImmersive";
import { setViewOrientation, useViewOrientation, type ViewOrientation } from "../../lib/viewOrientation";
import { PhoneIcon } from "./ViewOrientationChooser";

/**
 * HUD button (phones/tablets only) that switches the exhibition between landscape and portrait — the visitor's
 * first-entry choice (ViewOrientationChooser) stays changeable. Shows the orientation it switches *to*.
 */
export default function OrientationToggleButton() {
  const { t } = useTranslation();
  const [touchDevice] = useState(isTouchPrimaryDevice);
  const current = useViewOrientation();
  if (!touchDevice || current === null) return null;

  const next: ViewOrientation = current === "landscape" ? "portrait" : "landscape";

  return (
    <button
      type="button"
      className="hud-button flex items-center gap-1.5"
      onClick={() => {
        setViewOrientation(next);
        // Inside the tap, so Android's fullscreen orientation lock follows the new choice.
        void lockMobileOrientation(next);
      }}
    >
      <PhoneIcon orientation={next} className="h-4 w-4" />
      {t(next === "portrait" ? "viewOrientationSwitchToPortrait" : "viewOrientationSwitchToLandscape")}
    </button>
  );
}
