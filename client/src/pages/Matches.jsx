import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useLive } from '../live.js';
import { usePrefs } from '../prefs.jsx';
import Cover, { Verified, summary } from '../components/Cover.jsx';
import { ago } from '../options.js';

export default function Matches() {
  const { t, err } = usePrefs();
  const [list, setList] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => api('/matches').then(setList).catch((e) => setError(err(e.message))), [err]);
  useEffect(() => {
    load();
    const timer = setInterval(load, 20000); // fallback if the live connection drops
    return () => clearInterval(timer);
  }, [load]);
  useLive((e) => {
    if (['message', 'match', 'unmatch', 'read'].includes(e.type)) load();
    if (e.type === 'presence') setList((l) => l?.map((m) => (m.user.id === e.userId ? { ...m, user: { ...m.user, online: e.online, lastSeen: e.lastSeen } } : m)));
  });

  if (error && !list) return <p className="error">{error}</p>;
  if (!list) return <p className="muted center">{t('common.loading')}</p>;
  if (!list.length) {
    return (
      <div className="empty">
        <h1>{t('matches.emptyTitle')}</h1>
        <p>{t('matches.emptyText')}</p>
        <Link to="/discover" className="btn primary">{t('matches.start')}</Link>
      </div>
    );
  }

  const preview = (m) => {
    const msg = m.lastMessage;
    if (!msg) return t('matches.new');
    if (msg.system) return t('system.' + msg.system + '.short');
    return msg.text;
  };

  return (
    <div className="matches">
      <h1>{t('nav.matches')}</h1>
      <ul className="match-list">
        {list.map((m) => {
          const info = summary(m.user, t);
          return (
            <li key={m.id}>
              <Link to={'/matches/' + m.id} className={m.unread || m.isNew ? 'unread' : ''}>
                <Cover src={info.image} name={m.user.name} className="thumb" online={m.user.online} />
                <div className="match-text">
                  <b>{m.super && <span className="star" title={t('matches.super')}>★ </span>}{m.user.name}<Verified v={m.user.verified} t={t} />{m.user.role === 'host' && <span> · {info.title}</span>}</b>
                  <span>{preview(m)}</span>
                </div>
                <div className="match-meta">
                  <time>{ago(m.lastMessage?.at || m.createdAt, t)}</time>
                  {m.unread > 0 ? <b className="badge">{m.unread}</b> : m.isNew ? <b className="badge">{t('matches.newBadge')}</b> : null}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
