// Language (DE/EN) and colour theme, shared through context.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DICT } from './i18n.js';

const Ctx = createContext(null);
const load = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

export function PrefsProvider({ children }) {
  const [lang, setLang] = useState(() => load('zamm_lang', (navigator.language || 'de').startsWith('en') ? 'en' : 'de'));
  const [theme, setTheme] = useState(() => load('zamm_theme', window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#16130f' : '#f6f1e7');
  }, [theme]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const t = useCallback((key, vars = {}) => {
    const s = DICT[lang][key] ?? DICT.en[key];
    if (s === undefined) return vars.fallback ?? key;
    if (typeof s === 'function') return s(vars);
    return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
  }, [lang]);

  const value = useMemo(() => ({
    lang, theme, t,
    locale: lang === 'de' ? 'de-AT' : 'en-GB',
    setLang: (l) => { store('zamm_lang', l); setLang(l); },
    setTheme: (x) => { store('zamm_theme', x); setTheme(x); },
    err: (message) => DICT[lang]['err.' + message] ?? message, // server messages are English
    tag: (v) => t('tag.' + v, { fallback: v }),
  }), [lang, theme, t]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const usePrefs = () => useContext(Ctx);

export function PrefToggles() {
  const { lang, setLang, theme, setTheme, t } = usePrefs();
  return (
    <div className="pref-toggles">
      <div className="lang-switch" role="group" aria-label={t('prefs.language')}>
        {['de', 'en'].map((l) => (
          <button key={l} className={lang === l ? 'on' : ''} aria-pressed={lang === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>
        ))}
      </div>
      <button className="theme-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={t(theme === 'dark' ? 'prefs.light' : 'prefs.dark')} title={t(theme === 'dark' ? 'prefs.light' : 'prefs.dark')}>
        {theme === 'dark'
          ? <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
          : <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>}
      </button>
    </div>
  );
}
