import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../App.jsx';
import { useLive } from '../live.js';
import { usePrefs } from '../prefs.jsx';
import Cover from '../components/Cover.jsx';
import { Field } from '../components/ProfileEditor.jsx';
import { fmtDay, fmtTime } from '../options.js';

// local date (not UTC), so 'today' is right after midnight in Austria too
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// Host: create viewing slots and see who booked them. Seeker: your booked viewings.
export default function Viewings() {
  const { user } = useAuth();
  const { t, err, locale } = usePrefs();
  const [list, setList] = useState(null);
  const [form, setForm] = useState({ date: today(), from: '17:00', to: '19:00', minutes: 30 });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const isHost = user.role === 'host';

  const load = useCallback(() => api('/viewings').then(setList).catch((e) => setError(err(e.message))), [err]);
  useEffect(() => { load(); }, [load]);
  useLive((e) => { if (e.type === 'viewings') load(); });

  const create = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const [y, mo, d] = form.date.split('-').map(Number);
    const at = (hm) => { const [h, m] = hm.split(':').map(Number); return new Date(y, mo - 1, d, h, m).getTime(); };
    const starts = [];
    for (let s = at(form.from); s + form.minutes * 60_000 <= at(form.to); s += form.minutes * 60_000) starts.push(s);
    if (!starts.length) return setError(t('viewing.rangeError'));
    try {
      const created = await api('/viewings', { method: 'POST', body: { starts, minutes: Number(form.minutes) } });
      setNotice(t('viewing.created', { n: created.length }));
      load();
    } catch (ex) { setError(err(ex.message)); }
  };

  const remove = async (s) => {
    if (s.bookedBy && !window.confirm(t('viewing.deleteBooked', { name: s.bookedBy.name }))) return;
    await api('/viewings/' + s.id, { method: 'DELETE' }).catch((ex) => setError(err(ex.message)));
    load();
  };
  const cancel = async (s) => {
    await api(`/viewings/${s.id}/book`, { method: 'DELETE' }).catch((ex) => setError(err(ex.message)));
    load();
  };

  const days = {};
  for (const s of list || []) (days[fmtDay(s.start, locale)] ||= []).push(s);
  const booked = (list || []).filter((s) => s.bookedBy).length;

  return (
    <div className="viewings">
      <h1>{t('nav.viewings')}</h1>
      <p className="muted">{isHost ? t('viewing.hostIntro') : t('viewing.seekerIntro')}</p>

      {isHost && (
        <form className="panel flat slot-form" onSubmit={create}>
          <h3>{t('viewing.newTitle')}</h3>
          <div className="row">
            <Field label={t('viewing.date')}><input type="date" min={today()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required /></Field>
            <Field label={t('viewing.from')}><input type="time" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} required /></Field>
            <Field label={t('viewing.to')}><input type="time" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} required /></Field>
            <Field label={t('viewing.length')}>
              <select value={form.minutes} onChange={(e) => setForm({ ...form, minutes: Number(e.target.value) })}>
                {[15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{t('viewing.minutes', { n: m })}</option>)}
              </select>
            </Field>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          {notice && <p className="notice" role="status">{notice}</p>}
          <button className="btn primary">{t('viewing.create')}</button>
        </form>
      )}
      {!isHost && error && <p className="error">{error}</p>}

      {!list ? <p className="muted">{t('common.loading')}</p> : !list.length ? (
        <div className="empty small">
          <p>{isHost ? t('viewing.noneHost') : t('viewing.noneSeeker')}</p>
          {!isHost && <Link to="/matches" className="btn primary">{t('nav.matches')}</Link>}
        </div>
      ) : (
        <>
          {isHost && <p className="muted">{t('viewing.summary', { n: list.length, b: booked })}</p>}
          {Object.entries(days).map(([day, slots]) => (
            <section key={day} className="slot-day">
              <h3>{day}</h3>
              <ul className="slot-list">
                {slots.map((s) => (
                  <li key={s.id} className={s.bookedBy ? 'booked' : ''}>
                    <time>{fmtTime(s.start, locale)}</time>
                    {isHost ? (
                      s.bookedBy ? (
                        <Link to={'/matches/' + s.matchId} className="slot-who"><Cover src={s.bookedBy.photo} name={s.bookedBy.name} className="mini" />{s.bookedBy.name}, {s.bookedBy.age}</Link>
                      ) : <span className="muted">{t('viewing.free')}</span>
                    ) : (
                      <Link to={'/matches/' + s.matchId} className="slot-who">
                        <Cover src={s.listing?.photo} name={s.host?.name || '?'} className="mini" />
                        <span><b>{s.listing?.title}</b><small>{[s.listing?.city, s.listing?.district].filter(Boolean).join(' · ')}</small></span>
                      </Link>
                    )}
                    <span className="muted small">{t('viewing.minutes', { n: s.minutes })}</span>
                    {isHost
                      ? <button className="link danger" onClick={() => remove(s)}>{t('common.delete')}</button>
                      : <button className="link danger" onClick={() => cancel(s)}>{t('viewing.cancel')}</button>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
