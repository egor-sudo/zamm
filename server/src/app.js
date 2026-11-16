import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { db, save, uid } from './db.js';
import { cleanProfile, emptyProfile, missingFields, publicUser, privateUser, score } from './profile.js';
import { PLACES, travelMinutes } from './geo.js';
import { looksLikeScam } from './scam.js';
import { institutionFor } from './verify.js';
import { isOnline, send } from './realtime.js';

export const SUPER_LIKES_PER_DAY = 3;
const DAY = 24 * 60 * 60 * 1000;

// ------------------------------------------------------------------ helpers
const findUser = (id) => db.users.find((u) => u.id === id);
const fail = (res, code, error) => res.status(code).json({ error });
const brief = (u) => u && ({ id: u.id, name: u.name, age: u.age, photo: u.photo, occupation: u.occupation, verified: u.verified || null });

// A WG ("household") is the host who owns the listing plus the flatmates who joined with the invite code.
const ownerOf = (u) => (u?.role === 'host' && u.householdOf ? findUser(u.householdOf) : u);
const householdIds = (owner) => [owner.id, ...db.users.filter((x) => x.householdOf === owner.id).map((x) => x.id)];
export const majority = (n) => Math.floor(n / 2) + 1;
// For scoring and display, a flatmate is presented with the shared listing and city.
const asHost = (u) => {
  const owner = ownerOf(u);
  return owner === u ? u : { ...u, listing: owner.listing, city: owner.city };
};
const isLike = (a) => a === 'like' || a === 'super';
const swipeOf = (from, to) => db.swipes.find((s) => s.from === from && s.to === to);

// Matches are always stored as [seekerId, ownerId]; every flatmate of the owner may join the chat.
const matchBetween = (seekerId, ownerId) => db.matches.find((m) => m.users[0] === seekerId && m.users[1] === ownerId);
const participants = (m) => {
  const owner = findUser(m.users[1]);
  return owner ? [m.users[0], ...householdIds(owner)] : [m.users[0]];
};
const canAccess = (m, userId) => participants(m).includes(userId);

function superLikesLeft(u) {
  const used = db.swipes.filter((s) => s.from === u.id && s.action === 'super' && s.at > Date.now() - DAY).length;
  return Math.max(0, SUPER_LIKES_PER_DAY - used);
}

function reviewsOf(id) {
  const list = (db.reviews || []).filter((r) => r.to === id).sort((a, b) => b.at - a.at);
  if (!list.length) return { avg: null, count: 0, items: [] };
  return {
    avg: Math.round((list.reduce((s, r) => s + r.stars, 0) / list.length) * 10) / 10,
    count: list.length,
    items: list.slice(0, 5).map((r) => ({ id: r.id, stars: r.stars, text: r.text, at: r.at, author: brief(findUser(r.from)) })),
  };
}

// Average rent per m² in the same district (or the whole city if the district has too few flats).
function priceCheck(owner) {
  const l = owner.listing;
  if (!l?.rent || !l.size) return null;
  const listings = db.users.filter((u) => u.role === 'host' && !u.householdOf && !u.banned && u.listing?.rent && u.listing?.size && u.city === owner.city);
  const avg = (list) => list.reduce((s, u) => s + u.listing.rent / u.listing.size, 0) / list.length;
  const same = listings.filter((u) => l.district && u.listing.district?.toLowerCase() === l.district.toLowerCase());
  let base, area;
  if (same.length >= 3) { base = avg(same); area = l.district; }
  else if (listings.length >= 3) { base = avg(listings); area = owner.city; }
  else return null;
  return { diff: Math.round(((l.rent / l.size) / base - 1) * 100), area, perM2: Math.round(base * 10) / 10 };
}

// The view of `u` that `viewer` gets: no private fields, plus computed extras.
function publicFor(u, viewer) {
  const out = publicUser(u);
  out.online = isOnline(u.id);
  out.reviews = reviewsOf(u.id);
  if (u.role === 'host') {
    const owner = ownerOf(u);
    if (owner && owner !== u) { out.listing = owner.listing; out.city = owner.city; out.ownerId = owner.id; }
    if (owner) {
      out.household = householdIds(owner).filter((id) => id !== u.id).map((id) => brief(findUser(id)));
      out.priceCheck = priceCheck(owner);
      if (viewer?.role === 'seeker' && viewer.seeker?.commute) {
        out.travel = travelMinutes(owner.city, owner.listing?.district || '', viewer.seeker.commute);
      }
    }
  }
  if (viewer && viewer.id !== u.id && viewer.role !== u.role && viewer.role !== 'admin' && u.role !== 'admin') {
    Object.assign(out, score(viewer.role === 'host' ? asHost(viewer) : viewer, u.role === 'host' ? asHost(u) : u));
  }
  return out;
}

function meView(u) {
  const out = privateUser(u);
  out.superLikesLeft = superLikesLeft(u);
  if (u.role === 'host' && u.householdOf) {
    const owner = findUser(u.householdOf);
    out.wg = owner ? { ownerName: owner.name, listing: owner.listing, city: owner.city } : null;
  }
  return out;
}

const systemMessage = (m, from, system, extra = {}) => {
  const msg = { id: uid(), matchId: m.id, from, system, at: Date.now(), ...extra };
  db.messages.push(msg);
  send(participants(m), { type: 'message', matchId: m.id, message: msg });
  return msg;
};

// Creates a match once the seeker likes the flat and a majority of the WG likes the seeker.
function tryMatch(seeker, owner, actorId) {
  if (matchBetween(seeker.id, owner.id)) return {};
  const seekerSwipe = swipeOf(seeker.id, owner.id);
  if (!seekerSwipe || !isLike(seekerSwipe.action)) return {};
  const ids = householdIds(owner);
  const needed = majority(ids.length);
  const likes = ids.filter((id) => isLike(swipeOf(id, seeker.id)?.action) || findUser(id)?.autoLike).length;
  if (likes < needed) return { pending: { likes, needed } };

  const m = { id: uid(), users: [seeker.id, owner.id], createdAt: Date.now(), read: {}, super: seekerSwipe.action === 'super' };
  db.matches.push(m);
  send(participants(m).filter((id) => id !== actorId), { type: 'match', matchId: m.id });
  // demo accounts greet automatically, which makes the chat easy to show
  const greeter = actorId === seeker.id
    ? ids.map(findUser).find((u) => u?.greeting && u.autoLike)
    : seeker.autoLike && seeker.greeting ? seeker : null;
  if (greeter) {
    const msg = { id: uid(), matchId: m.id, from: greeter.id, text: greeter.greeting, at: Date.now() + 1 };
    if (looksLikeScam(msg.text)) msg.flagged = true;
    db.messages.push(msg);
    send(participants(m), { type: 'message', matchId: m.id, message: msg });
  }
  return { match: { id: m.id } };
}

const partnersOf = (userId) => {
  const ids = new Set();
  for (const m of db.matches) if (canAccess(m, userId)) participants(m).forEach((id) => ids.add(id));
  ids.delete(userId);
  return [...ids];
};

export function onPresence(userId, online) {
  const u = findUser(userId);
  if (!u) return;
  u.lastSeen = Date.now();
  save();
  send(partnersOf(userId), { type: 'presence', userId, online, lastSeen: u.lastSeen });
}

// ------------------------------------------------------------------ app
export function createApp({ secret }) {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  const sign = (user) => jwt.sign({ sub: user.id }, secret, { expiresIn: '14d' });
  app.locals.verifyToken = (token) => {
    try {
      const u = findUser(jwt.verify(token, secret).sub);
      return u && !u.banned ? u.id : null;
    } catch { return null; }
  };

  // very small in-memory rate limit for the auth endpoints
  const attempts = new Map();
  function limitAuth(req, res, next) {
    if (process.env.NODE_ENV === 'test') return next();
    const key = req.ip, now = Date.now();
    const list = (attempts.get(key) || []).filter((t) => now - t < 60_000);
    if (list.length >= 20) return fail(res, 429, 'Too many attempts. Please wait a minute.');
    list.push(now);
    attempts.set(key, list);
    next();
  }

  function auth(req, res, next) {
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    let user;
    try { user = findUser(jwt.verify(token, secret).sub); } catch { /* invalid */ }
    if (!user) return fail(res, 401, 'Please log in again.');
    if (user.banned) return fail(res, 403, 'This account has been suspended.');
    req.user = user;
    next();
  }
  const ready = (req, res, next) => (missingFields(req.user).length ? fail(res, 403, 'Complete your profile first.') : next());
  const onlyRole = (...roles) => (req, res, next) => (roles.includes(req.user.role) ? next() : fail(res, 403, 'Not available for your account type.'));

  // ---------------------------------------------------------------- auth
  app.post('/api/auth/register', limitAuth, async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const name = String(req.body.name || '').trim().slice(0, 40);
    let role = req.body.role;
    const code = String(req.body.inviteCode || '').trim().toUpperCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return fail(res, 400, 'Please enter a valid e-mail address.');
    if (password.length < 8 || password.length > 100) return fail(res, 400, 'The password needs at least 8 characters.');
    if (!name) return fail(res, 400, 'Please tell us your first name.');
    let owner = null;
    if (code) {
      owner = db.users.find((u) => u.role === 'host' && !u.householdOf && u.inviteCode === code);
      if (!owner) return fail(res, 400, 'This WG invite code does not exist.');
      role = 'host';
    }
    if (!['seeker', 'host'].includes(role)) return fail(res, 400, 'Choose whether you are looking for a room or offering one.');
    if (db.users.some((u) => u.email === email)) return fail(res, 409, 'An account with this e-mail already exists.');

    const user = {
      id: uid(), email, role, name,
      passwordHash: await bcrypt.hash(password, 10),
      ...emptyProfile(role, !!owner),
      householdOf: owner ? owner.id : null,
      createdAt: Date.now(),
    };
    if (owner) user.city = owner.city;
    db.users.push(user);
    save();
    if (owner) send(householdIds(owner), { type: 'household' });
    res.status(201).json({ token: sign(user), user: meView(user) });
  });

  app.post('/api/auth/login', limitAuth, async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const user = db.users.find((u) => u.email === email);
    const ok = user && (await bcrypt.compare(String(req.body.password || ''), user.passwordHash));
    if (!ok) return fail(res, 401, 'E-mail or password is wrong.');
    if (user.banned) return fail(res, 403, 'This account has been suspended.');
    res.json({ token: sign(user), user: meView(user) });
  });

  app.get('/api/places', (req, res) => res.json(PLACES.map(({ id, name, city }) => ({ id, name, city }))));

  // ---------------------------------------------------------------- own profile
  app.get('/api/me', auth, (req, res) => res.json(meView(req.user)));

  app.put('/api/me', auth, (req, res) => {
    const me = req.user;
    if (me.role === 'admin') return fail(res, 403, 'Not available for your account type.');
    const clean = cleanProfile(req.body, me);
    if (!clean.name) return fail(res, 400, 'Your name cannot be empty.');
    if (me.householdOf) clean.city = findUser(me.householdOf)?.city || clean.city;
    // a profile that is already live must not lose its required fields
    const missing = missingFields({ ...me, ...clean });
    if (!missingFields(me).length && missing.length) return fail(res, 400, 'Please fill in: ' + missing.join(', ') + '.');
    Object.assign(me, clean);
    save();
    res.json(meView(me));
  });

  app.delete('/api/me', auth, (req, res) => {
    const me = req.user, id = me.id;
    // flatmates of a deleted owner keep their accounts but need their own listing now
    for (const u of db.users) if (u.householdOf === id) { u.householdOf = null; u.listing = emptyProfile('host').listing; }
    const matchIds = db.matches.filter((m) => m.users.includes(id)).map((m) => m.id);
    db.messages = db.messages.filter((m) => !matchIds.includes(m.matchId) && m.from !== id);
    db.matches = db.matches.filter((m) => !m.users.includes(id));
    db.swipes = db.swipes.filter((s) => s.from !== id && s.to !== id);
    db.reviews = db.reviews.filter((r) => r.from !== id && r.to !== id);
    db.reports = db.reports.filter((r) => r.from !== id && r.target !== id);
    db.slots = db.slots.filter((s) => s.hostId !== id).map((s) => (s.bookedBy === id ? { ...s, bookedBy: null, matchId: null } : s));
    db.users = db.users.filter((u) => u.id !== id);
    save();
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------- verification
  app.post('/api/verify/start', auth, (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const institution = institutionFor(email);
    if (!institution) return fail(res, 400, 'Please use the e-mail address of your university or FH.');
    const code = String(crypto.randomInt(100000, 1000000));
    req.user.verifyPending = { email, institution, code, at: Date.now(), tries: 0 };
    save();
    console.log(`[verify] code for ${email}: ${code}`);
    // There is no mail server in this project, so the code is shown in the app ("demo mode").
    res.json({ sent: true, institution, devCode: code });
  });

  app.post('/api/verify/confirm', auth, (req, res) => {
    const p = req.user.verifyPending;
    if (!p || Date.now() - p.at > 15 * 60_000) return fail(res, 400, 'The code has expired. Please request a new one.');
    if (p.tries >= 5) return fail(res, 429, 'Too many wrong codes. Please request a new one.');
    if (String(req.body.code || '').trim() !== p.code) {
      p.tries++;
      save();
      return fail(res, 400, 'This code is not correct.');
    }
    req.user.verified = { institution: p.institution, at: Date.now() };
    delete req.user.verifyPending;
    save();
    res.json(meView(req.user));
  });

  app.delete('/api/verify', auth, (req, res) => {
    delete req.user.verified;
    save();
    res.json(meView(req.user));
  });

  // ---------------------------------------------------------------- WG / household
  const inviteCode = () => {
    let c;
    do c = crypto.randomBytes(4).toString('base64').replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 6);
    while (c.length < 6 || db.users.some((u) => u.inviteCode === c));
    return c;
  };

  app.get('/api/household', auth, onlyRole('host'), (req, res) => {
    const owner = ownerOf(req.user);
    if (!owner) return fail(res, 404, 'Your WG no longer exists.');
    if (!owner.inviteCode) { owner.inviteCode = inviteCode(); save(); }
    const ids = householdIds(owner);
    res.json({
      owner: brief(owner), isOwner: owner.id === req.user.id, inviteCode: owner.inviteCode,
      members: ids.map((id) => ({ ...brief(findUser(id)), online: isOnline(id) })), needed: majority(ids.length),
    });
  });

  app.post('/api/household/code', auth, onlyRole('host'), (req, res) => {
    if (req.user.householdOf) return fail(res, 403, 'Only the main tenant can change the invite code.');
    req.user.inviteCode = inviteCode();
    save();
    res.json({ inviteCode: req.user.inviteCode });
  });

  app.delete('/api/household/members/:id', auth, onlyRole('host'), (req, res) => {
    const member = findUser(req.params.id);
    const owner = ownerOf(req.user);
    if (!member || member.householdOf !== owner?.id) return fail(res, 404, 'This person is not in your WG.');
    if (req.user.id !== owner.id && req.user.id !== member.id) return fail(res, 403, 'Only the main tenant can remove flatmates.');
    member.householdOf = null;
    member.listing = emptyProfile('host').listing;
    save();
    send([...householdIds(owner), member.id], { type: 'household' });
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------- deck & swipes
  app.get('/api/deck', auth, ready, onlyRole('seeker', 'host'), (req, res) => {
    const me = req.user;
    const q = req.query;
    const owner = me.role === 'host' ? ownerOf(me) : null;
    const seen = new Set(db.swipes.filter((s) => s.from === me.id).map((s) => s.to));
    // people you already matched with (e.g. through a flatmate's vote) are not shown again
    for (const m of db.matches) {
      if (me.role === 'seeker' && m.users[0] === me.id) seen.add(m.users[1]);
      if (me.role === 'host' && m.users[1] === owner.id) seen.add(m.users[0]);
    }
    const likedBy = (u, action) => (me.role === 'seeker'
      ? householdIds(u).some((id) => (action ? swipeOf(id, me.id)?.action === action : isLike(swipeOf(id, me.id)?.action)))
      : action ? swipeOf(u.id, owner.id)?.action === action : isLike(swipeOf(u.id, owner.id)?.action));

    let list = db.users.filter((u) => !u.banned && !seen.has(u.id) && !missingFields(u).length && (me.role === 'seeker'
      ? u.role === 'host' && !u.householdOf
      : u.role === 'seeker'));

    const city = String(q.city || 'all');
    if (city !== 'all') list = list.filter((u) => u.city === city);
    const n = (v) => (v === undefined || v === '' ? null : Number(v));
    if (me.role === 'seeker') {
      if (n(q.maxRent)) list = list.filter((u) => u.listing.rent <= n(q.maxRent));
      if (n(q.minSize)) list = list.filter((u) => (u.listing.size || 0) >= n(q.minSize));
      if (q.availableBy) list = list.filter((u) => !u.listing.availableFrom || u.listing.availableFrom <= q.availableBy);
      if (q.meldezettel === '1') list = list.filter((u) => u.listing.meldezettel);
    } else {
      if (n(q.minBudget)) list = list.filter((u) => (u.seeker.budgetMax || 0) >= n(q.minBudget));
      if (q.moveBy) list = list.filter((u) => !u.seeker.moveIn || u.seeker.moveIn <= q.moveBy);
      if (['female', 'male', 'diverse'].includes(q.gender)) list = list.filter((u) => u.gender === q.gender);
    }
    if (q.nonSmoker === '1') list = list.filter((u) => !u.lifestyle?.smoker);
    if (q.pets === 'yes') list = list.filter((u) => u.lifestyle?.pets);
    if (q.pets === 'no') list = list.filter((u) => !u.lifestyle?.pets);
    if (q.verified === '1') list = list.filter((u) => u.verified);

    const cards = list.map((u) => {
      const card = publicFor(u, me);
      card.likedYou = likedBy(u);
      card.superLikedYou = likedBy(u, 'super');
      if (owner) {
        const ids = householdIds(owner);
        if (ids.length > 1) {
          card.votes = ids.filter((id) => id !== me.id).map((id) => ({ ...brief(findUser(id)), vote: swipeOf(id, u.id)?.action || null }));
          card.needed = majority(ids.length);
        }
      }
      return card;
    });
    cards.sort((a, b) => (b.superLikedYou - a.superLikedYou) || (b.likedYou - a.likedYou) || b.score - a.score);
    res.json({ cards: cards.slice(0, 30), total: cards.length, superLikesLeft: superLikesLeft(me) });
  });

  app.post('/api/swipes', auth, ready, onlyRole('seeker', 'host'), (req, res) => {
    const me = req.user;
    const target = findUser(req.body.targetId);
    const action = req.body.action;
    if (!target || target.banned) return fail(res, 404, 'This profile no longer exists.');
    const valid = me.role === 'seeker' ? target.role === 'host' && !target.householdOf : target.role === 'seeker';
    if (!valid) return fail(res, 400, 'You cannot swipe on this profile.');
    if (!['like', 'pass', 'super'].includes(action)) return fail(res, 400, 'Unknown action.');
    if (swipeOf(me.id, target.id)) return fail(res, 409, 'You already swiped on this profile.');
    if (action === 'super' && superLikesLeft(me) <= 0) return fail(res, 429, 'No Super-Likes left today.');

    db.swipes.push({ id: uid(), from: me.id, to: target.id, action, at: Date.now() });
    let result = {};
    if (action !== 'pass') {
      result = me.role === 'seeker' ? tryMatch(me, target, me.id) : tryMatch(target, ownerOf(me), me.id);
      if (action === 'super') send(me.role === 'seeker' ? householdIds(target) : [target.id], { type: 'superlike', from: me.id });
    }
    save();
    res.json({ match: result.match || null, pending: result.pending || null, superLikesLeft: superLikesLeft(me) });
  });

  // Undo the most recent swipe (only if it did not lead to a match).
  app.delete('/api/swipes/last', auth, (req, res) => {
    const me = req.user;
    const last = db.swipes.filter((s) => s.from === me.id).sort((a, b) => b.at - a.at)[0];
    if (!last) return fail(res, 404, 'Nothing to undo.');
    const m = me.role === 'seeker' ? matchBetween(me.id, last.to) : matchBetween(last.to, ownerOf(me)?.id);
    if (m) return fail(res, 409, 'You matched with that profile. Unmatch from the chat instead.');
    db.swipes = db.swipes.filter((s) => s.id !== last.id);
    save();
    const target = findUser(last.to);
    res.json({ user: target ? publicFor(target, me) : null, superLikesLeft: superLikesLeft(me) });
  });

  app.get('/api/users/:id', auth, (req, res) => {
    const u = findUser(req.params.id);
    if (!u || u.banned || u.role === 'admin') return fail(res, 404, 'This profile no longer exists.');
    res.json(publicFor(u, req.user));
  });

  // ---------------------------------------------------------------- reviews & reports
  // You can review someone you have matched with (e.g. a former flatmate or landlord).
  const haveMatched = (a, b) => db.matches.some((m) => canAccess(m, a.id) && canAccess(m, b.id) && a.id !== b.id
    && (m.users[0] === a.id || m.users[0] === b.id));

  app.post('/api/users/:id/reviews', auth, (req, res) => {
    const target = findUser(req.params.id);
    if (!target || target.id === req.user.id) return fail(res, 404, 'This profile no longer exists.');
    if (!haveMatched(req.user, target)) return fail(res, 403, 'You can only review people you have matched with.');
    const stars = Math.round(Number(req.body.stars));
    if (!(stars >= 1 && stars <= 5)) return fail(res, 400, 'Please give 1 to 5 stars.');
    const text = String(req.body.text || '').trim().slice(0, 500);
    db.reviews = db.reviews.filter((r) => !(r.from === req.user.id && r.to === target.id));
    db.reviews.push({ id: uid(), from: req.user.id, to: target.id, stars, text, at: Date.now() });
    save();
    res.status(201).json(reviewsOf(target.id));
  });

  app.post('/api/reports', auth, (req, res) => {
    const target = findUser(req.body.targetId);
    if (!target || target.id === req.user.id) return fail(res, 404, 'This profile no longer exists.');
    const reason = ['fake', 'scam', 'offensive', 'other'].includes(req.body.reason) ? req.body.reason : 'other';
    db.reports.push({ id: uid(), from: req.user.id, target: target.id, reason, text: String(req.body.text || '').trim().slice(0, 500), at: Date.now(), status: 'open' });
    save();
    res.status(201).json({ ok: true });
  });

  // ---------------------------------------------------------------- matches & chat
  function matchView(m, me) {
    const side = me.id === m.users[0] ? 'seeker' : 'host';
    const seekerId = m.users[0];
    const other = findUser(side === 'seeker' ? m.users[1] : seekerId);
    if (!other) return null;
    const msgs = db.messages.filter((x) => x.matchId === m.id);
    const fromOther = (x) => (side === 'seeker' ? x.from !== me.id : x.from === seekerId);
    const readAt = m.read?.[me.id] || 0;
    return {
      id: m.id, createdAt: m.createdAt, super: !!m.super, side,
      user: publicFor(other, me), lastMessage: msgs[msgs.length - 1] || null,
      unread: msgs.filter((x) => fromOther(x) && x.at > readAt && !x.system).length,
      isNew: !msgs.some((x) => !fromOther(x)) && readAt === 0,
    };
  }

  app.get('/api/matches', auth, (req, res) => {
    const list = db.matches.filter((m) => canAccess(m, req.user.id)).map((m) => matchView(m, req.user)).filter(Boolean)
      .sort((a, b) => (b.lastMessage?.at || b.createdAt) - (a.lastMessage?.at || a.createdAt));
    res.json(list);
  });

  function loadMatch(req, res, next) {
    const m = db.matches.find((x) => x.id === req.params.id && canAccess(x, req.user.id));
    if (!m) return fail(res, 404, 'This match no longer exists.');
    req.match = m;
    next();
  }
  const otherSideIds = (m, me) => (me.id === m.users[0] ? participants(m).slice(1) : [m.users[0]]);

  app.get('/api/matches/:id/messages', auth, loadMatch, (req, res) => {
    const m = req.match, me = req.user;
    const at = Date.now();
    m.read = { ...(m.read || {}), [me.id]: at };
    save();
    send(participants(m).filter((id) => id !== me.id), { type: 'read', matchId: m.id, userId: me.id, at });
    const view = matchView(m, me);
    const people = Object.fromEntries(participants(m).map((id) => [id, brief(findUser(id))]));
    res.json({
      ...view, myId: me.id, people,
      otherReadAt: Math.max(0, ...otherSideIds(m, me).map((id) => m.read?.[id] || 0)),
      messages: db.messages.filter((x) => x.matchId === m.id),
    });
  });

  app.post('/api/matches/:id/messages', auth, loadMatch, (req, res) => {
    const text = String(req.body.text || '').trim().slice(0, 1000);
    if (!text) return fail(res, 400, 'Write something first.');
    const msg = { id: uid(), matchId: req.match.id, from: req.user.id, text, at: Date.now() };
    if (looksLikeScam(text)) msg.flagged = true;
    db.messages.push(msg);
    req.match.read = { ...(req.match.read || {}), [req.user.id]: msg.at };
    save();
    send(participants(req.match), { type: 'message', matchId: req.match.id, message: msg });
    res.status(201).json(msg);
  });

  app.delete('/api/matches/:id', auth, loadMatch, (req, res) => {
    const ids = participants(req.match);
    // an unmatched pair must not meet again: every flatmate who had not swiped on the seeker gets a pass
    const [seekerId] = req.match.users;
    for (const id of ids.slice(1)) {
      if (!swipeOf(id, seekerId)) db.swipes.push({ id: uid(), from: id, to: seekerId, action: 'pass', at: Date.now() });
    }
    db.messages = db.messages.filter((x) => x.matchId !== req.match.id);
    db.slots = db.slots.map((s) => (s.matchId === req.match.id ? { ...s, bookedBy: null, matchId: null } : s));
    db.matches = db.matches.filter((x) => x.id !== req.match.id);
    save();
    send(ids, { type: 'unmatch', matchId: req.match.id });
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------- viewings ("WG-Casting")
  const future = (s) => s.start + s.minutes * 60_000 > Date.now();
  const slotView = (s) => ({ id: s.id, start: s.start, minutes: s.minutes, matchId: s.matchId || null, bookedBy: s.bookedBy ? brief(findUser(s.bookedBy)) : null });

  app.get('/api/viewings', auth, ready, onlyRole('seeker', 'host'), (req, res) => {
    const me = req.user;
    if (me.role === 'host') {
      const owner = ownerOf(me);
      return res.json(db.slots.filter((s) => s.hostId === owner.id && future(s)).sort((a, b) => a.start - b.start).map(slotView));
    }
    res.json(db.slots.filter((s) => s.bookedBy === me.id && future(s)).sort((a, b) => a.start - b.start).map((s) => {
      const owner = findUser(s.hostId);
      return { ...slotView(s), host: brief(owner), listing: owner && { title: owner.listing?.title, district: owner.listing?.district, city: owner.city, photo: owner.listing?.photos?.[0] || owner.photo } };
    }));
  });

  app.post('/api/viewings', auth, ready, onlyRole('host'), (req, res) => {
    const owner = ownerOf(req.user);
    const minutes = Math.round(Number(req.body.minutes));
    if (!(minutes >= 10 && minutes <= 120)) return fail(res, 400, 'A viewing lasts between 10 and 120 minutes.');
    const starts = (Array.isArray(req.body.starts) ? req.body.starts : []).map(Number)
      .filter((t) => Number.isFinite(t) && t > Date.now() && t < Date.now() + 90 * DAY);
    if (!starts.length) return fail(res, 400, 'Please choose a time in the future.');
    if (starts.length > 24) return fail(res, 400, 'At most 24 viewing slots at once.');
    const taken = new Set(db.slots.filter((s) => s.hostId === owner.id).map((s) => s.start));
    const created = [...new Set(starts)].filter((t) => !taken.has(t)).map((start) => ({ id: uid(), hostId: owner.id, start, minutes, bookedBy: null, matchId: null }));
    db.slots.push(...created);
    save();
    send(householdIds(owner), { type: 'viewings' });
    res.status(201).json(created.map(slotView));
  });

  app.delete('/api/viewings/:id', auth, onlyRole('host'), (req, res) => {
    const owner = ownerOf(req.user);
    const s = db.slots.find((x) => x.id === req.params.id && x.hostId === owner.id);
    if (!s) return fail(res, 404, 'This viewing no longer exists.');
    const m = s.matchId && db.matches.find((x) => x.id === s.matchId);
    if (m) systemMessage(m, req.user.id, 'viewing_cancelled', { start: s.start });
    db.slots = db.slots.filter((x) => x !== s);
    save();
    send(householdIds(owner).concat(s.bookedBy || []), { type: 'viewings' });
    res.json({ ok: true });
  });

  // free slots of the flat behind a match, for the seeker to pick from
  app.get('/api/matches/:id/viewings', auth, loadMatch, (req, res) => {
    const ownerId = req.match.users[1];
    const mine = (s) => s.bookedBy === req.user.id;
    res.json(db.slots.filter((s) => s.hostId === ownerId && future(s) && (!s.bookedBy || mine(s)))
      .sort((a, b) => a.start - b.start).map((s) => ({ ...slotView(s), mine: mine(s) })));
  });

  app.post('/api/viewings/:id/book', auth, onlyRole('seeker'), (req, res) => {
    const s = db.slots.find((x) => x.id === req.params.id);
    if (!s || !future(s)) return fail(res, 404, 'This viewing no longer exists.');
    const m = matchBetween(req.user.id, s.hostId);
    if (!m) return fail(res, 403, 'You can only book viewings of flats you matched with.');
    if (s.bookedBy && s.bookedBy !== req.user.id) return fail(res, 409, 'Someone else just booked this time.');
    // one viewing per flat: moving to another slot frees the old one
    for (const o of db.slots) if (o.hostId === s.hostId && o.bookedBy === req.user.id && o !== s) { o.bookedBy = null; o.matchId = null; }
    s.bookedBy = req.user.id;
    s.matchId = m.id;
    systemMessage(m, req.user.id, 'viewing_booked', { start: s.start });
    save();
    send(participants(m), { type: 'viewings' });
    res.json(slotView(s));
  });

  app.delete('/api/viewings/:id/book', auth, onlyRole('seeker'), (req, res) => {
    const s = db.slots.find((x) => x.id === req.params.id && x.bookedBy === req.user.id);
    if (!s) return fail(res, 404, 'You have not booked this viewing.');
    const m = db.matches.find((x) => x.id === s.matchId);
    s.bookedBy = null;
    s.matchId = null;
    if (m) systemMessage(m, req.user.id, 'viewing_released', { start: s.start });
    save();
    if (m) send(participants(m), { type: 'viewings' });
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------- admin
  const admin = [auth, onlyRole('admin')];
  const dayKey = (t) => new Date(t).toISOString().slice(0, 10);

  app.get('/api/admin/stats', ...admin, (req, res) => {
    const people = db.users.filter((u) => u.role !== 'admin');
    const days = [...Array(14)].map((_, i) => dayKey(Date.now() - (13 - i) * DAY));
    const per = (list, field = 'at') => Object.fromEntries(days.map((d) => [d, list.filter((x) => dayKey(x[field]) === d).length]));
    const signups = per(people, 'createdAt'), matches = per(db.matches, 'createdAt'), messages = per(db.messages.filter((m) => !m.system));
    const cities = {};
    for (const u of people) if (u.city) cities[u.city] = (cities[u.city] || 0) + 1;
    const likes = db.swipes.filter((s) => isLike(s.action)).length;
    res.json({
      users: { total: people.length, seekers: people.filter((u) => u.role === 'seeker').length, hosts: people.filter((u) => u.role === 'host').length,
        verified: people.filter((u) => u.verified).length, banned: people.filter((u) => u.banned).length, online: people.filter((u) => isOnline(u.id)).length },
      swipes: { total: db.swipes.length, likes, supers: db.swipes.filter((s) => s.action === 'super').length, likeRate: db.swipes.length ? Math.round((likes / db.swipes.length) * 100) : 0 },
      matches: db.matches.length, messages: db.messages.filter((m) => !m.system).length,
      flagged: db.messages.filter((m) => m.flagged).length, openReports: db.reports.filter((r) => r.status === 'open').length,
      viewings: db.slots.filter((s) => s.bookedBy).length,
      days: days.map((d) => ({ day: d, signups: signups[d], matches: matches[d], messages: messages[d] })),
      cities: Object.entries(cities).sort((a, b) => b[1] - a[1]).map(([city, count]) => ({ city, count })),
    });
  });

  const adminUser = (u) => u && ({ ...brief(u), email: u.email, role: u.role, city: u.city, banned: !!u.banned, createdAt: u.createdAt, demo: !!u.demo,
    reports: db.reports.filter((r) => r.target === u.id).length });

  app.get('/api/admin/reports', ...admin, (req, res) => {
    res.json(db.reports.slice().sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1) || b.at - a.at)
      .map((r) => ({ ...r, from: adminUser(findUser(r.from)), target: adminUser(findUser(r.target)) })));
  });

  app.post('/api/admin/reports/:id', ...admin, (req, res) => {
    const r = db.reports.find((x) => x.id === req.params.id);
    if (!r) return fail(res, 404, 'Report not found.');
    if (req.body.action === 'ban') {
      const t = findUser(r.target);
      if (t) { t.banned = true; send([t.id], { type: 'banned' }); }
      db.reports.filter((x) => x.target === r.target).forEach((x) => { x.status = 'banned'; });
    } else r.status = 'dismissed';
    save();
    res.json({ ok: true });
  });

  app.get('/api/admin/flagged', ...admin, (req, res) => {
    res.json(db.messages.filter((m) => m.flagged).sort((a, b) => b.at - a.at).slice(0, 50)
      .map((m) => ({ id: m.id, text: m.text, at: m.at, from: adminUser(findUser(m.from)) })));
  });

  app.get('/api/admin/users', ...admin, (req, res) => {
    const q = String(req.query.q || '').toLowerCase().trim();
    res.json(db.users.filter((u) => u.role !== 'admin' && (!q || u.name.toLowerCase().includes(q) || u.email.includes(q) || (u.city || '').toLowerCase().includes(q)))
      .sort((a, b) => b.createdAt - a.createdAt).slice(0, 50).map(adminUser));
  });

  app.post('/api/admin/users/:id/ban', ...admin, (req, res) => {
    const u = findUser(req.params.id);
    if (!u || u.role === 'admin') return fail(res, 404, 'User not found.');
    u.banned = !!req.body.banned;
    if (u.banned) send([u.id], { type: 'banned' });
    save();
    res.json(adminUser(u));
  });

  app.use('/api', (req, res) => fail(res, 404, 'Not found.'));

  // ---------------------------------------------------------------- built client (production)
  const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'client', 'dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((err, req, res, next) => {
    if (err.type === 'entity.too.large') return fail(res, 413, 'That upload is too large.');
    if (err.type === 'entity.parse.failed') return fail(res, 400, 'Invalid request.');
    console.error(err);
    fail(res, 500, 'Something went wrong on our side.');
  });

  return app;
}
