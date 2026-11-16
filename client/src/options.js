// Stored values are English; labels come from the dictionary (see i18n.js).
export const CITIES = ['Wien', 'Graz', 'Linz', 'Salzburg', 'Innsbruck', 'Klagenfurt', 'St. Pölten', 'Leoben', 'Dornbirn'];

export const LANGUAGES = ['German', 'English', 'Italian', 'French', 'Spanish', 'Turkish', 'Croatian', 'Serbian', 'Hungarian', 'Russian', 'Ukrainian', 'Arabic', 'Hindi'];

export const INTERESTS = [
  'Cooking', 'Baking', 'Coffee', 'Music', 'Film', 'Art', 'Photography', 'Gaming', 'Board games', 'Tech',
  'Hiking', 'Skiing', 'Bouldering', 'Cycling', 'Running', 'Football', 'Yoga', 'Travel', 'Plants', 'Dogs',
];

export const AMENITIES = [
  'Furnished', 'Balcony', 'Garden', 'Washing machine', 'Dishwasher', 'Elevator', 'Bike storage', 'Near U-Bahn', 'Internet included',
];

export const SCHEDULE = ['early', 'night', 'flex'];
export const SOCIAL = ['quiet', 'balanced', 'party'];
export const STAY = ['short', 'semester', 'long'];
export const GENDER = ['female', 'male', 'diverse', ''];
export const QUIZ = ['dishes', 'guests', 'groceries', 'noise', 'cleaning', 'dinners', 'heating', 'parties', 'borrowing', 'wgtype'];
export const REPORT_REASONS = ['fake', 'scam', 'offensive', 'other'];

// options object for <Choice>: { value: label }
export const choices = (t, prefix, values) => Object.fromEntries(values.map((v) => [v, t(`${prefix}.${v || 'none'}`)]));

export const fmtDate = (iso, locale) => {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  return d <= new Date() ? null : d.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
};
export const fmtDay = (ts, locale) => new Date(ts).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
export const fmtTime = (ts, locale) => new Date(ts).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });

export function ago(ts, t) {
  if (!ts) return '';
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return t('time.now');
  if (m < 60) return t('time.min', { n: m });
  if (m < 60 * 24) return t('time.h', { n: Math.round(m / 60) });
  return t('time.d', { n: Math.round(m / 1440) });
}
