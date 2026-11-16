import { useEffect, useState } from 'react';
import Cover, { Stars, Verified } from './Cover.jsx';
import { PriceChip } from './SwipeCard.jsx';
import { api } from '../api.js';
import { useAuth } from '../App.jsx';
import { usePrefs } from '../prefs.jsx';
import { QUIZ, REPORT_REASONS, ago, fmtDate } from '../options.js';

const Fact = ({ label, children }) => (children ? <div className="fact"><dt>{label}</dt><dd>{children}</dd></div> : null);

export function Reasons({ reasons, t, tag }) {
  if (!reasons?.length) return null;
  const text = (r) => t('why.' + r.k, {
    ...r, v: r.v && t(`${r.k === 'schedule' ? 'schedule' : 'social'}.${r.v}`),
    items: (r.items || []).map((x) => (r.k === 'languages' ? t('lang.' + x, { fallback: x }) : tag(x))).join(', '),
  });
  return (
    <ul className="reasons">
      {reasons.map((r, i) => <li key={i} className={r.good ? 'good' : 'bad'}><span aria-hidden="true">{r.good ? '✓' : '!'}</span>{text(r)}</li>)}
    </ul>
  );
}

function QuizCompare({ theirs, mine, name, t }) {
  const keys = QUIZ.filter((k) => theirs?.[k]);
  if (!keys.length) return null;
  return (
    <>
      <h3>{t('quiz.title')}</h3>
      <div className="quiz-compare">
        {keys.map((k) => (
          <div key={k} className="qc-row">
            <span className="qc-q">{t(`quiz.${k}.q`)}</span>
            <div className="qc-scale">
              <small>{t(`quiz.${k}.lo`)}</small>
              <div className="qc-track">
                {mine?.[k] && <i className="qc-dot me" style={{ left: `${(mine[k] - 1) * 25}%` }} title={t('quiz.you')} />}
                <i className="qc-dot them" style={{ left: `${(theirs[k] - 1) * 25}%` }} title={name} />
              </div>
              <small>{t(`quiz.${k}.hi`)}</small>
            </div>
          </div>
        ))}
        <p className="qc-legend"><i className="qc-dot them" /> {name} {mine && Object.keys(mine).length > 0 && <><i className="qc-dot me" /> {t('quiz.you')}</>}</p>
      </div>
    </>
  );
}

function ReviewForm({ user, t, err, onDone }) {
  const [stars, setStars] = useState(5);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try { onDone(await api(`/users/${user.id}/reviews`, { method: 'POST', body: { stars, text } })); } catch (ex) { setError(err(ex.message)); }
  };
  return (
    <form className="mini-form" onSubmit={submit}>
      <div className="star-pick" role="radiogroup" aria-label={t('reviews.stars')}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button type="button" key={i} role="radio" aria-checked={stars === i} className={i <= stars ? 'on' : ''} onClick={() => setStars(i)}>★</button>
        ))}
      </div>
      <textarea rows="2" maxLength={500} value={text} placeholder={t('reviews.placeholder')} onChange={(e) => setText(e.target.value)} />
      {error && <p className="error">{error}</p>}
      <button className="btn primary small">{t('reviews.send')}</button>
    </form>
  );
}

function ReportForm({ user, t, err, onDone }) {
  const [reason, setReason] = useState('scam');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try { await api('/reports', { method: 'POST', body: { targetId: user.id, reason, text } }); onDone(); } catch (ex) { setError(err(ex.message)); }
  };
  return (
    <form className="mini-form" onSubmit={submit}>
      <select value={reason} onChange={(e) => setReason(e.target.value)} aria-label={t('report.reason')}>
        {REPORT_REASONS.map((r) => <option key={r} value={r}>{t('report.' + r)}</option>)}
      </select>
      <textarea rows="2" maxLength={500} value={text} placeholder={t('report.placeholder')} onChange={(e) => setText(e.target.value)} />
      {error && <p className="error">{error}</p>}
      <button className="btn ghost small">{t('report.send')}</button>
    </form>
  );
}

// Full profile, shown as a sheet over the deck, the chat or the profile preview.
export default function ProfileDetail({ user: initial, onClose, actions, canReview = false, preview = false, startPanel = null }) {
  const { t, tag, err, locale } = usePrefs();
  const { user: me } = useAuth();
  const [user, setUser] = useState(initial);
  const [panel, setPanel] = useState(startPanel); // 'review' | 'report' | 'reported'

  useEffect(() => {
    const key = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  const l = user.listing, s = user.seeker, life = user.lifestyle || {};
  const photos = l?.photos?.length ? l.photos : [user.photo];
  const date = (iso) => (iso ? fmtDate(iso, locale) || t('date.now') : '');

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet" role="dialog" aria-modal="true" aria-label={t('detail.of', { name: user.name })} onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label={t('common.close')}>×</button>
        <div className="gallery">
          {photos.map((p, i) => <Cover key={i} src={p} name={user.name} />)}
        </div>

        <div className="sheet-body">
          {l ? (
            <>
              <h2>{l.title}</h2>
              <p className="lead">{[user.city, l.district].filter(Boolean).join(' · ')}</p>
              <dl className="facts">
                <Fact label={t('listing.rent')}>{l.rent && t('detail.rent', { n: l.rent })}</Fact>
                <Fact label={t('listing.size')}>{l.size && `${l.size} m²`}</Fact>
                <Fact label={t('listing.freeFrom')}>{date(l.availableFrom)}</Fact>
                <Fact label={t('listing.flatmates')}>{l.flatmates && t('detail.living', { n: l.flatmates })}</Fact>
                <Fact label={t('listing.meldezettel')}>{t(l.meldezettel ? 'common.yes' : 'common.no')}</Fact>
                <Fact label={t('detail.travel')}>{user.travel && t('travel.long', { n: user.travel.minutes, place: user.travel.place })}</Fact>
              </dl>
              {user.priceCheck && (
                <p className="price-line"><PriceChip pc={user.priceCheck} t={t} /> <small>{t('price.basis', { n: user.priceCheck.perM2, area: user.priceCheck.area })}</small></p>
              )}
              {l.description && <p>{l.description}</p>}
              {l.amenities?.length > 0 && <div className="chips dark">{l.amenities.map((a) => <i key={a}>{tag(a)}</i>)}</div>}
            </>
          ) : (
            <>
              <h2>{user.name}, {user.age} <Verified v={user.verified} t={t} /></h2>
              <p className="lead">{[user.occupation, user.city].filter(Boolean).join(' · ')}</p>
              <dl className="facts">
                <Fact label={t('search.budget')}>{s?.budgetMax && t('detail.budget', { n: s.budgetMax })}</Fact>
                <Fact label={t('search.moveIn')}>{date(s?.moveIn)}</Fact>
                <Fact label={t('search.stay')}>{s?.stay && t('stay.' + s.stay)}</Fact>
                <Fact label={t('search.districts')}>{s?.districts}</Fact>
              </dl>
            </>
          )}

          {!preview && user.reasons?.length > 0 && (
            <>
              <h3>{t('why.title', { n: user.score })}</h3>
              <Reasons reasons={user.reasons} t={t} tag={tag} />
            </>
          )}

          {l && (
            <>
              <h3>{t('detail.contact')}</h3>
              <div className="person">
                <Cover src={user.photo} name={user.name} className="mini big" online={preview ? undefined : user.online} />
                <div>
                  <b>{user.name}, {user.age} <Verified v={user.verified} t={t} /></b>
                  <span>{user.occupation}</span>
                  {!preview && <small className="muted">{user.online ? t('presence.online') : user.lastSeen ? t('presence.seen', { ago: ago(user.lastSeen, t) }) : ''}</small>}
                </div>
              </div>
              {user.household?.length > 0 && (
                <>
                  <h3>{t('detail.flatmates')}</h3>
                  <div className="housemates">
                    {user.household.map((m) => (
                      <div key={m.id} className="person small">
                        <Cover src={m.photo} name={m.name} className="mini big" />
                        <div><b>{m.name}, {m.age} <Verified v={m.verified} t={t} /></b><span>{m.occupation}</span></div>
                      </div>
                    ))}
                  </div>
                  <p className="muted small">{t('detail.majority', { n: Math.floor((user.household.length + 1) / 2) + 1, total: user.household.length + 1 })}</p>
                </>
              )}
            </>
          )}

          {user.bio && <><h3>{t('detail.about', { name: user.name })}</h3><p>{user.bio}</p></>}

          <h3>{t('detail.living')}</h3>
          <dl className="facts">
            <Fact label={t('life.tidy')}>{t('clean.' + life.cleanliness)}</Fact>
            <Fact label={t('life.rhythm')}>{life.schedule && t('schedule.' + life.schedule)}</Fact>
            <Fact label={t('life.home')}>{life.social && t('social.' + life.social)}</Fact>
            <Fact label={t('life.smoking')}>{t(life.smoker ? 'life.smoker' : 'life.nonSmoker')}</Fact>
            <Fact label={t('life.pets')}>{t(life.pets ? 'life.petsYes' : 'life.petsNo')}</Fact>
            <Fact label={t('basics.gender')}>{user.gender ? t('gender.' + user.gender) : ''}</Fact>
          </dl>

          <QuizCompare theirs={user.quiz} mine={!preview && me?.id !== user.id ? me?.quiz : null} name={user.name} t={t} />

          {user.languages?.length > 0 && <><h3>{t('life.languages')}</h3><div className="chips dark">{user.languages.map((a) => <i key={a}>{t('lang.' + a, { fallback: a })}</i>)}</div></>}
          {user.interests?.length > 0 && <><h3>{t('life.interests')}</h3><div className="chips dark">{user.interests.map((a) => <i key={a}>{tag(a)}</i>)}</div></>}

          {user.cv?.length > 0 && (
            <>
              <h3>{t('cv.title')}</h3>
              <ul className="cv">
                {user.cv.map((e, i) => (
                  <li key={i}><b>{e.title}</b><span>{e.place}</span><em>{[e.from, e.to === 'now' ? t('cv.now') : e.to].filter(Boolean).join(' – ')}</em></li>
                ))}
              </ul>
            </>
          )}

          {!preview && (
            <>
              <h3>{t('reviews.title')} {user.reviews?.count > 0 && <span className="review-avg"><Stars value={user.reviews.avg} /> {user.reviews.avg} · {t('reviews.count', { n: user.reviews.count })}</span>}</h3>
              {user.reviews?.count ? (
                <ul className="reviews">
                  {user.reviews.items.map((r) => (
                    <li key={r.id}>
                      <div className="review-head"><Cover src={r.author?.photo} name={r.author?.name || '?'} className="mini" /><b>{r.author?.name || t('reviews.deleted')}</b><Stars value={r.stars} size={12} /></div>
                      {r.text && <p>{r.text}</p>}
                    </li>
                  ))}
                </ul>
              ) : <p className="muted">{t('reviews.none')}</p>}

              <div className="sheet-links">
                {canReview && panel !== 'review' && <button className="link" onClick={() => setPanel('review')}>{t('reviews.write')}</button>}
                {panel !== 'report' && panel !== 'reported' && <button className="link danger" onClick={() => setPanel('report')}>{t('report.open', { name: user.name })}</button>}
              </div>
              {panel === 'review' && <ReviewForm user={user} t={t} err={err} onDone={(reviews) => { setUser({ ...user, reviews }); setPanel(null); }} />}
              {panel === 'report' && <ReportForm user={user} t={t} err={err} onDone={() => setPanel('reported')} />}
              {panel === 'reported' && <p className="notice">{t('report.thanks')}</p>}
            </>
          )}
        </div>
        {actions && <div className="sheet-actions">{actions}</div>}
      </section>
    </div>
  );
}
