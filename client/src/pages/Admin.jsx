import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../App.jsx';
import { PrefToggles, usePrefs } from '../prefs.jsx';
import Cover from '../components/Cover.jsx';
import ProfileDetail from '../components/ProfileDetail.jsx';
import { ago } from '../options.js';

const Stat = ({ label, value, sub }) => <div className="stat"><span>{label}</span><b>{value}</b>{sub && <small>{sub}</small>}</div>;

function Bars({ days, t, locale }) {
  const max = Math.max(1, ...days.map((d) => Math.max(d.matches, d.signups)));
  return (
    <figure className="bars" aria-label={t('admin.chart')}>
      <div className="bars-plot">
        {days.map((d) => (
          <div key={d.day} className="bar-col" title={`${d.day}: ${d.signups} ${t('admin.signups')}, ${d.matches} ${t('admin.matches')}`}>
            <i className="bar a" style={{ height: `${(d.signups / max) * 100}%` }} />
            <i className="bar b" style={{ height: `${(d.matches / max) * 100}%` }} />
            <small>{new Date(d.day).toLocaleDateString(locale, { day: 'numeric', month: 'numeric' })}</small>
          </div>
        ))}
      </div>
      <figcaption><i className="key a" /> {t('admin.signups')} <i className="key b" /> {t('admin.matches')}</figcaption>
    </figure>
  );
}

export default function Admin() {
  const { signOut } = useAuth();
  const { t, err, locale } = usePrefs();
  const [stats, setStats] = useState(null);
  const [reports, setReports] = useState([]);
  const [flagged, setFlagged] = useState([]);
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('overview');
  const [error, setError] = useState('');
  const [profile, setProfile] = useState(null);

  const load = useCallback(async () => {
    try {
      const [s, r, f] = await Promise.all([api('/admin/stats'), api('/admin/reports'), api('/admin/flagged')]);
      setStats(s); setReports(r); setFlagged(f);
    } catch (e) { setError(err(e.message)); }
  }, [err]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const timer = setTimeout(() => api('/admin/users?q=' + encodeURIComponent(q)).then(setUsers).catch(() => {}), 250);
    return () => clearTimeout(timer);
  }, [q]);

  const resolve = async (r, action) => {
    if (action === 'ban' && !window.confirm(t('admin.banConfirm', { name: r.target?.name }))) return;
    await api('/admin/reports/' + r.id, { method: 'POST', body: { action } });
    load();
  };
  const ban = async (u) => {
    const updated = await api(`/admin/users/${u.id}/ban`, { method: 'POST', body: { banned: !u.banned } });
    setUsers((list) => list.map((x) => (x.id === u.id ? updated : x)));
    load();
  };

  const open = reports.filter((r) => r.status === 'open');
  const showProfile = async (id) => {
    try { setProfile(await api('/users/' + id)); } catch (e) { setError(err(e.message)); }
  };

  return (
    <div className="shell">
      <header className="topbar">
        <span className="logo">zamm <small className="admin-tag">admin</small></span>
        <nav className="tabs admin-tabs">
          {['overview', 'reports', 'users'].map((x) => (
            <button key={x} className={tab === x ? 'active' : ''} onClick={() => setTab(x)}>
              {t('admin.tab.' + x)}{x === 'reports' && open.length > 0 && <b className="badge">{open.length}</b>}
            </button>
          ))}
        </nav>
        <div className="admin-right"><PrefToggles /><button className="btn ghost small" onClick={signOut}>{t('auth.logout')}</button></div>
      </header>
      <main className="page wide admin">
        {error && <p className="error">{error}</p>}
        {!stats ? <p className="muted">{t('common.loading')}</p> : tab === 'overview' ? (
          <>
            <h1>{t('admin.title')}</h1>
            <div className="stats">
              <Stat label={t('admin.users')} value={stats.users.total} sub={t('admin.usersSub', { s: stats.users.seekers, h: stats.users.hosts })} />
              <Stat label={t('admin.online')} value={stats.users.online} />
              <Stat label={t('admin.verified')} value={stats.users.verified} sub={`${Math.round((stats.users.verified / Math.max(1, stats.users.total)) * 100)} %`} />
              <Stat label={t('admin.matches')} value={stats.matches} />
              <Stat label={t('admin.messages')} value={stats.messages} />
              <Stat label={t('admin.likeRate')} value={`${stats.swipes.likeRate} %`} sub={t('admin.swipesSub', { n: stats.swipes.total, s: stats.swipes.supers })} />
              <Stat label={t('admin.viewings')} value={stats.viewings} />
              <Stat label={t('admin.flagged')} value={stats.flagged} />
              <Stat label={t('admin.openReports')} value={stats.openReports} />
              <Stat label={t('admin.banned')} value={stats.users.banned} />
            </div>
            <div className="admin-grid">
              <section className="panel flat">
                <h3>{t('admin.last14')}</h3>
                <Bars days={stats.days} t={t} locale={locale} />
              </section>
              <section className="panel flat">
                <h3>{t('admin.cities')}</h3>
                <ul className="city-bars">
                  {stats.cities.map((c) => (
                    <li key={c.city}><span>{c.city}</span><i style={{ width: `${(c.count / stats.cities[0].count) * 100}%` }} /><b>{c.count}</b></li>
                  ))}
                </ul>
              </section>
            </div>
            <section className="panel flat">
              <h3>{t('admin.flaggedTitle')}</h3>
              {!flagged.length ? <p className="muted">{t('admin.none')}</p> : (
                <ul className="flagged">
                  {flagged.map((m) => <li key={m.id}><b>{m.from?.name || '?'}</b> <small className="muted">{m.from?.email} · {ago(m.at, t)}</small><p>{m.text}</p></li>)}
                </ul>
              )}
            </section>
          </>
        ) : tab === 'reports' ? (
          <>
            <h1>{t('admin.tab.reports')}</h1>
            {!reports.length ? <p className="muted">{t('admin.none')}</p> : (
              <ul className="report-list">
                {reports.map((r) => (
                  <li key={r.id} className={r.status}>
                    <div className="report-head">
                      <Cover src={r.target?.photo} name={r.target?.name || '?'} className="mini big" />
                      <div>
                        <b>{r.target?.name || t('reviews.deleted')}</b> <small className="muted">{r.target?.email} · {t('admin.reportsCount', { n: r.target?.reports || 0 })}</small>
                        <span>{t('report.' + r.reason)} · {t('admin.by', { name: r.from?.name || '?' })} · {ago(r.at, t)}</span>
                      </div>
                      <span className={'status ' + r.status}>{t('admin.status.' + r.status)}</span>
                    </div>
                    {r.text && <p>{r.text}</p>}
                    {(() => {
                      const msgs = flagged.filter((m) => m.from?.id === r.target?.id).slice(0, 3);
                      return msgs.length > 0 && (
                        <div className="report-flagged">
                          <small>{t('admin.theirFlagged')}</small>
                          {msgs.map((m) => <p key={m.id}>„{m.text}“</p>)}
                        </div>
                      );
                    })()}
                    <div className="report-actions">
                      {r.target && <button className="btn ghost small" onClick={() => showProfile(r.target.id)}>{t('admin.viewProfile')}</button>}
                      {r.status === 'open' && (
                        <>
                          <button className="btn ghost small" onClick={() => resolve(r, 'dismiss')}>{t('admin.dismiss')}</button>
                          <button className="btn primary small" onClick={() => resolve(r, 'ban')}>{t('admin.ban')}</button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <>
            <h1>{t('admin.tab.users')}</h1>
            <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('admin.search')} aria-label={t('admin.search')} />
            <table className="user-table">
              <thead><tr><th>{t('admin.name')}</th><th>{t('admin.role')}</th><th>{t('basics.city')}</th><th>{t('admin.tab.reports')}</th><th /></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className={u.banned ? 'banned' : ''}>
                    <td><span className="cell-user"><Cover src={u.photo} name={u.name} className="mini" /><span><b>{u.name}</b><small>{u.email}</small></span></span></td>
                    <td>{t('admin.roles.' + u.role)}</td>
                    <td>{u.city}</td>
                    <td>{u.reports || ''}</td>
                    <td><button className={'btn small ' + (u.banned ? 'ghost' : 'primary')} onClick={() => ban(u)}>{u.banned ? t('admin.unban') : t('admin.ban')}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </main>
      {profile && <ProfileDetail user={profile} preview onClose={() => setProfile(null)} />}
    </div>
  );
}
