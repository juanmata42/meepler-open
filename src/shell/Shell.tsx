// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
import { matchPath, Navigate, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { OpenSessionAlert } from '../features/play/OpenSessionAlert';
import { TourProvider } from '../features/tour/Tour';
import { useStore } from '../lib/store';
import { Button } from '../ui';
import { Logo } from '../ui';
import { ToastProvider } from '../ui/Toast';
import { t } from '../i18n';

const NAV = [
  { to: '/', label: t('Estantería'), icon: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M12 4v16M4 12h16" /></> },
  { to: '/jugar', label: t('Jugar'), icon: <><rect x="8" y="3" width="12" height="16" rx="3" /><path d="M5 7v11a3 3 0 0 0 3 3h8" /></> },
  { to: '/ludoteca', label: t('Ludoteca'), icon: <><rect x="4" y="4" width="4.5" height="16" rx="1.5" /><rect x="10" y="4" width="4.5" height="16" rx="1.5" /><path d="M16.5 5.5l3.5-.8 2 14-3.5.8z" /></> },
  { to: '/partidas', label: t('Partidas'), icon: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M9 9h.01M15 15h.01M15 9h.01M9 15h.01" /></> },
  { to: '/ajustes', label: t('Ajustes'), icon: <><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2.2" /><circle cx="8" cy="17" r="2.2" /></> },
];

/** Lo único que ve un invitado: mirar la ludoteca y las estanterías y votar. El servidor lo limita igual. */
const GUEST_NAV = new Set(['/', '/jugar', '/ludoteca']);
const GUEST_ROUTES = ['/', '/jugar', '/jugar/juntos/:id', '/ludoteca', '/ludoteca/:id'];

export function Shell() {
  const { limited, me, leaveGuest } = useStore();
  const { pathname } = useLocation();
  const allowed = !limited || GUEST_ROUTES.some((path) => matchPath(path, pathname)) && pathname !== '/ludoteca/revisar' && pathname !== '/ludoteca/dinero';
  return (
    <ToastProvider>
      <TourProvider>
      <div className="shell">
        <nav className="nav" aria-label={t('Principal')} data-tour="nav">
          <div className="nav-logo"><Logo /></div>
          {NAV.filter((item) => !limited || GUEST_NAV.has(item.to)).map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className="nav-item">
              <span className="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {item.icon}
                </svg>
              </span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <main className="page">
          {limited && (
            <div className="guest-bar" role="status">
              <span>{t('{name}, estás como invitado: puedes mirar y votar.', { name: me.name })}</span>
              <Button size="sm" variant="line" onClick={leaveGuest}>{t('Salir')}</Button>
            </div>
          )}
          {allowed ? <Outlet /> : <Navigate to="/" replace />}
        </main>
        <ScrollRestoration />
      </div>
      <OpenSessionAlert />
      </TourProvider>
    </ToastProvider>
  );
}
