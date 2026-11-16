import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../App.jsx';
import { useLive } from '../live.js';
import { PrefToggles, usePrefs } from '../prefs.jsx';
import { Field, sectionsFor, useDraft } from '../components/ProfileEditor.jsx';
import ProfileDetail from '../components/ProfileDetail.jsx';
import Cover, { Verified } from '../components/Cover.jsx';

function WgPanel() {
  const { user, refresh } = useAuth();
  const { t, err } = usePrefs();
  const [wg, setWg] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const load = useCallback(() => api('/household').then(setWg).catch((e) => setError(err(e.message))), [err]);
  useEffect(() => { load(); }, [load]);
  useLive((e) => { if (e.type === 'household' || e.type === 'presence') load(); });

  const copy = async () => {
    try { await navigator.clipboard.writeText(wg.inviteCode); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* not allowed */ }
  };
  const newCode = async () => { await api('/household/code', { method: 'POST' }).catch(() => {}); load(); };
  const remove = async (m) => {
    const self = m.id === user.id;
    if (!window.confirm(self ? t('wg.leaveConfirm') : t('wg.removeConfirm', { name: m.name }))) return;
    try {
      await api('/household/members/' + m.id, { method: 'DELETE' });
      if (self) refresh(); else load();
    } catch (e) { setError(err(e.message)); }
  };

  if (!wg) return <p className="muted">{error || t('common.loading')}</p>;
  return (
    <div className="wg-panel">
      <p className="muted">{t('wg.intro')}</p>
      <div className="invite">
        <span>{t('wg.code')}</span>
        <code>{wg.inviteCode}</code>
        <button type="button" className="btn small ghost" onClick={copy}>{copied ? t('wg.copied') : t('wg.copy')}</button>
        {wg.isOwner && <button type="button" className="link" onClick={newCode}>{t('wg.newCode')}</button>}
      </div>
      <p className="muted small">{t('wg.howJoin')}</p>
      <h3>{t('wg.members', { n: wg.members.length })}</h3>
      <ul className="member-list">
        {wg.members.map((m) => (
          <li key={m.id}>
            <Cover src={m.photo} name={m.name} className="mini big" online={m.online} />
            <div><b>{m.name}{m.id === user.id && ` (${t('wg.you')})`} <Verified v={m.verified} t={t} /></b><span>{m.id === wg.owner.id ? t('wg.owner') : t('wg.flatmate')}</span></div>
            {m.id !== wg.owner.id && (wg.isOwner || m.id === user.id) && (
              <button type="button" className="link danger" onClick={() => remove(m)}>{m.id === user.id ? t('wg.leave') : t('wg.remove')}</button>
            )}
          </li>
        ))}
      </ul>
      <p className="notice">{t('wg.majority', { n: wg.needed, total: wg.members.length })}</p>
      {error && <p className="error">{error}</p>}
    </div>
  );
}

function VerifyPanel() {
  const { user, setUser } = useAuth();
  const { t, err } = usePrefs();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const start = async (e) => {
    e.preventDefault();
    setError('');
    try { setSent(await api('/verify/start', { method: 'POST', body: { email } })); } catch (ex) { setError(err(ex.message)); }
  };
  const confirm = async (e) => {
    e.preventDefault();
    setError('');
    try { setUser(await api('/verify/confirm', { method: 'POST', body: { code } })); setSent(null); } catch (ex) { setError(err(ex.message)); }
  };
  const remove = async () => setUser(await api('/verify', { method: 'DELETE' }));

  if (user.verified) {
    return (
      <div className="verify-done">
        <p className="verified-line"><Verified v={user.verified} t={t} /> {t('verify.done', { inst: user.verified.institution })}</p>
        <button type="button" className="link danger" onClick={remove}>{t('verify.remove')}</button>
      </div>
    );
  }
  return (
    <>
      <p className="muted">{t('verify.intro')}</p>
      {!sent ? (
        <form className="mini-form" onSubmit={start}>
          <Field label={t('verify.email')} hint={t('verify.emailHint')}>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="e12345678@student.tuwien.ac.at" required />
          </Field>
          {error && <p className="error">{error}</p>}
          <button className="btn primary">{t('verify.send')}</button>
        </form>
      ) : (
        <form className="mini-form" onSubmit={confirm}>
          <p>{t('verify.sent', { email: email, inst: sent.institution })}</p>
          {sent.devCode && <p className="notice">{t('verify.demo', { code: sent.devCode })}</p>}
          <Field label={t('verify.code')}><input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} required /></Field>
          {error && <p className="error">{error}</p>}
          <div className="wizard-nav">
            <button type="button" className="link" onClick={() => setSent(null)}>{t('common.back')}</button>
            <button className="btn primary">{t('verify.confirm')}</button>
          </div>
        </form>
      )}
    </>
  );
}

export default function Profile() {
  const { user, setUser, signOut } = useAuth();
  const { t, err } = usePrefs();
  const sections = sectionsFor(user);
  const tabs = [...sections, { id: 'verify', title: 'section.verify' }, ...(user.role === 'host' ? [{ id: 'wg', title: 'section.wg' }] : [])];
  const [draft, set] = useDraft(user);
  const [tab, setTab] = useState(sections[0].id);
  const [status, setStatus] = useState({ error: '', saved: false, busy: false });
  const [preview, setPreview] = useState(false);
  const section = sections.find((s) => s.id === tab);

  const save = async (e) => {
    e.preventDefault();
    setStatus({ error: '', saved: false, busy: true });
    try {
      const saved = await api('/me', { method: 'PUT', body: draft });
      if (saved.missing.length) {
        setStatus({ error: t('profile.missing', { list: saved.missing.map((m) => t('missing.' + m, { fallback: m })).join(', ') }), saved: false, busy: false });
        return;
      }
      setUser(saved);
      setStatus({ error: '', saved: true, busy: false });
    } catch (ex) {
      setStatus({ error: err(ex.message), saved: false, busy: false });
    }
  };

  const remove = async () => {
    if (!window.confirm(t('profile.deleteConfirm'))) return;
    try {
      await api('/me', { method: 'DELETE' });
      signOut();
    } catch (ex) {
      setStatus({ error: err(ex.message), saved: false, busy: false });
    }
  };

  const role = user.role === 'seeker' ? t('profile.roleSeeker') : user.householdOf ? t('profile.roleMember', { name: user.wg?.ownerName || '' }) : t('profile.roleHost');
  const previewUser = user.householdOf && user.wg ? { ...draft, listing: user.wg.listing, city: user.wg.city } : draft;

  return (
    <div className="profile">
      <div className="profile-head">
        <h1>{t('profile.title')}</h1>
        <button className="btn ghost small" onClick={() => setPreview(true)}>{t('profile.preview')}</button>
      </div>
      <p className="muted">{role} {t('profile.signedIn', { email: user.email })}</p>

      <div className="subtabs" role="tablist">
        {tabs.map((s) => (
          <button key={s.id} role="tab" aria-selected={tab === s.id} className={tab === s.id ? 'on' : ''} onClick={() => setTab(s.id)}>{t(s.title)}</button>
        ))}
      </div>

      {section ? (
        <form className="panel flat" onSubmit={save}>
          <section.C p={draft} user={user} set={(patch) => { set(patch); setStatus((s) => ({ ...s, saved: false })); }} onError={(m) => setStatus({ error: m, saved: false, busy: false })} />
          {status.error && <p className="error" role="alert">{status.error}</p>}
          <div className="wizard-nav">
            <span className="saved" role="status">{status.saved ? t('profile.saved') : ''}</span>
            <button className="btn primary" disabled={status.busy}>{t('profile.save')}</button>
          </div>
        </form>
      ) : (
        <div className="panel flat">{tab === 'wg' ? <WgPanel /> : <VerifyPanel />}</div>
      )}

      <div className="account">
        <button className="btn ghost" onClick={signOut}>{t('auth.logout')}</button>
        <PrefToggles />
        <button className="link danger" onClick={remove}>{t('profile.delete')}</button>
      </div>

      {preview && <ProfileDetail user={previewUser} preview onClose={() => setPreview(false)} />}
    </div>
  );
}
