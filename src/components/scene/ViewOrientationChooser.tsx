import { useTranslation } from "react-i18next";
import type { ViewOrientation } from "../../lib/viewOrientation";

/** A phone outline, upright or on its side — the picture on each choice button. */
export function PhoneIcon({ orientation, className }: { orientation: ViewOrientation; className?: string }) {
  const landscape = orientation === "landscape";
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
      {landscape ? (
        <>
          <rect x="2.5" y="6.5" width="19" height="11" rx="2" />
          <path d="M19 10.5v3" />
        </>
      ) : (
        <>
          <rect x="6.5" y="2.5" width="11" height="19" rx="2" />
          <path d="M10.5 19h3" />
        </>
      )}
    </svg>
  );
}

const CHOICES: { orientation: ViewOrientation; labelKey: string }[] = [
  { orientation: "landscape", labelKey: "viewOrientationLandscape" },
  { orientation: "portrait", labelKey: "viewOrientationPortrait" },
];

/**
 * Phones/tablets, first exhibition entry: "landscape or portrait?". The tap on a choice is also the user
 * gesture that fullscreen + the orientation lock need (see GallerySceneCanvas). Changeable later from the HUD
 * (OrientationToggleButton).
 */
export default function ViewOrientationChooser({ onChoose }: { onChoose: (orientation: ViewOrientation) => void }) {
  const { t } = useTranslation();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="view-orientation-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/60 p-6 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-2xl border border-brand-50/15 bg-brand-950/85 p-6 text-center text-brand-50 shadow-2xl">
        <h2 id="view-orientation-title" className="text-lg font-semibold">
          {t("viewOrientationTitle")}
        </h2>
        <p className="mt-1 text-sm text-brand-100/75">{t("viewOrientationHint")}</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {CHOICES.map(({ orientation, labelKey }) => (
            <button
              key={orientation}
              type="button"
              onClick={() => onChoose(orientation)}
              className="flex flex-col items-center gap-2 rounded-xl border border-brand-50/20 bg-brand-50/5 px-3 py-4 text-sm font-medium transition-colors hover:bg-brand-50/15 active:scale-95"
            >
              <PhoneIcon orientation={orientation} className="h-10 w-10" />
              {t(labelKey)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
