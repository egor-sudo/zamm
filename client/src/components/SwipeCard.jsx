import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import Cover, { Verified, summary } from './Cover.jsx';
import { usePrefs } from '../prefs.jsx';

const THRESHOLD = 110; // px a card must travel before it counts as a swipe

export function PriceChip({ pc, t }) {
  if (!pc) return null;
  const cls = pc.diff <= -5 ? 'good' : pc.diff >= 10 ? 'bad' : '';
  const text = Math.abs(pc.diff) < 5 ? t('price.avg', { area: pc.area }) : t(pc.diff < 0 ? 'price.below' : 'price.above', { n: Math.abs(pc.diff), area: pc.area });
  return <i className={'chip-price ' + cls}>{text}</i>;
}

const SwipeCard = forwardRef(function SwipeCard({ user, active, onSwipe, onOpen }, ref) {
  const { t, tag } = usePrefs();
  const drag = useRef(null);
  const [pos, setPos] = useState({ x: 0, y: 0, anim: false });
  const info = summary(user, t);

  // dir: 1 = like (right), -1 = pass (left), 0 = super-like (up)
  const fling = (dir) => {
    setPos((p) => (dir === 0
      ? { x: p.x, y: -(window.innerHeight + 200), anim: true }
      : { x: dir * (window.innerWidth + 200), y: p.y, anim: true }));
    setTimeout(() => onSwipe(dir === 0 ? 'super' : dir > 0 ? 'like' : 'pass'), 240);
  };
  useImperativeHandle(ref, () => ({ fling }));

  const down = (e) => {
    if (!active || e.button > 0) return;
    drag.current = { sx: e.clientX, sy: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    if (!drag.current) return;
    const x = e.clientX - drag.current.sx, y = e.clientY - drag.current.sy;
    if (Math.abs(x) + Math.abs(y) > 6) drag.current.moved = true;
    setPos({ x, y, anim: false });
  };
  const up = () => {
    if (!drag.current) return;
    const { moved } = drag.current;
    drag.current = null;
    if (!moved) return onOpen();
    if (Math.abs(pos.x) > THRESHOLD) fling(Math.sign(pos.x));
    else if (pos.y < -THRESHOLD && user.canSuper) fling(0);
    else setPos({ x: 0, y: 0, anim: true });
  };

  const pull = Math.max(-1, Math.min(1, pos.x / THRESHOLD));
  const lift = Math.abs(pos.x) < THRESHOLD ? Math.max(0, Math.min(1, -pos.y / THRESHOLD)) : 0;
  const l = user.listing;

  return (
    <article
      className={'card' + (active ? ' is-active' : '')}
      style={{
        transform: active ? `translate(${pos.x}px, ${pos.y}px) rotate(${pos.x / 18}deg)` : undefined,
        transition: pos.anim ? 'transform .28s ease' : 'none',
      }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
    >
      <Cover src={info.image} name={user.name} />
      <div className="stamp stamp-like" style={{ opacity: Math.max(0, pull) }}>{t('stamp.like')}</div>
      <div className="stamp stamp-pass" style={{ opacity: Math.max(0, -pull) }}>{t('stamp.pass')}</div>
      <div className="stamp stamp-super" style={{ opacity: user.canSuper ? lift : 0 }}>{t('stamp.super')}</div>

      <div className="card-top">
        {user.superLikedYou ? <span className="flag super">★ {t('card.superLikedYou')}</span>
          : user.likedYou ? <span className="flag">♥ {t('card.likedYou')}</span> : <span />}
        {user.score != null && <span className="fit">{t('card.fit', { n: user.score })}</span>}
      </div>

      <div className="card-info">
        <h2>{info.title} {user.role === 'seeker' && <Verified v={user.verified} t={t} />}</h2>
        <p className="card-line">{info.line}</p>
        <div className="card-foot">
          {user.role === 'host' && (
            <span className="who">
              <Cover src={user.photo} name={user.name} className="mini" />{info.who}<Verified v={user.verified} t={t} />
              {user.household?.length > 0 && <small>{t('card.plusFlatmates', { n: user.household.length })}</small>}
            </span>
          )}
          {user.role === 'seeker' && info.who && <span className="who">{info.who}</span>}
        </div>
        <div className="chips">
          {user.role === 'host' ? (
            <>
              {user.travel && <i>{t('travel.short', { n: user.travel.minutes, place: user.travel.place })}</i>}
              <PriceChip pc={user.priceCheck} t={t} />
              {l?.meldezettel && <i>{t('listing.meldezettelShort')}</i>}
            </>
          ) : (user.interests || []).slice(0, 3).map((c) => <i key={c}>{tag(c)}</i>)}
          {user.reviews?.count > 0 && <i>★ {user.reviews.avg} ({user.reviews.count})</i>}
        </div>
        {user.votes && (
          <div className="votes">
            {user.votes.map((v) => (
              <span key={v.id} className={'vote ' + (v.vote === 'pass' ? 'no' : v.vote ? 'yes' : '')} title={v.name}>
                <Cover src={v.photo} name={v.name} className="mini" />{v.vote === 'pass' ? '✕' : v.vote ? '✓' : '?'}
              </span>
            ))}
            <small>{t('votes.needed', { n: user.needed, total: user.votes.length + 1 })}</small>
          </div>
        )}
        <span className="more">{t('card.tap')}</span>
      </div>
    </article>
  );
});

export default SwipeCard;
