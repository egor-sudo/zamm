import { useCallback, useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { useLive } from '../live.js';
import { PrefToggles, usePrefs } from '../prefs.jsx';

export const Icon = ({ d, size = 22 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export default function Layout({ children }) {
  const { t } = usePrefs();
  const [unread, setUnread] = useState(0);
  const location = useLocation();

  const load = useCallback(() => {
    api('/matches').then((list) => setUnread(list.filter((m) => m.unread || m.isNew).length)).catch(() => {});
  }, []);
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000); // fallback if the live connection drops
    return () => clearInterval(timer);
  }, [load, location.pathname]);
  useLive((e) => { if (['message', 'match', 'unmatch', 'read', 'connected'].includes(e.type)) load(); });

  return (
    <div className="shell">
      <header className="topbar">
        <NavLink to="/discover" className="logo">zamm</NavLink>
        <nav className="tabs" aria-label={t('nav.main')}>
          <NavLink to="/discover"><Icon d="M4 5h11a2 2 0 0 1 2 2v12H6a2 2 0 0 1-2-2zM17 8l3 1-2.5 10.5" /><span>{t('nav.discover')}</span></NavLink>
          <NavLink to="/matches">
            <Icon d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /><span>{t('nav.matches')}</span>
            {unread > 0 && <b className="badge">{unread}</b>}
          </NavLink>
          <NavLink to="/viewings"><Icon d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" /><span>{t('nav.viewings')}</span></NavLink>
          <NavLink to="/profile"><Icon d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" /><span>{t('nav.profile')}</span></NavLink>
        </nav>
        <PrefToggles />
      </header>
      <main className="page">{children}</main>
    </div>
  );
}
