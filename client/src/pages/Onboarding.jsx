import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../App.jsx';
import { PrefToggles, usePrefs } from '../prefs.jsx';
import { sectionsFor, useDraft } from '../components/ProfileEditor.jsx';

// First-time setup: the same sections as the profile page, one step at a time.
export default function Onboarding() {
  const { user, setUser, signOut } = useAuth();
  const { t, err } = usePrefs();
  const navigate = useNavigate();
  const sections = sectionsFor(user);
  const [draft, set] = useDraft(user);
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { C, title, id } = sections[step];
  const last = step === sections.length - 1;

  const next = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const saved = await api('/me', { method: 'PUT', body: draft }); // save after every step
      if (!last) {
        setStep(step + 1);
        window.scrollTo(0, 0);
      } else if (saved.missing.length) {
        setError(t('profile.missing', { list: saved.missing.map((m) => t('missing.' + m, { fallback: m })).join(', ') }));
      } else {
        setUser(saved);
        navigate('/discover');
      }
    } catch (ex) {
      setError(err(ex.message));
    }
    setBusy(false);
  };

  return (
    <div className="auth wide">
      <div className="auth-top"><span className="logo">zamm</span><PrefToggles /></div>
      <form className="panel" onSubmit={next}>
        <div className="progress" aria-hidden="true">{sections.map((s, i) => <i key={s.id} className={i <= step ? 'on' : ''} />)}</div>
        <p className="eyebrow">{t('onboarding.step', { n: step + 1, total: sections.length })}{(id === 'quiz' || id === 'cv') && ` · ${t('common.optional')}`}</p>
        <h1>{t(title)}</h1>
        {user.householdOf && step === 0 && <p className="notice">{t('onboarding.member', { name: user.wg?.ownerName || '' })}</p>}
        <C p={draft} set={set} onError={setError} user={user} />
        {error && <p className="error" role="alert">{error}</p>}
        <div className="wizard-nav">
          {step > 0 ? <button type="button" className="btn ghost" onClick={() => setStep(step - 1)}>{t('common.back')}</button> : <button type="button" className="link" onClick={signOut}>{t('auth.logout')}</button>}
          <button className="btn primary" disabled={busy}>{last ? t('onboarding.finish') : t('common.continue')}</button>
        </div>
      </form>
    </div>
  );
}
