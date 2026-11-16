// Pure functions: validation, scoring, scam detection, travel time, university domains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanProfile, missingFields, quizSimilarity, score } from '../src/profile.js';
import { looksLikeScam } from '../src/scam.js';
import { locate, travelMinutes } from '../src/geo.js';
import { institutionFor } from '../src/verify.js';

const base = (role, extra = {}) => ({
  role, city: 'Wien', languages: ['German'], interests: ['Cooking', 'Hiking'], quiz: {},
  lifestyle: { smoker: false, pets: false, cleanliness: 4, schedule: 'flex', social: 'balanced' }, ...extra,
});

test('cleanProfile drops unknown fields, clamps numbers and rejects unsafe images', () => {
  const out = cleanProfile({
    name: '  Anna  ', age: 7, photo: 'javascript:alert(1)', isAdmin: true, banned: false,
    lifestyle: { cleanliness: 42, schedule: 'whenever' }, quiz: { dishes: 9, nonsense: 3 },
    seeker: { budgetMax: 999999, commute: 'not-a-place' },
  }, { role: 'seeker' });
  assert.equal(out.name, 'Anna');
  assert.equal(out.age, 18);
  assert.equal(out.photo, null);
  assert.equal(out.isAdmin, undefined);
  assert.equal(out.lifestyle.cleanliness, 5);
  assert.equal(out.lifestyle.schedule, 'flex');
  assert.deepEqual(out.quiz, { dishes: 5 });
  assert.equal(out.seeker.budgetMax, 5000);
  assert.equal(out.seeker.commute, '');
  assert.equal(out.listing, null);
});

test('flatmates of a WG have no listing of their own', () => {
  const out = cleanProfile({ name: 'Tom', listing: { title: 'mine', rent: 300 } }, { role: 'host', householdOf: 'owner-id' });
  assert.equal(out.listing, null);
  assert.deepEqual(missingFields({ role: 'host', householdOf: 'x', name: 'Tom', age: 25, city: 'Wien' }), []);
});

test('missingFields lists what blocks a profile from the deck', () => {
  assert.deepEqual(missingFields({ role: 'seeker', name: 'A' }), ['age', 'city', 'budget']);
  assert.deepEqual(missingFields({ role: 'host', name: 'A', age: 30, city: 'Graz', listing: {} }), ['listing title', 'rent']);
  assert.deepEqual(missingFields({ role: 'admin' }), []);
});

test('score rewards affordable rent and explains why', () => {
  const seeker = base('seeker', { seeker: { budgetMax: 600 } });
  const cheap = base('host', { listing: { rent: 500 } });
  const pricey = base('host', { listing: { rent: 800 } });
  const a = score(seeker, cheap), b = score(seeker, pricey);
  assert.ok(a.score > b.score, `${a.score} should be > ${b.score}`);
  assert.ok(a.reasons.some((r) => r.k === 'budget_ok' && r.good));
  assert.ok(b.reasons.some((r) => r.k === 'budget_over' && !r.good && r.n === 200));
  assert.ok(a.reasons.some((r) => r.k === 'interests' && r.items.includes('Hiking')));
});

test('score is the same from both sides and stays between 8 and 99', () => {
  const s = base('seeker', { seeker: { budgetMax: 600 } }), h = base('host', { listing: { rent: 450 } });
  assert.equal(score(s, h).score, score(h, s).score);
  const clash = base('host', { city: 'Graz', listing: { rent: 2000 }, interests: [], lifestyle: { smoker: true, pets: true, cleanliness: 1, schedule: 'night', social: 'party' } });
  const quiet = base('seeker', { seeker: { budgetMax: 300 }, lifestyle: { smoker: false, pets: false, cleanliness: 5, schedule: 'early', social: 'quiet' } });
  const r = score(quiet, clash);
  assert.ok(r.score >= 8 && r.score <= 99);
  assert.ok(r.reasons.every((x) => typeof x.k === 'string'));
  assert.ok(r.reasons.findIndex((x) => !x.good) >= r.reasons.filter((x) => x.good).length, 'positives come first');
});

test('quiz similarity needs three shared answers and changes the score', () => {
  assert.equal(quizSimilarity({ dishes: 1, guests: 1 }, { dishes: 1, guests: 1 }), null);
  assert.equal(quizSimilarity({ dishes: 1, guests: 1, noise: 1 }, { dishes: 1, guests: 1, noise: 1 }), 1);
  assert.equal(quizSimilarity({ dishes: 1, guests: 1, noise: 1 }, { dishes: 5, guests: 5, noise: 5 }), 0);
  const same = { dishes: 2, guests: 2, noise: 2, parties: 2 }, opposite = { dishes: 5, guests: 5, noise: 5, parties: 5 };
  const s = base('seeker', { seeker: { budgetMax: 500 }, quiz: same });
  assert.ok(score(s, base('host', { listing: { rent: 500 }, quiz: same })).score > score(s, base('host', { listing: { rent: 500 }, quiz: opposite })).score);
});

test('scam detector catches typical rental scams but not normal messages', () => {
  for (const text of [
    'I am currently abroad, please send the deposit via Western Union',
    'Bitte die Kaution vorab überweisen, dann schicke ich die Schlüssel per Post',
    'Pay with PayPal friends and family please',
    'Can you send a copy of your passport first?',
  ]) assert.ok(looksLikeScam(text), text);
  for (const text of ['Hi! Is the room still free?', 'The deposit is two months of rent, paid when we sign the contract.', 'Wann passt dir eine Besichtigung?']) {
    assert.ok(!looksLikeScam(text), text);
  }
});

test('travel time is plausible and only within the same city', () => {
  const near = travelMinutes('Wien', '1040 Wieden', 'tuwien');
  const far = travelMinutes('Wien', '1220 Donaustadt', 'tuwien');
  assert.ok(near.minutes < far.minutes);
  assert.ok(near.minutes >= 5 && far.minutes < 60);
  assert.equal(travelMinutes('Graz', 'Lend', 'tuwien'), null);
  assert.deepEqual(locate('Wien', '1070'), locate('Wien', 'Neubau'));
});

test('university e-mail domains are recognised', () => {
  assert.equal(institutionFor('e12345678@student.tuwien.ac.at'), 'TU Wien');
  assert.equal(institutionFor('a.b@edu.uni-graz.at'), 'Uni Graz');
  assert.equal(institutionFor('someone@other.ac.at'), 'Austrian university');
  assert.equal(institutionFor('someone@gmail.com'), null);
  assert.equal(institutionFor('fake@tuwien.ac.at.evil.com'), null);
});
