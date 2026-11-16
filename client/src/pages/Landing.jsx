import { Link } from 'react-router-dom';
import { PrefToggles, usePrefs } from '../prefs.jsx';

export default function Landing() {
  const { t } = usePrefs();
  const features = ['wg', 'casting', 'why', 'verified', 'scam', 'travel'];
  return (
    <div className="landing">
      <header className="landing-top">
        <span className="logo">zamm</span>
        <div className="landing-actions"><PrefToggles /><Link to="/login" className="btn ghost">{t('auth.login')}</Link></div>
      </header>

      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow">{t('landing.eyebrow')}</p>
          <h1>{t('landing.title')}</h1>
          <p className="hero-sub">{t('landing.sub')}</p>
          <div className="hero-cta">
            <Link to="/register" className="btn primary big">{t('landing.cta')}</Link>
            <Link to="/login" className="btn ghost big">{t('landing.haveAccount')}</Link>
          </div>
        </div>

        <div className="hero-stack" aria-hidden="true">
          <div className="demo-card c3" />
          <div className="demo-card c2" />
          <div className="demo-card c1">
            <span className="stamp stamp-like" style={{ opacity: 1 }}>{t('stamp.like')}</span>
            <div>
              <b>Sunny Altbau room, Neubau</b>
              <span>€540{t('card.perMonth')} · 18 m² · Wien</span>
            </div>
          </div>
        </div>
      </section>

      <section className="steps">
        {[1, 2, 3].map((n) => (
          <div key={n}><b>{n}</b><h3>{t(`landing.s${n}.t`)}</h3><p>{t(`landing.s${n}.p`)}</p></div>
        ))}
      </section>

      <section className="features">
        <h2>{t('landing.featuresTitle')}</h2>
        <div className="feature-grid">
          {features.map((f) => <div key={f}><h3>{t(`landing.f.${f}.t`)}</h3><p>{t(`landing.f.${f}.p`)}</p></div>)}
        </div>
      </section>

      <footer className="landing-foot">{t('landing.foot')}</footer>
    </div>
  );
}
