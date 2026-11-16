import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../App.jsx';
import { usePrefs } from '../prefs.jsx';
import SwipeCard from '../components/SwipeCard.jsx';
import ProfileDetail from '../components/ProfileDetail.jsx';
import Cover from '../components/Cover.jsx';
import { Choice, Field } from '../components/ProfileEditor.jsx';
import { CITIES } from '../options.js';

const KEY = (role) => 'zamm_filters_' + role;
const loadFilters = (role) => { try { return JSON.parse(localStorage.getItem(KEY(role))) || {}; } catch { return {}; } };
const saveFilters = (role, f) => { try { localStorage.setItem(KEY(role), JSON.stringify(f)); } catch { /* ignore */ } };

function FilterSheet({ role, value, onApply, onClose }) {
  const { t } = usePrefs();
  const [f, setF] = useState(value);
  const set = (patch) => setF({ ...f, ...patch });
  const yesNo = (k) => <Choice value={f[k] || ''} onChange={(v) => set({ [k]: v })} options={{ '': t('filter.any'), 1: t('common.yes') }} />;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form className="sheet filter-sheet" role="dialog" aria-modal="true" aria-label={t('filter.title')} onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); onApply(f); }}>
        <div className="sheet-body">
          <h2>{t('filter.title')}</h2>
          {role === 'seeker' ? (
            <>
              <div className="row">
                <Field label={t('filter.maxRent')}><input type="number" min="100" step="10" value={f.maxRent || ''} onChange={(e) => set({ maxRent: e.target.value })} placeholder="€" /></Field>
                <Field label={t('filter.minSize')}><input type="number" min="5" value={f.minSize || ''} onChange={(e) => set({ minSize: e.target.value })} placeholder="m²" /></Field>
              </div>
              <Field label={t('filter.availableBy')}><input type="date" value={f.availableBy || ''} onChange={(e) => set({ availableBy: e.target.value })} /></Field>
              <Field label={t('filter.meldezettel')}>{yesNo('meldezettel')}</Field>
            </>
          ) : (
            <>
              <div className="row">
                <Field label={t('filter.minBudget')}><input type="number" min="100" step="10" value={f.minBudget || ''} onChange={(e) => set({ minBudget: e.target.value })} placeholder="€" /></Field>
                <Field label={t('filter.moveBy')}><input type="date" value={f.moveBy || ''} onChange={(e) => set({ moveBy: e.target.value })} /></Field>
              </div>
              <Field label={t('basics.gender')}>
                <Choice value={f.gender || ''} onChange={(v) => set({ gender: v })} options={{ '': t('filter.any'), female: t('gender.female'), male: t('gender.male'), diverse: t('gender.diverse') }} />
              </Field>
            </>
          )}
          <Field label={t('filter.nonSmoker')}>{yesNo('nonSmoker')}</Field>
          <Field label={t('life.pets')}><Choice value={f.pets || ''} onChange={(v) => set({ pets: v })} options={{ '': t('filter.any'), yes: t('filter.petsYes'), no: t('filter.petsNo') }} /></Field>
          <Field label={t('filter.verified')}>{yesNo('verified')}</Field>
        </div>
        <div className="sheet-actions">
          <button type="button" className="btn ghost big" onClick={() => onApply({})}>{t('filter.reset')}</button>
          <button className="btn primary big">{t('filter.apply')}</button>
        </div>
      </form>
    </div>
  );
}

export default function Discover() {
  const { user, setUser } = useAuth();
  const { t, err } = usePrefs();
  const navigate = useNavigate();
  const [deck, setDeck] = useState(null);
  const [total, setTotal] = useState(0);
  const [city, setCity] = useState(user.city || 'all');
  const [filters, setFilters] = useState(() => loadFilters(user.role));
  const [showFilters, setShowFilters] = useState(false);
  const [detail, setDetail] = useState(null);
  const [match, setMatch] = useState(null);
  const [toast, setToast] = useState('');
  const [canUndo, setCanUndo] = useState(false);
  const [supers, setSupers] = useState(user.superLikesLeft ?? 0);
  const [error, setError] = useState('');
  const top = useRef(null);

  const activeFilters = Object.values(filters).filter(Boolean).length;
  const load = useCallback(() => {
    setDeck(null);
    setError('');
    const params = new URLSearchParams({ city, ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) });
    api('/deck?' + params).then((d) => { setDeck(d.cards); setTotal(d.total); setSupers(d.superLikesLeft); })
      .catch((e) => { setError(err(e.message)); setDeck([]); });
  }, [city, filters, err]);
  useEffect(load, [load]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // fetch the next batch when this one runs out
  useEffect(() => { if (deck && deck.length === 0 && total > 30) load(); }, [deck, total, load]);

  const swipe = async (action) => {
    const target = deck[0];
    setDeck((d) => d.slice(1));
    setTotal((n) => n - 1);
    setDetail(null);
    try {
      const res = await api('/swipes', { method: 'POST', body: { targetId: target.id, action } });
      setSupers(res.superLikesLeft);
      setUser((u) => ({ ...u, superLikesLeft: res.superLikesLeft }));
      setCanUndo(!res.match);
      if (res.match) setMatch({ id: res.match.id, user: target });
      else if (res.pending) setToast(t('votes.pending', { n: res.pending.likes, total: res.pending.needed }));
      else if (action === 'super') setToast(t('super.sent', { name: target.name }));
    } catch (e) {
      setError(err(e.message));
      setDeck((d) => [target, ...d]); // put the card back, e.g. when no super-likes are left
    }
  };

  const undo = async () => {
    try {
      const res = await api('/swipes/last', { method: 'DELETE' });
      if (res.user) setDeck((d) => [res.user, ...d.filter((u) => u.id !== res.user.id)]);
      setSupers(res.superLikesLeft);
    } catch (e) {
      setError(err(e.message));
    }
    setCanUndo(false);
  };

  // Arrow keys swipe the top card, arrow up = super-like.
  useEffect(() => {
    const key = (e) => {
      if (detail || match || showFilters || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') top.current?.fling(1);
      if (e.key === 'ArrowLeft') top.current?.fling(-1);
      if (e.key === 'ArrowUp' && supers > 0) { e.preventDefault(); top.current?.fling(0); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [detail, match, showFilters, supers]);

  const lookingFor = t(user.role === 'seeker' ? 'discover.rooms' : 'discover.flatmates');
  const cover = (u) => (u.role === 'host' ? u.listing?.photos?.[0] || u.photo : u.photo);

  return (
    <div className="discover">
      <div className="filter">
        <label htmlFor="city">{t('discover.show', { what: lookingFor })}</label>
        <select id="city" value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="all">{t('discover.allAustria')}</option>
          {CITIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button className={'btn small ' + (activeFilters ? 'primary' : 'ghost')} onClick={() => setShowFilters(true)}>
          {t('filter.button')}{activeFilters > 0 && ` · ${activeFilters}`}
        </button>
      </div>

      <div className="deck">
        {deck === null && <div className="deck-empty"><p>{t('common.loading')}</p></div>}
        {deck?.length === 0 && total <= 30 && (
          <div className="deck-empty">
            <h2>{error || t('discover.empty', { what: lookingFor })}</h2>
            <p>{activeFilters ? t('discover.emptyFilters') : city !== 'all' ? t('discover.emptyCity') : t('discover.emptyAll')}</p>
            {activeFilters > 0 ? <button className="btn primary" onClick={() => { setFilters({}); saveFilters(user.role, {}); }}>{t('filter.reset')}</button>
              : city !== 'all' ? <button className="btn primary" onClick={() => setCity('all')}>{t('discover.searchAll')}</button>
                : <button className="btn ghost" onClick={load}>{t('common.refresh')}</button>}
          </div>
        )}
        {deck?.slice(0, 2).reverse().map((u) => {
          const isTop = u.id === deck[0].id;
          return <SwipeCard key={u.id} user={{ ...u, canSuper: supers > 0 }} active={isTop} ref={isTop ? top : null} onSwipe={swipe} onOpen={() => setDetail(u)} />;
        })}
      </div>

      <div className="actions">
        <button className="round small" onClick={undo} disabled={!canUndo} aria-label={t('discover.undo')} title={t('discover.undo')}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
        </button>
        <button className="round pass" onClick={() => top.current?.fling(-1)} disabled={!deck?.length} aria-label={t('discover.pass')}>
          <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <button className="round super" onClick={() => top.current?.fling(0)} disabled={!deck?.length || supers <= 0} aria-label={t('discover.super', { n: supers })} title={t('discover.super', { n: supers })}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="m12 2.5 2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5L2.5 9.3l6.6-.8z" /></svg>
          <b className="super-count">{supers}</b>
        </button>
        <button className="round like" onClick={() => top.current?.fling(1)} disabled={!deck?.length} aria-label={t('discover.like')}>
          <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2.1 0 3.8 1.1 5.4 3.1 1.6-2 3.3-3.1 5.4-3.1 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21z" /></svg>
        </button>
        <button className="round small" onClick={() => deck?.[0] && setDetail(deck[0])} disabled={!deck?.length} aria-label={t('discover.details')} title={t('discover.details')}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 11v6M12 7h.01" /><circle cx="12" cy="12" r="9" /></svg>
        </button>
      </div>
      <p className="hint">{t('discover.hint')}</p>
      {error && deck?.length > 0 && <p className="error" role="alert">{error}</p>}
      {toast && <div className="toast" role="status">{toast}</div>}

      {showFilters && (
        <FilterSheet role={user.role} value={filters} onClose={() => setShowFilters(false)}
          onApply={(f) => { setFilters(f); saveFilters(user.role, f); setShowFilters(false); }} />
      )}

      {detail && (
        <ProfileDetail user={detail} onClose={() => setDetail(null)} actions={
          <>
            <button className="btn ghost big" onClick={() => { setDetail(null); top.current?.fling(-1); }}>{t('discover.pass')}</button>
            {supers > 0 && <button className="btn super big" onClick={() => { setDetail(null); top.current?.fling(0); }} aria-label={t('discover.super', { n: supers })}>★</button>}
            <button className="btn primary big" onClick={() => { setDetail(null); top.current?.fling(1); }}>{t('discover.like')}</button>
          </>
        } />
      )}

      {match && (
        <div className="match-overlay" role="dialog" aria-modal="true" aria-label={t('match.label')}>
          <p className="eyebrow">{t('match.eyebrow')}</p>
          <h2>Ihr passt zamm!</h2>
          <div className="match-faces">
            <Cover src={user.role === 'host' ? (user.wg?.listing?.photos?.[0] || user.listing?.photos?.[0] || user.photo) : user.photo} name={user.name} />
            <Cover src={cover(match.user)} name={match.user.name} />
          </div>
          <p>{t('match.text', { name: match.user.name })}</p>
          <button className="btn light big" onClick={() => navigate('/matches/' + match.id)}>{t('match.message')}</button>
          <button className="link light" onClick={() => setMatch(null)}>{t('match.keep')}</button>
        </div>
      )}
    </div>
  );
}
