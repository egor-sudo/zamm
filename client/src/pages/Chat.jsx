import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useLive } from '../live.js';
import { usePrefs } from '../prefs.jsx';
import Cover, { Verified, summary } from '../components/Cover.jsx';
import ProfileDetail from '../components/ProfileDetail.jsx';
import { ago, fmtDay, fmtTime } from '../options.js';

function SlotPicker({ matchId, onClose, onChanged }) {
  const { t, err, locale } = usePrefs();
  const [slots, setSlots] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => api(`/matches/${matchId}/viewings`).then(setSlots).catch((e) => setError(err(e.message))), [matchId, err]);
  useEffect(() => { load(); }, [load]);
  useLive((e) => { if (e.type === 'viewings') load(); });

  const act = async (slot) => {
    setError('');
    try {
      await api(`/viewings/${slot.id}/book`, { method: slot.mine ? 'DELETE' : 'POST' });
      await load();
      onChanged();
    } catch (e) { setError(err(e.message)); }
  };

  const days = {};
  for (const s of slots || []) (days[fmtDay(s.start, locale)] ||= []).push(s);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet" role="dialog" aria-modal="true" aria-label={t('viewing.pick')} onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label={t('common.close')}>×</button>
        <div className="sheet-body">
          <h2>{t('viewing.pick')}</h2>
          <p className="muted">{t('viewing.pickHint')}</p>
          {!slots ? <p className="muted">{t('common.loading')}</p> : !slots.length ? <p className="notice">{t('viewing.noSlots')}</p> : (
            Object.entries(days).map(([day, list]) => (
              <div key={day} className="slot-day">
                <h3>{day}</h3>
                <div className="slot-grid">
                  {list.map((s) => (
                    <button key={s.id} className={'slot ' + (s.mine ? 'mine' : '')} onClick={() => act(s)} title={s.mine ? t('viewing.cancelMine') : t('viewing.book')}>
                      {fmtTime(s.start, locale)}<small>{s.mine ? t('viewing.yours') : t('viewing.minutes', { n: s.minutes })}</small>
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
          {error && <p className="error">{error}</p>}
        </div>
      </section>
    </div>
  );
}

export default function Chat() {
  const { id } = useParams();
  const { t, err, locale, lang } = usePrefs();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sheet, setSheet] = useState(null); // 'profile' | 'review' | 'slots'
  const [menu, setMenu] = useState(false);
  const end = useRef(null);
  const input = useRef(null);

  const load = useCallback(() =>
    api(`/matches/${id}/messages`).then(setData)
      .catch((e) => (e.status === 404 ? navigate('/matches', { replace: true }) : setError(err(e.message)))), [id, navigate, err]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 15000); // fallback if the live connection drops
    return () => clearInterval(timer);
  }, [load]);
  useLive((e) => {
    if (e.matchId === id && ['message', 'read'].includes(e.type)) load();
    if (e.type === 'unmatch' && e.matchId === id) navigate('/matches', { replace: true });
    if (e.type === 'presence' && data?.user.id === e.userId) setData((d) => ({ ...d, user: { ...d.user, online: e.online, lastSeen: e.lastSeen } }));
    if (e.type === 'connected') load();
  });

  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [data?.messages.length]);

  const send = async (e) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText('');
    setError('');
    try {
      const msg = await api(`/matches/${id}/messages`, { method: 'POST', body: { text: body } });
      setData((d) => (d.messages.some((x) => x.id === msg.id) ? d : { ...d, messages: [...d.messages, msg] }));
    } catch (ex) {
      setError(err(ex.message));
      setText(body);
    }
  };

  const unmatch = async () => {
    if (!window.confirm(t('chat.unmatchConfirm', { name: data.user.name }))) return;
    await api('/matches/' + id, { method: 'DELETE' }).catch(() => {});
    navigate('/matches', { replace: true });
  };

  if (!data) return <p className="muted center">{error || t('common.loading')}</p>;
  const { user: other, messages, myId, people, otherReadAt, side } = data;
  const info = summary(other, t);
  const lastMine = [...messages].reverse().find((m) => m.from === myId && !m.system);
  const iSent = messages.some((m) => m.from === myId);
  const templates = t(side === 'seeker' ? 'templates.seeker' : 'templates.host').split('|');
  const many = Object.keys(people).length > 2;

  const systemText = (m) => t('system.' + m.system, {
    name: people[m.from]?.name || '', when: `${fmtDay(m.start, locale)}, ${fmtTime(m.start, locale)}`,
  });

  return (
    <div className="chat">
      <header className="chat-head">
        <Link to="/matches" className="back" aria-label={t('chat.back')}>←</Link>
        <button className="chat-who" onClick={() => setSheet('profile')}>
          <Cover src={info.image} name={other.name} className="thumb" online={other.online} />
          <span>
            <b>{other.name} <Verified v={other.verified} t={t} /></b>
            <small>{other.online ? t('presence.online') : other.lastSeen ? t('presence.seen', { ago: ago(other.lastSeen, t) }) : other.role === 'host' ? info.title : info.line}</small>
          </span>
        </button>
        {side === 'seeker' && <button className="btn small primary" onClick={() => setSheet('slots')}>{t('viewing.button')}</button>}
        <div className="menu-wrap">
          <button className="btn small ghost" aria-haspopup="true" aria-expanded={menu} onClick={() => setMenu(!menu)} aria-label={t('chat.more')}>⋯</button>
          {menu && (
            <div className="menu" role="menu" onClick={() => setMenu(false)}>
              <button role="menuitem" onClick={() => setSheet('profile')}>{t('chat.viewProfile')}</button>
              <button role="menuitem" onClick={() => setSheet('review')}>{t('reviews.write')}</button>
              <button role="menuitem" className="danger" onClick={unmatch}>{t('chat.unmatch')}</button>
            </div>
          )}
        </div>
      </header>

      <div className="chat-log" aria-live="polite">
        <p className="chat-note">{t('chat.note', { name: other.name })}</p>
        {messages.map((m) => {
          if (m.system) return <p key={m.id} className="system-msg">{systemText(m)}</p>;
          const mine = m.from === myId;
          return (
            <div key={m.id} className={'msg ' + (mine ? 'mine' : 'theirs')}>
              {!mine && many && <span className="sender">{people[m.from]?.name}</span>}
              <div className="bubble">
                {m.text}
                <time>{fmtTime(m.at, locale)}</time>
              </div>
              {m.flagged && !mine && (
                <div className="scam-warning" role="alert">
                  <b>{t('scam.title')}</b> {t('scam.text')}
                </div>
              )}
              {m === lastMine && <span className="receipt">{otherReadAt >= m.at ? t('chat.read') : t('chat.sent')}</span>}
            </div>
          );
        })}
        <div ref={end} />
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      <div className="templates" aria-label={t('chat.templates')}>
        {(!iSent || messages.length < 4) && templates.map((x) => (
          <button key={x} type="button" onClick={() => { setText(x); input.current?.focus(); }}>{x}</button>
        ))}
      </div>
      <form className="chat-form" onSubmit={send}>
        <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('chat.placeholder', { name: other.name })} maxLength={1000} aria-label={t('chat.message')} autoFocus lang={lang} />
        <button className="btn primary" disabled={!text.trim()}>{t('chat.send')}</button>
      </form>

      {sheet === 'profile' && <ProfileDetail user={other} canReview onClose={() => setSheet(null)} />}
      {sheet === 'review' && <ProfileDetail user={other} canReview startPanel="review" onClose={() => setSheet(null)} />}
      {sheet === 'slots' && <SlotPicker matchId={id} onClose={() => setSheet(null)} onChanged={load} />}
    </div>
  );
}
