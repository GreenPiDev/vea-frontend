import { useEffect, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink } from "react-router-dom";
import AuthBar from "../auth/AuthBar";
import LanguageSwitcher from "../common/LanguageSwitcher";
import NotificationBell from "../notifications/NotificationBell";
import { useAuth } from "../../lib/auth/AuthContext";
import { CloseIcon, MenuIcon } from "./icons";

interface HeaderProps {
  /** Scrollable element to watch for show/hide + color transitions. Falls
   * back to `window` when omitted (e.g. a normal document-flow page). */
  scrollTargetRef?: RefObject<HTMLElement | null>;
  /** Light page: the bar is solid from the start (its transparent state is white text for dark pages). */
  solid?: boolean;
}

// The site's two ways in: walking the exhibitions, or browsing the works like a shop.
const NAV_LINKS = [
  { to: "/home", labelKey: "navExhibitions" },
  { to: "/artworks", labelKey: "navArtworks" },
];

const TOP_THRESHOLD = 8;
const DIRECTION_THRESHOLD = 4;

// Fixed, transparent-at-top header shared across screens. Hides on scroll
// down, slides back in on scroll up, and swaps from transparent to a solid
// "milky coffee" brand tone once the page has scrolled away from the top —
// mirrors the auto-hide nav pattern of most marketing sites.
export default function Header({ scrollTargetRef, solid = false }: HeaderProps) {
  const { t } = useTranslation();
  const [hidden, setHidden] = useState(false);
  const [atTop, setAtTop] = useState(true);
  // Mobile (< sm) only: the brand + language + auth links don't fit one row on a phone, so the links
  // move into a drop-down panel behind a menu button. The bell stays in the row.
  const [menuOpen, setMenuOpen] = useState(false);
  const { isAuthenticated } = useAuth();
  const lastYRef = useRef(0);

  useEffect(() => {
    const target: HTMLElement | Window = scrollTargetRef?.current ?? window;
    const getY = () => (target instanceof Window ? target.scrollY : target.scrollTop);

    lastYRef.current = getY();

    const onScroll = () => {
      const y = getY();
      const lastY = lastYRef.current;

      if (y <= TOP_THRESHOLD) {
        setAtTop(true);
        setHidden(false);
      } else {
        setAtTop(false);
        setMenuOpen(false);
        if (y > lastY + DIRECTION_THRESHOLD) setHidden(true);
        else if (y < lastY - DIRECTION_THRESHOLD) setHidden(false);
      }
      lastYRef.current = y;
    };

    target.addEventListener("scroll", onScroll, { passive: true });
    return () => target.removeEventListener("scroll", onScroll);
  }, [scrollTargetRef]);

  // An open menu panel is light, so the bar above it goes solid too.
  const transparent = atTop && !menuOpen && !solid;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 flex h-16 items-center justify-between gap-3 px-4 transition-all duration-300 sm:px-6 ${
        hidden ? "-translate-y-full" : "translate-y-0"
      } ${transparent ? "bg-transparent" : "bg-brand-200/90 shadow-sm backdrop-blur-md"}`}
    >
      <div className="flex min-w-0 items-center gap-8">
      <Link
        to="/home"
        className={`min-w-0 truncate text-base font-semibold tracking-wide transition-colors duration-300 sm:text-lg ${
          transparent ? "text-white" : "text-brand-900"
        }`}
      >
        {t("headerBrandTitle")}
      </Link>
      <nav className="hidden flex-shrink-0 items-center gap-6 sm:flex">
        {NAV_LINKS.map(({ to, labelKey }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `border-b-2 py-1 text-sm font-medium transition-colors duration-300 ${
                transparent ? "text-white hover:text-brand-200" : "text-brand-900 hover:text-brand-600"
              } ${isActive ? "border-current" : "border-transparent"}`
            }
          >
            {t(labelKey)}
          </NavLink>
        ))}
      </nav>
      </div>

      <div className="hidden flex-shrink-0 items-center gap-4 sm:flex">
        <LanguageSwitcher atTop={transparent} />
        <span className={transparent ? "text-white/30" : "text-brand-900/30"} aria-hidden="true">
          |
        </span>
        <AuthBar atTop={transparent} />
      </div>

      <div className="flex flex-shrink-0 items-center gap-1 sm:hidden">
        {isAuthenticated && <NotificationBell atTop={transparent} />}
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label={t(menuOpen ? "headerMenuClose" : "headerMenuOpen")}
          aria-expanded={menuOpen}
          className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-md transition-colors duration-300 ${
            transparent ? "text-white hover:bg-white/15" : "text-brand-900 hover:bg-brand-100"
          }`}
        >
          {menuOpen ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
        </button>
      </div>

      {/* Hidden with CSS rather than unmounted: AuthBar owns the login modal's state, and closing the
          menu when "Giriş Yap" is tapped must not take the modal down with it. */}
      <div
        className={`absolute inset-x-0 top-full border-t border-brand-300/60 bg-brand-50 px-3 py-2 shadow-lg sm:hidden ${
          menuOpen ? "block" : "hidden"
        }`}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("button, a")) setMenuOpen(false);
        }}
      >
        <nav className="border-b border-brand-200 pb-1">
          {NAV_LINKS.map(({ to, labelKey }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `block rounded-md px-3 py-3 text-base font-medium text-brand-900 hover:bg-brand-100 ${
                  isActive ? "bg-brand-100" : ""
                }`
              }
            >
              {t(labelKey)}
            </NavLink>
          ))}
        </nav>
        <div className="px-3 py-3">
          <LanguageSwitcher />
        </div>
        <div className="border-t border-brand-200 pt-1">
          <AuthBar variant="menu" />
        </div>
      </div>
    </header>
  );
}
