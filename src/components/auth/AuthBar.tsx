import { Fragment, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../lib/auth/AuthContext';
import Login from './Login';
import NotificationBell from '../notifications/NotificationBell';

interface AuthBarProps {
  /** Mirrors Header's transparent-at-top vs. scrolled "milky coffee" state,
   * so the plain-text login link stays readable/consistent with the brand
   * title in both. */
  atTop?: boolean;
  /** "bar" (default): one row with "|" separators and the bell, for the desktop header. "menu": a vertical
   * list for Header's mobile menu panel — no bell (the mobile header shows it beside the menu button). */
  variant?: 'bar' | 'menu';
}

// Plain-text link matching "Giriş Yap"'s treatment (color mirrors Header's
// transparent-at-top vs. scrolled state, animated left-to-right underline
// on hover) — shared so Panel/Çıkış Yap don't each re-implement the
// underline-span markup.
function HeaderTextLink({
  atTop,
  onClick,
  children,
  block,
}: {
  atTop?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  block?: boolean;
}) {
  if (block) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="block w-full cursor-pointer rounded-md px-3 py-3 text-left text-base font-medium text-brand-900 hover:bg-brand-100"
      >
        {children}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative cursor-pointer text-sm font-medium transition-colors duration-300 ${
        atTop ? 'text-white hover:text-brand-200' : 'text-brand-900 hover:text-brand-600'
      }`}
    >
      {children}
      <span
        className={`absolute -bottom-0.5 left-0 h-px w-full origin-left scale-x-0 transition-transform duration-150 ease-out group-hover:scale-x-100 ${
          atTop ? 'bg-brand-200' : 'bg-brand-600'
        }`}
      />
    </button>
  );
}

// Auth control, rendered inside Header's fixed bar. Deliberately doesn't
// gate the rest of the app — exhibition browsing/viewing is public (GET
// /exhibitions has no guard on the backend), so login is opt-in via this
// button, not a full-screen wall. The "Panel" link routes to /dashboard,
// which picks the right panel per role itself (see pages/Dashboard.tsx) —
// this component doesn't need to know about roles. Email isn't shown here
// — it's PanelLayout's header that surfaces it, once the user is actually
// inside a panel; this row is just the entry points (bell/Panel/Çıkış Yap).
export default function AuthBar({ atTop, variant = 'bar' }: AuthBarProps) {
  const isMenu = variant === 'menu';
  const { t } = useTranslation();
  const { isAuthenticated, logout } = useAuth();
  const [showLogin, setShowLogin] = useState(false);
  const navigate = useNavigate();

  const items: React.ReactNode[] = isAuthenticated
    ? [
        ...(isMenu ? [] : [<NotificationBell key="bell" atTop={atTop} />]),
        <HeaderTextLink key="panel" atTop={atTop} block={isMenu} onClick={() => navigate('/dashboard')}>
          {t('panelOpen')}
        </HeaderTextLink>,
        <HeaderTextLink key="logout" atTop={atTop} block={isMenu} onClick={logout}>
          {t('authLogout')}
        </HeaderTextLink>,
      ]
    : [
        <HeaderTextLink key="login" atTop={atTop} block={isMenu} onClick={() => setShowLogin(true)}>
          {t('authBarLogin')}
        </HeaderTextLink>,
      ];

  return (
    <>
      {isMenu ? (
        <div className="flex flex-col">{items}</div>
      ) : (
        <div className="flex items-center gap-4">
          {items.map((item, i) => (
            <Fragment key={i}>
              {i > 0 && <span className={atTop ? 'text-white/30' : 'text-brand-900/30'}>|</span>}
              {item}
            </Fragment>
          ))}
        </div>
      )}

      {showLogin &&
        createPortal(
          // Rendered via a portal (not inline here) because Header — this
          // component's parent — always has an active CSS `transform` (its
          // scroll show/hide animation), which makes it the containing
          // block for any `position: fixed` descendant. Left inline, this
          // overlay would be trapped inside Header's small box instead of
          // covering/centering on the whole viewport.
          <div
            className="fixed inset-0 z-50 overflow-y-auto bg-black/40"
            onClick={() => setShowLogin(false)}
          >
            {/* min-h-full + outer scroll: centred when it fits, scrollable from the top when it doesn't
                (the sign-up form on a phone). */}
            <div className="flex min-h-full items-center justify-center px-4 py-6">
              <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
                <Login onSuccess={() => setShowLogin(false)} />
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
