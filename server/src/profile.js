// Validation of profile input, the public view of a user, and the compatibility score.
import { placeById } from './geo.js';

export const QUIZ_KEYS = ['dishes', 'guests', 'groceries', 'noise', 'cleaning', 'dinners', 'heating', 'parties', 'borrowing', 'wgtype'];

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const arr = (v, maxN, maxLen) =>
  Array.isArray(v)
    ? [...new Set(v.filter((x) => typeof x === 'string').map((x) => x.trim().slice(0, maxLen)).filter(Boolean))].slice(0, maxN)
    : [];
const num = (v, min, max) => {
  const n = Number(v);
  return v === '' || v === null || v === undefined || !Number.isFinite(n) ? null : Math.min(max, Math.max(min, Math.round(n)));
};
const oneOf = (v, options, fallback) => (options.includes(v) ? v : fallback);
const img = (v) =>
  typeof v === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length < 900_000 ? v : null;
const date = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');

export const emptyProfile = (role, isMember = false) => ({
  age: null, gender: '', city: '', photo: null, bio: '', occupation: '',
  languages: [], interests: [],
  lifestyle: { smoker: false, pets: false, cleanliness: 3, schedule: 'flex', social: 'balanced' },
  quiz: {},
  cv: [],
  seeker: role === 'seeker' ? { budgetMax: null, moveIn: '', stay: 'long', districts: '', commute: '' } : null,
  listing: role === 'host' && !isMember
    ? { title: '', rent: null, size: null, district: '', availableFrom: '', flatmates: null, description: '', amenities: [], photos: [], meldezettel: false }
    : null,
});

function cleanQuiz(q) {
  const out = {};
  for (const k of QUIZ_KEYS) {
    const v = num(q?.[k], 1, 5);
    if (v) out[k] = v;
  }
  return out;
}

// Takes untrusted input and returns only known fields, trimmed and range-checked.
// Images that are already stored (e.g. the seeded SVG illustrations) are kept as they are.
export function cleanProfile(input, user) {
  const b = input || {};
  const l = b.lifestyle || {};
  const keep = (v, old) => (v === old && old ? old : img(v));
  const out = {
    name: str(b.name, 40),
    age: num(b.age, 18, 99),
    gender: oneOf(b.gender, ['female', 'male', 'diverse', ''], ''),
    city: str(b.city, 40),
    photo: keep(b.photo, user?.photo),
    bio: str(b.bio, 600),
    occupation: str(b.occupation, 80),
    languages: arr(b.languages, 8, 30),
    interests: arr(b.interests, 12, 30),
    lifestyle: {
      smoker: !!l.smoker,
      pets: !!l.pets,
      cleanliness: num(l.cleanliness, 1, 5) ?? 3,
      schedule: oneOf(l.schedule, ['early', 'night', 'flex'], 'flex'),
      social: oneOf(l.social, ['quiet', 'balanced', 'party'], 'balanced'),
    },
    quiz: cleanQuiz(b.quiz),
    cv: Array.isArray(b.cv)
      ? b.cv.slice(0, 8).map((e) => ({
          title: str(e?.title, 80), place: str(e?.place, 80), from: str(e?.from, 10), to: str(e?.to, 10),
        })).filter((e) => e.title || e.place)
      : [],
    seeker: null,
    listing: null,
  };
  if (user?.role === 'seeker') {
    const s = b.seeker || {};
    out.seeker = {
      budgetMax: num(s.budgetMax, 100, 5000),
      moveIn: date(s.moveIn),
      stay: oneOf(s.stay, ['short', 'semester', 'long'], 'long'),
      districts: str(s.districts, 120),
      commute: placeById(s.commute) ? s.commute : '',
    };
  } else if (user?.role === 'host' && !user.householdOf) {
    const s = b.listing || {};
    const oldPhotos = user?.listing?.photos || [];
    out.listing = {
      title: str(s.title, 70),
      rent: num(s.rent, 100, 5000),
      size: num(s.size, 5, 100),
      district: str(s.district, 60),
      availableFrom: date(s.availableFrom),
      flatmates: num(s.flatmates, 1, 12),
      description: str(s.description, 900),
      amenities: arr(s.amenities, 12, 30),
      photos: (Array.isArray(s.photos) ? s.photos : []).slice(0, 4)
        .map((p) => (oldPhotos.includes(p) ? p : img(p))).filter(Boolean),
      meldezettel: !!s.meldezettel,
    };
  }
  return out;
}

// What is still missing before a profile may appear in other people's decks.
export function missingFields(u) {
  if (u.role === 'admin') return [];
  const miss = [];
  if (!u.name) miss.push('name');
  if (!u.age) miss.push('age');
  if (!u.city) miss.push('city');
  if (u.role === 'seeker' && !u.seeker?.budgetMax) miss.push('budget');
  if (u.role === 'host' && !u.householdOf) {
    if (!u.listing?.title) miss.push('listing title');
    if (!u.listing?.rent) miss.push('rent');
  }
  return miss;
}

// 0..1 similarity of two quiz answer sets, or null if they share fewer than 3 answers.
export function quizSimilarity(a = {}, b = {}) {
  const common = QUIZ_KEYS.filter((k) => a[k] && b[k]);
  if (common.length < 3) return null;
  return common.reduce((s, k) => s + 1 - Math.abs(a[k] - b[k]) / 4, 0) / common.length;
}

// Compatibility between a seeker and a host (the host object must carry the listing).
// Returns the score plus the reasons behind it, as codes the client translates.
export function score(a, b) {
  const seeker = a.role === 'seeker' ? a : b;
  const host = a.role === 'seeker' ? b : a;
  const reasons = [];
  const add = (good, k, extra = {}) => reasons.push({ good, k, ...extra });
  let s = 30; // a perfect fit adds up to about 80 points

  if (a.city && a.city === b.city) { s += 15; add(true, 'city', { city: a.city }); }
  const budget = seeker.seeker?.budgetMax, rent = host.listing?.rent;
  if (budget && rent) {
    if (rent <= budget) { s += 14; add(true, 'budget_ok', { n: budget - rent }); }
    else { s -= Math.min(22, Math.ceil((rent - budget) / 15)); add(false, 'budget_over', { n: rent - budget }); }
  }
  const la = a.lifestyle, lb = b.lifestyle;
  if (la && lb) {
    if (la.smoker === lb.smoker) { s += 5; add(true, la.smoker ? 'smoke_both' : 'smoke_none'); } else { s -= 8; add(false, 'smoke_diff'); }
    if (la.pets === lb.pets) s += 3; else { s -= 3; add(false, 'pets_diff'); }
    const dc = Math.abs(la.cleanliness - lb.cleanliness);
    s += 6 - 4 * dc;
    if (dc <= 1) add(true, 'clean_close'); else add(false, 'clean_far');
    if (la.schedule === lb.schedule || la.schedule === 'flex' || lb.schedule === 'flex') { s += 4; if (la.schedule === lb.schedule && la.schedule !== 'flex') add(true, 'schedule', { v: la.schedule }); }
    if (la.social === lb.social) { s += 5; add(true, 'social_same', { v: la.social }); }
    else if (la.social !== 'balanced' && lb.social !== 'balanced') { s -= 6; add(false, 'social_clash'); }
  }
  const shared = (x, y) => (x || []).filter((v) => (y || []).includes(v));
  const interests = shared(a.interests, b.interests);
  s += Math.min(12, interests.length * 4);
  if (interests.length) add(true, 'interests', { items: interests.slice(0, 4) });
  const langs = shared(a.languages, b.languages).filter((l) => l !== 'English' && l !== 'German');
  s += Math.min(6, shared(a.languages, b.languages).length * 2);
  if (langs.length) add(true, 'languages', { items: langs });
  const q = quizSimilarity(a.quiz, b.quiz);
  if (q !== null) {
    s += Math.round((q - 0.6) * 30);
    add(q >= 0.6, q >= 0.6 ? 'quiz_good' : 'quiz_bad', { n: Math.round(q * 100) });
  }
  // strongest reasons first: positives, then negatives
  reasons.sort((x, y) => y.good - x.good);
  return { score: Math.max(8, Math.min(99, Math.round(s))), reasons };
}

const HIDDEN = ['email', 'passwordHash', 'autoLike', 'greeting', 'verifyPending', 'banned', 'superLikes', 'inviteCode'];
const strip = (u) => Object.fromEntries(Object.entries(u).filter(([k]) => !HIDDEN.includes(k)));

export function publicUser(u) {
  return strip(u);
}

export function privateUser(u) {
  const out = strip(u);
  out.email = u.email;
  out.missing = missingFields(u);
  return out;
}
