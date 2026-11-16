// End-to-end API scenarios against a real server with an in-memory database.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { db, hostProfile, seekerProfile, startServer } from './helpers.js';

let s;
before(async () => { s = await startServer(); });
after(() => s.close());

async function newUser(role, profile, email) {
  const r = await s.register({ email: email || `${role}${Math.random().toString(36).slice(2, 8)}@test.at`, name: profile.name, role });
  assert.equal(r.status, 201);
  const token = r.body.token;
  const p = await s.call('/me', { method: 'PUT', token, body: profile });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  return { token, id: r.body.user.id };
}

describe('accounts', () => {
  test('register, log in, reject wrong password and duplicates', async () => {
    const r = await s.register({ email: 'Anna@Test.at', name: 'Anna', role: 'seeker' });
    assert.equal(r.status, 201);
    assert.equal(r.body.user.passwordHash, undefined);
    assert.deepEqual(r.body.user.missing, ['age', 'city', 'budget']);
    assert.equal((await s.register({ email: 'anna@test.at', name: 'Anna', role: 'seeker' })).status, 409);
    assert.equal((await s.call('/auth/login', { method: 'POST', body: { email: 'anna@test.at', password: 'nope' } })).status, 401);
    assert.ok(await s.login('anna@test.at', 'password123'));
  });

  test('protected routes need a token and a complete profile', async () => {
    assert.equal((await s.call('/me')).status, 401);
    const r = await s.register({ email: 'half@test.at', name: 'Half', role: 'seeker' });
    assert.equal((await s.call('/deck', { token: r.body.token })).status, 403);
  });

  test('public profiles never leak e-mail or password hash', async () => {
    const token = await s.login('jonas@demo.zamm');
    const deck = await s.call('/deck?city=all', { token });
    assert.equal(deck.status, 200);
    for (const c of deck.body.cards) {
      assert.equal(c.email, undefined);
      assert.equal(c.passwordHash, undefined);
      assert.equal(c.greeting, undefined);
      assert.ok(typeof c.score === 'number' && Array.isArray(c.reasons));
    }
  });
});

describe('swiping', () => {
  test('a mutual like creates exactly one match, a pass does not', async () => {
    const seeker = await newUser('seeker', seekerProfile({ name: 'Sami' }));
    const host = await newUser('host', hostProfile({ name: 'Hanna' }));
    let r = await s.call('/swipes', { method: 'POST', token: seeker.token, body: { targetId: host.id, action: 'like' } });
    assert.equal(r.body.match, null);
    r = await s.call('/swipes', { method: 'POST', token: host.token, body: { targetId: seeker.id, action: 'like' } });
    assert.ok(r.body.match?.id);
    assert.equal((await s.call('/swipes', { method: 'POST', token: host.token, body: { targetId: seeker.id, action: 'like' } })).status, 409);
    assert.equal((await s.call('/matches', { token: seeker.token })).body.length, 1);
    // matched profiles disappear from the deck
    const deck = await s.call('/deck?city=all', { token: seeker.token });
    assert.ok(!deck.body.cards.some((c) => c.id === host.id));
  });

  test('seekers cannot swipe on seekers', async () => {
    const a = await newUser('seeker', seekerProfile({ name: 'A' }));
    const b = await newUser('seeker', seekerProfile({ name: 'B' }));
    assert.equal((await s.call('/swipes', { method: 'POST', token: a.token, body: { targetId: b.id, action: 'like' } })).status, 400);
  });

  test('super-likes are limited to three per day and shown to the other side', async () => {
    const seeker = await newUser('seeker', seekerProfile({ name: 'Supi' }));
    const hosts = [];
    for (let i = 0; i < 4; i++) hosts.push(await newUser('host', hostProfile({ name: 'H' + i })));
    for (let i = 0; i < 3; i++) {
      const r = await s.call('/swipes', { method: 'POST', token: seeker.token, body: { targetId: hosts[i].id, action: 'super' } });
      assert.equal(r.status, 200);
      assert.equal(r.body.superLikesLeft, 2 - i);
    }
    assert.equal((await s.call('/swipes', { method: 'POST', token: seeker.token, body: { targetId: hosts[3].id, action: 'super' } })).status, 429);
    const deck = await s.call('/deck?city=all', { token: hosts[0].token });
    const card = deck.body.cards[0];
    assert.equal(card.id, seeker.id, 'super-likers come first');
    assert.equal(card.superLikedYou, true);
  });

  test('undo brings the last card back, but not after a match', async () => {
    const seeker = await newUser('seeker', seekerProfile({ name: 'Undo' }));
    const host = await newUser('host', hostProfile({ name: 'Hu' }));
    await s.call('/swipes', { method: 'POST', token: seeker.token, body: { targetId: host.id, action: 'pass' } });
    const r = await s.call('/swipes/last', { method: 'DELETE', token: seeker.token });
    assert.equal(r.body.user.id, host.id);
    const demo = db.users.find((u) => u.email === 'lena@demo.zamm'); // likes back automatically
    await s.call('/swipes', { method: 'POST', token: seeker.token, body: { targetId: demo.id, action: 'like' } });
    assert.equal((await s.call('/swipes/last', { method: 'DELETE', token: seeker.token })).status, 409);
  });

  test('filters narrow the deck', async () => {
    const seeker = await newUser('seeker', seekerProfile({ name: 'Filty' }));
    const deck = await s.call('/deck?city=all&maxRent=450&meldezettel=1&nonSmoker=1', { token: seeker.token });
    assert.ok(deck.body.cards.length > 0);
    for (const c of deck.body.cards) {
      assert.ok(c.listing.rent <= 450);
      assert.equal(c.listing.meldezettel, true);
      assert.equal(c.lifestyle.smoker, false);
    }
  });
});

describe('WG voting', () => {
  test('a match needs the majority of the WG', async () => {
    const owner = await newUser('host', hostProfile({ name: 'Owner' }));
    const code = (await s.call('/household', { token: owner.token })).body.inviteCode;
    const m1 = await s.register({ email: 'mate1@test.at', name: 'Mate1', role: 'seeker', inviteCode: code.toLowerCase() });
    const m2 = await s.register({ email: 'mate2@test.at', name: 'Mate2', role: 'seeker', inviteCode: code });
    assert.equal(m1.body.user.role, 'host', 'invite code makes you a flatmate');
    for (const m of [m1, m2]) await s.call('/me', { method: 'PUT', token: m.body.token, body: { name: 'Mate', age: 25, city: 'Graz' } });
    const hh = await s.call('/household', { token: m1.body.token });
    assert.equal(hh.body.members.length, 3);
    assert.equal(hh.body.needed, 2);
    assert.equal((await s.call('/me', { token: m1.body.token })).body.city, 'Wien', 'flatmates share the WG city');

    const seeker = await newUser('seeker', seekerProfile({ name: 'Wanted' }));
    // flatmates are not shown to seekers, only the main tenant's listing
    const deck = await s.call('/deck?city=all', { token: seeker.token });
    assert.ok(deck.body.cards.some((c) => c.id === owner.id && c.household.length === 2));
    assert.ok(!deck.body.cards.some((c) => c.id === m1.body.user.id));

    await s.call('/swipes', { method: 'POST', token: seeker.token, body: { targetId: owner.id, action: 'like' } });
    let r = await s.call('/swipes', { method: 'POST', token: m1.body.token, body: { targetId: seeker.id, action: 'like' } });
    assert.deepEqual(r.body.pending, { likes: 1, needed: 2 });
    const hostDeck = await s.call('/deck?city=all', { token: m2.body.token });
    const card = hostDeck.body.cards.find((c) => c.id === seeker.id);
    assert.equal(card.votes.find((v) => v.id === m1.body.user.id).vote, 'like');
    r = await s.call('/swipes', { method: 'POST', token: m2.body.token, body: { targetId: seeker.id, action: 'like' } });
    assert.ok(r.body.match?.id);

    // every flatmate can read and write in the chat
    const msg = await s.call(`/matches/${r.body.match.id}/messages`, { method: 'POST', token: owner.token, body: { text: 'Welcome!' } });
    assert.equal(msg.status, 201);
    const seen = await s.call(`/matches/${r.body.match.id}/messages`, { token: m1.body.token });
    assert.equal(seen.body.messages.at(-1).text, 'Welcome!');
  });

  test('a wrong invite code is rejected', async () => {
    const r = await s.register({ email: 'nope@test.at', name: 'Nope', role: 'host', inviteCode: 'XXXXXX' });
    assert.equal(r.status, 400);
  });
});

describe('chat, viewings and safety', () => {
  async function matched() {
    const seeker = await newUser('seeker', seekerProfile({ name: 'Chatty' }));
    const host = await newUser('host', hostProfile({ name: 'Viewy' }));
    await s.call('/swipes', { method: 'POST', token: seeker.token, body: { targetId: host.id, action: 'like' } });
    const r = await s.call('/swipes', { method: 'POST', token: host.token, body: { targetId: seeker.id, action: 'like' } });
    return { seeker, host, matchId: r.body.match.id };
  }

  test('scam messages are flagged, normal ones are not', async () => {
    const { host, matchId } = await matched();
    const bad = await s.call(`/matches/${matchId}/messages`, { method: 'POST', token: host.token, body: { text: 'I am abroad, send the deposit via Western Union' } });
    const ok = await s.call(`/matches/${matchId}/messages`, { method: 'POST', token: host.token, body: { text: 'See you on Thursday!' } });
    assert.equal(bad.body.flagged, true);
    assert.equal(ok.body.flagged, undefined);
  });

  test('read receipts: the other side sees when you read the chat', async () => {
    const { seeker, host, matchId } = await matched();
    await s.call(`/matches/${matchId}/messages`, { method: 'POST', token: seeker.token, body: { text: 'Hi' } });
    assert.equal((await s.call('/matches', { token: host.token })).body[0].unread, 1);
    await s.call(`/matches/${matchId}/messages`, { token: host.token });
    const view = await s.call(`/matches/${matchId}/messages`, { token: seeker.token });
    assert.ok(view.body.otherReadAt >= view.body.messages.at(-1).at);
  });

  test('viewing slots can be booked once, only by matches', async () => {
    const { seeker, host, matchId } = await matched();
    const tomorrow = Date.now() + 24 * 3600e3;
    const created = await s.call('/viewings', { method: 'POST', token: host.token, body: { starts: [tomorrow, tomorrow + 1800e3, Date.now() - 1000], minutes: 30 } });
    assert.equal(created.body.length, 2, 'past times are ignored');
    const slots = await s.call(`/matches/${matchId}/viewings`, { token: seeker.token });
    assert.equal(slots.body.length, 2);
    const book = await s.call(`/viewings/${slots.body[0].id}/book`, { method: 'POST', token: seeker.token });
    assert.equal(book.status, 200);
    // a stranger cannot book
    const stranger = await newUser('seeker', seekerProfile({ name: 'Stranger' }));
    assert.equal((await s.call(`/viewings/${slots.body[1].id}/book`, { method: 'POST', token: stranger.token })).status, 403);
    // switching to another slot frees the first one
    await s.call(`/viewings/${slots.body[1].id}/book`, { method: 'POST', token: seeker.token });
    const hostView = await s.call('/viewings', { token: host.token });
    assert.deepEqual(hostView.body.map((x) => !!x.bookedBy), [false, true]);
    const msgs = await s.call(`/matches/${matchId}/messages`, { token: host.token });
    assert.ok(msgs.body.messages.some((m) => m.system === 'viewing_booked'));
  });

  test('reviews need a match, reports reach the admin, bans lock the account', async () => {
    const { seeker, host } = await matched();
    const stranger = await newUser('seeker', seekerProfile({ name: 'Nobody' }));
    assert.equal((await s.call(`/users/${host.id}/reviews`, { method: 'POST', token: stranger.token, body: { stars: 1 } })).status, 403);
    const rev = await s.call(`/users/${host.id}/reviews`, { method: 'POST', token: seeker.token, body: { stars: 5, text: 'Great' } });
    assert.equal(rev.body.avg, 5);

    await s.call('/reports', { method: 'POST', token: seeker.token, body: { targetId: host.id, reason: 'scam', text: 'test' } });
    const admin = await s.login('admin@zamm.at', 'admin1234');
    assert.equal((await s.call('/admin/stats', { token: seeker.token })).status, 403, 'only admins');
    const reports = await s.call('/admin/reports', { token: admin });
    const report = reports.body.find((r) => r.target.id === host.id);
    await s.call('/admin/reports/' + report.id, { method: 'POST', token: admin, body: { action: 'ban' } });
    assert.equal((await s.call('/me', { token: host.token })).status, 403);
    const deck = await s.call('/deck?city=all', { token: stranger.token });
    assert.ok(!deck.body.cards.some((c) => c.id === host.id), 'banned users are hidden');
  });

  test('student verification with a code', async () => {
    const u = await newUser('seeker', seekerProfile({ name: 'Veri' }));
    assert.equal((await s.call('/verify/start', { method: 'POST', token: u.token, body: { email: 'me@gmail.com' } })).status, 400);
    const start = await s.call('/verify/start', { method: 'POST', token: u.token, body: { email: 'e1@student.tuwien.ac.at' } });
    assert.equal(start.body.institution, 'TU Wien');
    assert.equal((await s.call('/verify/confirm', { method: 'POST', token: u.token, body: { code: '000000' } })).status, 400);
    const ok = await s.call('/verify/confirm', { method: 'POST', token: u.token, body: { code: start.body.devCode } });
    assert.equal(ok.body.verified.institution, 'TU Wien');
  });

  test('price check and travel time appear on room cards', async () => {
    const seeker = await newUser('seeker', seekerProfile({ name: 'Pendler' }));
    const deck = await s.call('/deck?city=Wien', { token: seeker.token });
    const card = deck.body.cards.find((c) => c.travel && c.priceCheck);
    assert.ok(card, 'some Vienna room has both');
    assert.equal(card.travel.place, 'TU Wien');
    assert.equal(typeof card.priceCheck.diff, 'number');
  });

  test('after an unmatch the pair does not meet again', async () => {
    const { seeker, host, matchId } = await matched();
    await s.call('/matches/' + matchId, { method: 'DELETE', token: host.token });
    const hostDeck = await s.call('/deck?city=all', { token: host.token });
    const seekerDeck = await s.call('/deck?city=all', { token: seeker.token });
    assert.ok(!hostDeck.body.cards.some((c) => c.id === seeker.id));
    assert.ok(!seekerDeck.body.cards.some((c) => c.id === host.id));
  });

  test('deleting an account removes its data', async () => {
    const { seeker, matchId } = await matched();
    await s.call('/me', { method: 'DELETE', token: seeker.token });
    assert.ok(!db.users.some((u) => u.id === seeker.id));
    assert.ok(!db.matches.some((m) => m.id === matchId));
    assert.ok(!db.swipes.some((x) => x.from === seeker.id || x.to === seeker.id));
  });
});
