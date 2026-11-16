import { useEffect, useState } from 'react';
import { api, fileToDataUrl } from '../api.js';
import Cover from './Cover.jsx';
import { usePrefs } from '../prefs.jsx';
import { AMENITIES, CITIES, GENDER, INTERESTS, LANGUAGES, QUIZ, SCHEDULE, SOCIAL, STAY, choices } from '../options.js';

// ---- small form building blocks -------------------------------------------
export const Field = ({ label, hint, children }) => (
  <label className="field"><span>{label}{hint && <small>{hint}</small>}</span>{children}</label>
);

export function Choice({ value, onChange, options, label }) {
  return (
    <div className="choice" role="radiogroup" aria-label={label}>
      {Object.entries(options).map(([k, text]) => (
        <button type="button" key={k} role="radio" aria-checked={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{text}</button>
      ))}
    </div>
  );
}

function Tags({ value, onChange, options, max, label }) {
  const toggle = (o) => onChange(value.includes(o) ? value.filter((v) => v !== o) : value.length < max ? [...value, o] : value);
  return (
    <div className="tags">
      {options.map((o) => (
        <button type="button" key={o} aria-pressed={value.includes(o)} className={value.includes(o) ? 'on' : ''} onClick={() => toggle(o)}>{label(o)}</button>
      ))}
    </div>
  );
}

function PhotoInput({ value, onChange, name, onError }) {
  const { t, err } = usePrefs();
  const pick = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try { onChange(await fileToDataUrl(file)); } catch (ex) { onError(err(ex.message)); }
  };
  return (
    <div className="photo-input">
      <Cover src={value} name={name || '?'} />
      <label className="btn small">{value ? t('photo.change') : t('photo.add')}<input type="file" accept="image/*" hidden onChange={pick} /></label>
      {value && <button type="button" className="link" onClick={() => onChange(null)}>{t('photo.remove')}</button>}
    </div>
  );
}

let placesCache = null;
function usePlaces() {
  const [places, setPlaces] = useState(placesCache || []);
  useEffect(() => {
    if (placesCache) return;
    api('/places').then((p) => { placesCache = p; setPlaces(p); }).catch(() => {});
  }, []);
  return places;
}

// ---- sections ---------------------------------------------------------------
function Basics({ p, set, onError, user }) {
  const { t } = usePrefs();
  return (
    <>
      <Field label={t('basics.photo')}><PhotoInput value={p.photo} onChange={(v) => set({ photo: v })} name={p.name} onError={onError} /></Field>
      <div className="row">
        <Field label={t('basics.name')}><input value={p.name} maxLength={40} onChange={(e) => set({ name: e.target.value })} required /></Field>
        <Field label={t('basics.age')}><input type="number" min="18" max="99" value={p.age ?? ''} onChange={(e) => set({ age: e.target.value })} required /></Field>
      </div>
      {user.householdOf ? (
        <Field label={t('basics.city')}><input value={p.city} disabled /></Field>
      ) : (
        <Field label={t('basics.city')}>
          <select value={p.city} onChange={(e) => set({ city: e.target.value })} required>
            <option value="">{t('basics.chooseCity')}</option>
            {CITIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
      )}
      <Field label={t('basics.gender')}><Choice value={p.gender} onChange={(v) => set({ gender: v })} options={choices(t, 'gender', GENDER)} /></Field>
      <Field label={t('basics.occupation')} hint={t('basics.occupationHint')}><input value={p.occupation} maxLength={80} placeholder={t('basics.occupationPh')} onChange={(e) => set({ occupation: e.target.value })} /></Field>
      <Field label={t('basics.bio')} hint={`${p.bio.length}/600`}>
        <textarea rows="4" maxLength={600} value={p.bio} placeholder={t('basics.bioPh')} onChange={(e) => set({ bio: e.target.value })} />
      </Field>
    </>
  );
}

function Lifestyle({ p, set }) {
  const { t, tag } = usePrefs();
  const life = p.lifestyle;
  const setLife = (patch) => set({ lifestyle: { ...life, ...patch } });
  return (
    <>
      <Field label={t('life.tidyQ')} hint={t('clean.' + life.cleanliness)}>
        <input type="range" min="1" max="5" value={life.cleanliness} onChange={(e) => setLife({ cleanliness: Number(e.target.value) })} />
      </Field>
      <Field label={t('life.rhythm')}><Choice value={life.schedule} onChange={(v) => setLife({ schedule: v })} options={choices(t, 'schedule', SCHEDULE)} /></Field>
      <Field label={t('life.home')}><Choice value={life.social} onChange={(v) => setLife({ social: v })} options={choices(t, 'social', SOCIAL)} /></Field>
      <div className="row">
        <Field label={t('life.smoking')}><Choice value={String(life.smoker)} onChange={(v) => setLife({ smoker: v === 'true' })} options={{ false: t('life.nonSmoker'), true: t('life.smoker') }} /></Field>
        <Field label={t('life.pets')}><Choice value={String(life.pets)} onChange={(v) => setLife({ pets: v === 'true' })} options={{ false: t('life.petsNo'), true: t('life.petsYes') }} /></Field>
      </div>
      <Field label={t('life.languagesQ')}><Tags value={p.languages} onChange={(v) => set({ languages: v })} options={LANGUAGES} max={8} label={(x) => t('lang.' + x, { fallback: x })} /></Field>
      <Field label={t('life.interests')} hint={t('life.upTo', { n: 8 })}><Tags value={p.interests} onChange={(v) => set({ interests: v })} options={INTERESTS} max={8} label={tag} /></Field>
    </>
  );
}

function Quiz({ p, set }) {
  const { t } = usePrefs();
  const quiz = p.quiz || {};
  const answered = QUIZ.filter((k) => quiz[k]).length;
  return (
    <>
      <p className="muted">{t('quiz.intro')}</p>
      <p className="quiz-progress">{t('quiz.answered', { n: answered, total: QUIZ.length })}</p>
      {QUIZ.map((k, i) => (
        <fieldset className="quiz-q" key={k}>
          <legend>{i + 1}. {t(`quiz.${k}.q`)}</legend>
          <div className="likert">
            <small>{t(`quiz.${k}.lo`)}</small>
            {[1, 2, 3, 4, 5].map((v) => (
              <button type="button" key={v} aria-label={`${v}`} aria-pressed={quiz[k] === v} className={quiz[k] === v ? 'on' : ''}
                onClick={() => set({ quiz: { ...quiz, [k]: quiz[k] === v ? undefined : v } })} />
            ))}
            <small>{t(`quiz.${k}.hi`)}</small>
          </div>
        </fieldset>
      ))}
    </>
  );
}

function Cv({ p, set }) {
  const { t } = usePrefs();
  const update = (i, patch) => set({ cv: p.cv.map((e, j) => (j === i ? { ...e, ...patch } : e)) });
  return (
    <>
      <p className="muted">{t('cv.intro')}</p>
      {p.cv.map((e, i) => (
        <div className="cv-entry" key={i}>
          <div className="row">
            <Field label={t('cv.position')}><input value={e.title} maxLength={80} placeholder={t('cv.positionPh')} onChange={(ev) => update(i, { title: ev.target.value })} /></Field>
            <Field label={t('cv.where')}><input value={e.place} maxLength={80} placeholder="TU Wien" onChange={(ev) => update(i, { place: ev.target.value })} /></Field>
          </div>
          <div className="row">
            <Field label={t('cv.from')}><input value={e.from} maxLength={10} placeholder="2024" onChange={(ev) => update(i, { from: ev.target.value })} /></Field>
            <Field label={t('cv.to')}><input value={e.to} maxLength={10} placeholder={t('cv.nowPh')} onChange={(ev) => update(i, { to: ev.target.value })} /></Field>
          </div>
          <button type="button" className="link danger" onClick={() => set({ cv: p.cv.filter((_, j) => j !== i) })}>{t('cv.remove')}</button>
        </div>
      ))}
      {p.cv.length < 8 && (
        <button type="button" className="btn ghost" onClick={() => set({ cv: [...p.cv, { title: '', place: '', from: '', to: '' }] })}>{t('cv.add')}</button>
      )}
    </>
  );
}

function Search({ p, set }) {
  const { t } = usePrefs();
  const places = usePlaces();
  const s = p.seeker;
  const setS = (patch) => set({ seeker: { ...s, ...patch } });
  const local = places.filter((x) => x.city === p.city);
  return (
    <>
      <div className="row">
        <Field label={t('search.budgetQ')} hint={t('common.perMonthAll')}><input type="number" min="100" max="5000" step="10" value={s.budgetMax ?? ''} onChange={(e) => setS({ budgetMax: e.target.value })} required /></Field>
        <Field label={t('search.moveInQ')}><input type="date" value={s.moveIn} onChange={(e) => setS({ moveIn: e.target.value })} /></Field>
      </div>
      <Field label={t('search.stayQ')}><Choice value={s.stay} onChange={(v) => setS({ stay: v })} options={choices(t, 'stay', STAY)} /></Field>
      <Field label={t('search.districtsQ')}><input value={s.districts} maxLength={120} placeholder={t('search.districtsPh')} onChange={(e) => setS({ districts: e.target.value })} /></Field>
      <Field label={t('search.commute')} hint={t('search.commuteHint')}>
        <select value={s.commute || ''} onChange={(e) => setS({ commute: e.target.value })}>
          <option value="">{t('search.commuteNone')}</option>
          {(local.length ? local : places).map((x) => <option key={x.id} value={x.id}>{x.name}{local.length ? '' : ` (${x.city})`}</option>)}
        </select>
      </Field>
    </>
  );
}

function Listing({ p, set, onError }) {
  const { t, tag, err } = usePrefs();
  const l = p.listing;
  const setL = (patch) => set({ listing: { ...l, ...patch } });
  const addPhoto = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try { setL({ photos: [...l.photos, await fileToDataUrl(file)] }); } catch (ex) { onError(err(ex.message)); }
  };
  return (
    <>
      <Field label={t('listing.headline')}><input value={l.title} maxLength={70} placeholder={t('listing.headlinePh')} onChange={(e) => setL({ title: e.target.value })} required /></Field>
      <div className="row">
        <Field label={t('listing.rent')} hint={t('common.perMonthAll')}><input type="number" min="100" max="5000" step="10" value={l.rent ?? ''} onChange={(e) => setL({ rent: e.target.value })} required /></Field>
        <Field label={t('listing.size')} hint="m²"><input type="number" min="5" max="100" value={l.size ?? ''} onChange={(e) => setL({ size: e.target.value })} /></Field>
      </div>
      <div className="row">
        <Field label={t('listing.district')}><input value={l.district} maxLength={60} placeholder="1070 Neubau" onChange={(e) => setL({ district: e.target.value })} /></Field>
        <Field label={t('listing.freeFrom')}><input type="date" value={l.availableFrom} onChange={(e) => setL({ availableFrom: e.target.value })} /></Field>
      </div>
      <div className="row">
        <Field label={t('listing.flatmatesQ')}><input type="number" min="1" max="12" value={l.flatmates ?? ''} onChange={(e) => setL({ flatmates: e.target.value })} /></Field>
        <Field label={t('listing.meldezettel')} hint={t('listing.meldezettelHint')}>
          <Choice value={String(!!l.meldezettel)} onChange={(v) => setL({ meldezettel: v === 'true' })} options={{ true: t('common.yes'), false: t('common.no') }} />
        </Field>
      </div>
      <Field label={t('listing.photos')} hint={t('listing.photosHint')}>
        <div className="photo-grid">
          {l.photos.map((ph, i) => (
            <div className="photo-tile" key={i}>
              <img src={ph} alt="" />
              <button type="button" aria-label={t('photo.remove')} onClick={() => setL({ photos: l.photos.filter((_, j) => j !== i) })}>×</button>
            </div>
          ))}
          {l.photos.length < 4 && <label className="photo-tile add">+<input type="file" accept="image/*" hidden onChange={addPhoto} /></label>}
        </div>
      </Field>
      <Field label={t('listing.description')} hint={`${l.description.length}/900`}>
        <textarea rows="4" maxLength={900} value={l.description} onChange={(e) => setL({ description: e.target.value })} />
      </Field>
      <Field label={t('listing.amenities')}><Tags value={l.amenities} onChange={(v) => setL({ amenities: v })} options={AMENITIES} max={12} label={tag} /></Field>
    </>
  );
}

export function sectionsFor(user) {
  const list = [{ id: 'basics', title: 'section.basics', C: Basics }];
  if (user.role === 'seeker') list.push({ id: 'search', title: 'section.search', C: Search });
  else if (!user.householdOf) list.push({ id: 'listing', title: 'section.listing', C: Listing });
  list.push(
    { id: 'life', title: 'section.life', C: Lifestyle },
    { id: 'quiz', title: 'section.quiz', C: Quiz },
    { id: 'cv', title: 'section.cv', C: Cv },
  );
  return list;
}

// Holds a draft copy of the profile; the parent decides how sections are laid out.
export function useDraft(user) {
  const [draft, setDraft] = useState(() => structuredClone({ ...user, quiz: user.quiz || {} }));
  return [draft, (patch) => setDraft((d) => ({ ...d, ...patch }))];
}
