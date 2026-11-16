// Picture with a coloured fallback when a profile has no photo yet.
const PALETTE = [['#e9c46a', '#d8572a'], ['#84a98c', '#2f5d50'], ['#cdb4db', '#6d597a'], ['#8ecae6', '#1d5c7a'], ['#f4a261', '#b23a48']];

export default function Cover({ src, name = '?', className = '', online }) {
  const pic = src
    ? <img className={'cover ' + className} src={src} alt="" draggable="false" />
    : (() => {
        const [a, b] = PALETTE[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % PALETTE.length];
        return <div className={'cover cover-empty ' + className} style={{ background: `linear-gradient(160deg, ${a}, ${b})` }}><span>{name.slice(0, 1).toUpperCase()}</span></div>;
      })();
  if (online === undefined) return pic;
  return <span className="presence-wrap">{pic}{online && <i className="presence" aria-hidden="true" />}</span>;
}

export const Verified = ({ v, t }) => (v ? (
  <span className="verified" title={t('verify.badge', { inst: v.institution })} aria-label={t('verify.badge', { inst: v.institution })}>
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="m12 1 2.6 2.2 3.4-.4.9 3.3 3 1.7-1.3 3.2 1.3 3.2-3 1.7-.9 3.3-3.4-.4L12 23l-2.6-2.2-3.4.4-.9-3.3-3-1.7L3.4 13 2.1 9.8l3-1.7.9-3.3 3.4.4z" /><path d="m7.5 12.2 3 3 6-6.2" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
  </span>
) : null);

export const Stars = ({ value, size = 14 }) => (
  <span className="stars" aria-label={`${value} / 5`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <svg key={i} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path fill={i <= Math.round(value) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z" /></svg>
    ))}
  </span>
);

// The text shown on a swipe card and in lists depends on who is being shown:
// a host is presented through their room, a seeker through themselves.
export function summary(u, t) {
  if (u.role === 'host') {
    const l = u.listing || {};
    return {
      image: l.photos?.[0] || u.photo,
      title: l.title || t('card.room', { name: u.name }),
      line: [l.rent && `€${l.rent}${t('card.perMonth')}`, l.size && `${l.size} m²`, [u.city, l.district].filter(Boolean).join(' · ')].filter(Boolean).join('  ·  '),
      who: `${u.name}, ${u.age}`,
    };
  }
  return {
    image: u.photo,
    title: `${u.name}, ${u.age}`,
    line: [u.occupation, u.city].filter(Boolean).join('  ·  '),
    who: u.seeker?.budgetMax ? t('card.budget', { n: u.seeker.budgetMax }) : '',
  };
}
