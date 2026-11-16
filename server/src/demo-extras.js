// Demo data for the extra features: quiz answers, verified students, Meldezettel,
// commute targets, a WG with flatmates, viewing slots, reviews, an admin account,
// a fake scammer (to show the chat warning) and two weeks of activity for the admin stats.
import { db, uid } from './db.js';
import { rng } from './generated.js';
import { QUIZ_KEYS } from './profile.js';
import { PLACES, placeByName } from './geo.js';
import { UNI_DOMAINS } from './verify.js';
import { personArt, roomArt } from './art.js';

const DAY = 24 * 60 * 60 * 1000;
const UNIS = new Set(UNI_DOMAINS.map(([n]) => n));

const REVIEW_TEXTS = [
  [5, 'Best flatmate I ever had. Always friendly, always paid on time.'], [5, 'Super reliable and great to cook with. Would live together again!'],
  [5, 'Clean, considerate and fun. The WG misses you!'], [4, 'Very easy to live with. Sometimes a bit loud on weekends, but nothing serious.'],
  [4, 'Friendly and tidy, we had great kitchen talks.'], [4, 'Fair landlord-flatmate, fixed everything quickly.'],
  [5, 'Honest and uncomplicated. Viewing, contract and deposit went perfectly.'], [3, 'Nice person, but our schedules did not really match.'],
  [4, 'Respected quiet hours and always helped out with the cleaning plan.'], [5, 'Brought cake to every WG meeting. 10/10.'],
];

const isoDay = (offset) => new Date(Date.now() + offset * DAY).toISOString().slice(0, 10);
const centreOf = (city) => PLACES.find((p) => p.city === city && p.id.endsWith('-centre'))?.id || '';

export function enrichDemo(passwordHash, adminHash) {
  const rand = rng(424242);
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const chance = (p) => rand() < p;
  const byEmail = (e) => db.users.find((u) => u.email === e);
  let changed = false;

  // ---- per-profile extras (only once per user) ----
  for (const u of db.users) {
    if (!u.demo || u.demoV2) continue;
    u.demoV2 = true;
    changed = true;
    u.quiz = Object.fromEntries(QUIZ_KEYS.filter(() => chance(0.9)).map((k) => [k, 1 + Math.floor(rand() * 5)]));
    if (u.lifestyle?.cleanliness >= 4) u.quiz.cleaning = 4 + Math.floor(rand() * 2);
    if (u.lifestyle?.social === 'party') u.quiz.parties = 4 + Math.floor(rand() * 2);
    if (u.lifestyle?.social === 'quiet') { u.quiz.parties = 1 + Math.floor(rand() * 2); u.quiz.noise = 1 + Math.floor(rand() * 2); }
    const study = (u.cv || []).find((e) => UNIS.has(e.place) && e.to === 'now');
    if (study && chance(0.65)) u.verified = { institution: study.place, at: Date.now() - Math.floor(rand() * 60) * DAY };
    if (u.listing) u.listing.meldezettel = chance(0.7);
    if (u.seeker) u.seeker.commute = (study && placeByName(study.place)?.id) || centreOf(u.city);
    u.createdAt = Date.now() - Math.floor(rand() * 14 * DAY);
  }

  // ---- admin ----
  if (!byEmail('admin@zamm.at')) {
    db.users.push({ id: uid(), role: 'admin', email: 'admin@zamm.at', name: 'Admin', passwordHash: adminHash, createdAt: Date.now() });
    changed = true;
  }

  // ---- Lena's WG: Lena (main tenant) + Tom + Ines, majority = 2 of 3 ----
  const lena = byEmail('lena@demo.zamm');
  if (lena && !byEmail('tom@demo.zamm')) {
    lena.inviteCode = 'LENA24';
    lena.listing.flatmates = 2;
    const mate = (name, age, gender, occupation, art, bio, interests) => ({
      id: uid(), role: 'host', email: `${name.toLowerCase()}@demo.zamm`, passwordHash, demo: true, demoV2: true, autoLike: true,
      householdOf: lena.id, name, age, gender, city: lena.city, occupation, photo: personArt(art), bio, interests,
      languages: ['German', 'English'], lifestyle: { smoker: false, pets: false, cleanliness: 4, schedule: 'flex', social: 'balanced' },
      quiz: { dishes: 2, guests: 3, groceries: 4, noise: 2, cleaning: 4, dinners: 4, heating: 3, parties: 3, borrowing: 2, wgtype: 4 },
      cv: [], seeker: null, listing: null, createdAt: Date.now() - 10 * DAY,
    });
    const tom = mate('Tom', 26, 'male', 'Sound engineer', { bg: '#8ecae6', shirt: '#264653', skin: '#e0ac84', hair: '#3b2a20', glasses: true },
      'Tom here. I work at a recording studio and I am the WG chef on Sundays.', ['Music', 'Cooking', 'Cycling']);
    const ines = mate('Ines', 23, 'female', 'Medical student, MedUni Wien', { bg: '#f4a261', shirt: '#fffdf8', skin: '#f1c7a5', hair: '#7a4a21', long: true },
      'Med student, so I am often at the AKH. At home I like quiet evenings and good tea.', ['Yoga', 'Plants', 'Film']);
    ines.verified = { institution: 'MedUni Wien', at: Date.now() - 30 * DAY };
    db.users.push(tom, ines);
    // flatmates have already voted on a few seekers, so Lena sees the votes on her cards
    const seekers = db.users.filter((u) => u.role === 'seeker' && u.city === 'Wien' && u.demo).slice(0, 8);
    seekers.forEach((s, i) => {
      if (i % 3 !== 2) db.swipes.push({ id: uid(), from: tom.id, to: s.id, action: i % 4 === 3 ? 'pass' : 'like', at: Date.now() - DAY });
      if (i % 2 === 0) db.swipes.push({ id: uid(), from: ines.id, to: s.id, action: i % 6 === 4 ? 'pass' : 'like', at: Date.now() - DAY });
    });
    changed = true;
  }

  // ---- a fake listing that triggers the scam warning ----
  if (!byEmail('richard@demo.zamm')) {
    db.users.push({
      id: uid(), role: 'host', email: 'richard@demo.zamm', passwordHash, demo: true, demoV2: true, autoLike: true,
      greeting: 'Hello! I am currently abroad in London for work, so I cannot show you the flat. Please pay the deposit in advance via Western Union and I will send the keys by post.',
      name: 'Richard', age: 45, gender: 'male', city: 'Wien', occupation: 'Engineer', bio: 'I am working abroad and rent my beautiful flat to a nice person.',
      photo: personArt({ bg: '#adb5bd', shirt: '#343a40', skin: '#f1c7a5', hair: '#6c757d' }),
      languages: ['English'], interests: ['Travel'], lifestyle: { smoker: false, pets: false, cleanliness: 5, schedule: 'flex', social: 'quiet' }, quiz: {}, cv: [],
      seeker: null,
      listing: { title: 'Luxury room next to Stephansplatz', rent: 290, size: 32, district: '1010 Innere Stadt', availableFrom: isoDay(3), flatmates: 1,
        description: 'Fully furnished luxury room, all bills included. Available immediately.', amenities: ['Furnished', 'Balcony', 'Elevator', 'Internet included'],
        photos: [roomArt({ wall: '#f1ece2', floor: '#c99a6b', bed: '#bc4b51', accent: '#f2b544' })], meldezettel: false },
      createdAt: Date.now() - 2 * DAY,
    });
    changed = true;
  }

  // ---- reviews between demo users ----
  if (!db.reviews.length) {
    const demo = db.users.filter((u) => u.demo && u.role !== 'admin' && u.email !== 'richard@demo.zamm');
    for (const u of demo) {
      if (!chance(0.45)) continue;
      const n = 1 + Math.floor(rand() * 3);
      for (let i = 0; i < n; i++) {
        const author = pick(demo);
        if (author.id === u.id || db.reviews.some((r) => r.from === author.id && r.to === u.id)) continue;
        const [stars, text] = pick(REVIEW_TEXTS);
        db.reviews.push({ id: uid(), from: author.id, to: u.id, stars, text, at: Date.now() - Math.floor(rand() * 300) * DAY });
      }
    }
    changed = true;
  }

  // ---- two weeks of activity between generated users, for the admin statistics ----
  if (!db.matches.length && !db.reports.length) {
    const gen = db.users.filter((u) => /^demo\d+@/.test(u.email));
    const seekers = gen.filter((u) => u.role === 'seeker'), hosts = gen.filter((u) => u.role === 'host');
    const lines = ['Hi! Is the room still free?', 'Yes! Want to come by on Thursday?', 'Perfect, see you then.', 'How much are the utilities?', 'About 60 euros, all included.'];
    for (let i = 0; i < 45; i++) {
      const s = pick(seekers), h = pick(hosts);
      if (db.matches.some((m) => m.users[0] === s.id && m.users[1] === h.id)) continue;
      const at = Date.now() - Math.floor(rand() * 14 * DAY);
      db.swipes.push({ id: uid(), from: s.id, to: h.id, action: chance(0.15) ? 'super' : 'like', at }, { id: uid(), from: h.id, to: s.id, action: 'like', at: at + 3600e3 });
      const m = { id: uid(), users: [s.id, h.id], createdAt: at + 3600e3, read: {}, history: true };
      db.matches.push(m);
      const n = Math.floor(rand() * 5);
      for (let k = 0; k < n; k++) db.messages.push({ id: uid(), matchId: m.id, from: k % 2 ? h.id : s.id, text: lines[k], at: m.createdAt + (k + 1) * 600e3 });
    }
    for (let i = 0; i < 160; i++) {
      const s = pick(seekers), h = pick(hosts);
      db.swipes.push({ id: uid(), from: chance(0.5) ? s.id : h.id, to: chance(0.5) ? h.id : s.id, action: 'pass', at: Date.now() - Math.floor(rand() * 14 * DAY) });
    }
    db.swipes = db.swipes.filter((x) => db.users.find((u) => u.id === x.from)?.role !== db.users.find((u) => u.id === x.to)?.role);
    const richard = byEmail('richard@demo.zamm');
    const reporters = seekers.slice(0, 3);
    if (richard) reporters.forEach((r, i) => db.reports.push({ id: uid(), from: r.id, target: richard.id, reason: 'scam', text: ['Asked for the deposit via Western Union before any viewing.', 'Says he is abroad and wants money first.', ''][i], at: Date.now() - (i + 1) * 3600e3, status: 'open' }));
    db.reports.push({ id: uid(), from: hosts[2].id, target: seekers[7].id, reason: 'fake', text: 'The photos look like they are from a stock website.', at: Date.now() - 2 * DAY, status: 'open' });
    db.reports.push({ id: uid(), from: seekers[4].id, target: hosts[9].id, reason: 'offensive', text: 'Rude messages after I asked about the contract.', at: Date.now() - 5 * DAY, status: 'dismissed' });
    changed = true;
  }

  // ---- viewing slots for demo flats that greet you (topped up on every start) ----
  for (const h of db.users.filter((u) => u.role === 'host' && !u.householdOf && u.demo && u.autoLike && u.email !== 'richard@demo.zamm')) {
    const free = db.slots.filter((s) => s.hostId === h.id && s.start > Date.now()).length;
    if (free >= 4) continue;
    for (let d = 1; d <= 4; d++) {
      const day = new Date(Date.now() + d * DAY);
      if (d % 2 === 0) continue;
      for (const [hh, mm] of [[17, 0], [17, 30], [18, 0], [18, 30]]) {
        day.setHours(hh, mm, 0, 0);
        const start = day.getTime();
        if (!db.slots.some((s) => s.hostId === h.id && s.start === start)) db.slots.push({ id: uid(), hostId: h.id, start, minutes: 30, bookedBy: null, matchId: null });
      }
    }
    changed = true;
  }

  // ---- older databases stored matches as [liker, liked]; normalise to [seeker, host] ----
  for (const m of db.matches) {
    const first = db.users.find((u) => u.id === m.users[0]);
    if (first && first.role === 'host') { m.users.reverse(); changed = true; }
  }
  return changed;
}
