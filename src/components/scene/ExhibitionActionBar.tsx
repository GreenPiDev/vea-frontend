import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import Tooltip from "../layout/Tooltip";

/**
 * Bottom-centre toolbar of the public exhibition scene. Holds the visitor's action buttons (music for now;
 * more to come) — add a new action as another <ActionBarButton> child in App.tsx, not a new floating
 * control. Hidden with CSS rather than unmounted, so state owned above it (e.g. the music) keeps going.
 */
export default function ExhibitionActionBar({ hidden, children }: { hidden?: boolean; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div
      role="toolbar"
      aria-label={t("exhibitionActionBarLabel")}
      aria-hidden={hidden || undefined}
      style={{ bottom: "max(1rem, env(safe-area-inset-bottom))" }}
      className={`fixed left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-brand-50/15 bg-brand-950/60 p-1.5 shadow-lg backdrop-blur-md transition-opacity duration-200 ${
        hidden ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {children}
    </div>
  );
}

export function ActionBarButton({
  label,
  active,
  onClick,
  children,
}: {
  /** Accessible name + the hover tooltip above the button. */
  label: string;
  /** Pressed/on state (e.g. music playing). */
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip label={label} placement="top">
      <button
        type="button"
        aria-label={label}
        aria-pressed={active}
        // Keep keyboard focus off the bar after a click: Space/Enter are the scene's interact keys.
        onMouseDown={(e) => e.preventDefault()}
        onClick={onClick}
        className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors active:scale-95 ${
          active ? "bg-brand-100 text-brand-950" : "text-brand-50 hover:bg-brand-50/15"
        }`}
      >
        {children}
      </button>
    </Tooltip>
  );
}

/** Thin vertical rule between groups of actions. */
export function ActionBarDivider() {
  return <span aria-hidden="true" className="mx-1 h-6 w-px bg-brand-50/20" />;
}
