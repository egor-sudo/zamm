import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../App.jsx';
import { PrefToggles, usePrefs } from '../prefs.jsx';

export default function Auth({ mode }) {
  const { signIn } = useAuth();
  const { t, err } = usePrefs();
  const isRegister = mode === 'register';
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'seeker', inviteCode: '' });
  const [joinWg, setJoinWg] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const send = async (body, path) => {
    setError('');
    setBusy(true);
    try {
      signIn(await api(path, { method: 'POST', body }));
    } catch (ex) {
      setError(err(ex.message));
      setBusy(false);
    }
  };
  const submit = (e) => {
    e.preventDefault();
    send(isRegister ? { ...form, inviteCode: joinWg ? form.inviteCode : '' } : form, isRegister ? '/auth/register' : '/auth/login');
  };
  const demo = (email, password = 'demo1234') => send({ email, password }, '/auth/login');

  return (
    <div className="auth">
      <div className="auth-top"><Link to="/" className="logo">zamm</Link><PrefToggles /></div>
      <form className="panel" onSubmit={submit}>
        <h1>{isRegister ? t('auth.registerTitle') : t('auth.loginTitle')}</h1>

        {isRegister && (
          <>
            {!joinWg && (
              <div className="role-pick" role="radiogroup" aria-label={t('auth.roleQ')}>
                <button type="button" role="radio" aria-checked={form.role === 'seeker'} className={form.role === 'seeker' ? 'on' : ''} onClick={() => setForm({ ...form, role: 'seeker' })}>
                  <b>{t('auth.seeker')}</b><span>{t('auth.seekerSub')}</span>
                </button>
                <button type="button" role="radio" aria-checked={form.role === 'host'} className={form.role === 'host' ? 'on' : ''} onClick={() => setForm({ ...form, role: 'host' })}>
                  <b>{t('auth.host')}</b><span>{t('auth.hostSub')}</span>
                </button>
              </div>
            )}
            <label className="check">
              <input type="checkbox" checked={joinWg} onChange={(e) => setJoinWg(e.target.checked)} />
              <span>{t('auth.joinWg')}</span>
            </label>
            {joinWg && (
              <label className="field"><span>{t('auth.inviteCode')}<small>{t('auth.inviteHint')}</small></span>
                <input value={form.inviteCode} onChange={set('inviteCode')} maxLength={8} placeholder="LENA24" required style={{ textTransform: 'uppercase' }} />
              </label>
            )}
            <label className="field"><span>{t('basics.name')}</span><input value={form.name} onChange={set('name')} maxLength={40} autoComplete="given-name" required /></label>
          </>
        )}
        <label className="field"><span>{t('auth.email')}</span><input type="email" value={form.email} onChange={set('email')} autoComplete="email" required /></label>
        <label className="field">
          <span>{t('auth.password')}{isRegister && <small>{t('auth.passwordHint')}</small>}</span>
          <input type="password" value={form.password} onChange={set('password')} minLength={isRegister ? 8 : undefined} autoComplete={isRegister ? 'new-password' : 'current-password'} required />
        </label>

        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary big" disabled={busy}>{isRegister ? t('auth.signup') : t('auth.login')}</button>

        <p className="switch">
          {isRegister ? <>{t('auth.already')} <Link to="/login">{t('auth.login')}</Link></> : <>{t('auth.new')} <Link to="/register">{t('auth.create')}</Link></>}
        </p>

        {!isRegister && (
          <div className="demo-login">
            <span>{t('auth.demo')}</span>
            <button type="button" className="btn ghost small" disabled={busy} onClick={() => demo('jonas@demo.zamm')}>Jonas · {t('auth.demoSeeker')}</button>
            <button type="button" className="btn ghost small" disabled={busy} onClick={() => demo('lena@demo.zamm')}>Lena · {t('auth.demoHost')}</button>
            <button type="button" className="btn ghost small" disabled={busy} onClick={() => demo('tom@demo.zamm')}>Tom · {t('auth.demoMate')}</button>
            <button type="button" className="btn ghost small" disabled={busy} onClick={() => demo('admin@zamm.at', 'admin1234')}>Admin</button>
          </div>
        )}
      </form>
    </div>
  );
}
