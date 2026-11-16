# Zamm

Swipe-based flatshare (WG) matching for Austria. Room seekers swipe through rooms, WGs swipe through seekers;
when both sides like each other a chat opens and the seeker can book a viewing.

"Zamm" is Austrian dialect for "zusammen" (together).

## Run it

Requires Node.js 18 or newer.

```bash
npm install      # installs root, server and client
npm run dev      # API + WebSocket on :3001, website on http://localhost:5173
npm test         # 28 automated tests (server)
```

Production-style (one server serves API and website):

```bash
npm run build
JWT_SECRET=some-long-random-string npm start    # http://localhost:3001
```

`npm run reset-db` deletes the database; the demo data is re-created on the next start.

## Demo accounts

Password for all demo users: `demo1234`. The login page has buttons for the first four.

| Account | What it shows |
|---|---|
| `jonas@demo.zamm` | seeker in Wien |
| `lena@demo.zamm` | main tenant of a WG with Tom and Ines (invite code `LENA24`) |
| `tom@demo.zamm` | flatmate in Lena's WG, votes on seekers |
| `admin@zamm.at` / `admin1234` | admin panel |
| `richard@demo.zamm` | fake listing in Wien 1010 that triggers the scam warning when you match |
| `demo1@demo.zamm` … `demo100@demo.zamm` | generated profiles in nine cities |

About half of the demo users like you back immediately and send a greeting, so matches and chats can be shown
with a single browser. Real accounts only match when both sides agree. To show live chat, open two browsers
(e.g. Jonas in one, Lena in a private window).

## Features

**Basics**
- Sign-up and login (bcrypt, JWT), roles: seeker, host (WG), admin
- Onboarding wizard: about you, search or room, living together, WG quiz, study & work (CV)
- Swipe deck with drag, buttons or arrow keys; undo; city filter; profile sheet; match screen; chat; unmatch
- Edit profile with preview, delete account with all data

**WG-specific**
- **The whole WG decides**: flatmates join with an invite code; each swipes on their own; a match needs the
  majority of the WG (e.g. 2 of 3). Cards show how flatmates voted.
- **WG-Casting**: hosts publish viewing slots, matched seekers book one from the chat; bookings and cancellations
  appear as messages; "Viewings" page for both sides.
- **Price check**: rent per m² compared with the district (or city) average.
- **Travel time**: seekers choose where they go every day (university or city centre); cards show the estimated
  public-transport time. Calculated offline from district coordinates, no map API.
- **Meldezettel**: hosts say whether you can register your main residence; filterable.

**Trust & safety**
- **Verified students**: confirm a university e-mail (28 Austrian universities and FHs) with a 6-digit code.
  There is no mail server, so the code is shown in the app ("demo mode") and printed in the server log.
- **Reviews** from people you matched with (1–5 stars and text).
- **Scam detection**: messages with typical rental-scam patterns (money before viewing, landlord abroad,
  keys by post, Western Union, passport copies…) are flagged with a warning for the recipient.
- **Reports** and an **admin panel**: statistics, 14-day chart, reports with dismiss/ban, flagged messages, user search with ban/unban.

**Swiping & chat**
- **Super-Like** (3 per day, swipe up or star button); super-likers are shown first with a badge
- **Filters**: rent, size, date, Meldezettel, non-smokers, pets, verified, gender, budget
- **"Why you fit"**: every score is explained (budget, lifestyle, quiz, shared interests and languages)
- **WG quiz**: 10 questions about everyday WG life, compared side by side and part of the score
- **Real-time** via WebSocket: new messages, matches, read receipts, online status, bookings (polling as fallback)
- **Message templates** for the first messages

**Interface**
- German and English (switch in the top bar), dark mode, responsive (bottom tab bar on phones)

## Tech

| Part     | Stack |
|----------|-------|
| Frontend | React 18, React Router, Vite, plain CSS (custom properties for themes) |
| Backend  | Node.js, Express, ws (WebSocket), bcryptjs, jsonwebtoken |
| Storage  | JSON file (`server/data/db.json`), see `db.js` |
| Tests    | `node:test` (built into Node), no extra dependencies |

```
client/src
  App.jsx               routes, auth context, route guards
  api.js                fetch wrapper, token storage, image resize
  live.js               WebSocket client with reconnect, useLive() hook
  prefs.jsx, i18n.js    language + theme context, German/English texts
  options.js            cities, interests, quiz keys, date helpers
  components/           Layout, SwipeCard, ProfileDetail, ProfileEditor, Cover
  pages/                Landing, Auth, Onboarding, Discover, Matches, Chat, Viewings, Profile, Admin
  styles.css
server/src
  index.js              starts HTTP + WebSocket server
  app.js                REST API (createApp, used by the tests)
  realtime.js           WebSocket push and online status
  profile.js            validation, public/private views, fit score with reasons, quiz similarity
  geo.js                district/university coordinates, travel-time estimate
  scam.js               scam message patterns
  verify.js             university e-mail domains
  db.js                 JSON-file storage (":memory:" for tests)
  seed.js, generated.js, demo-extras.js, art.js   demo data and SVG illustrations
server/test
  unit.test.js          validation, scoring, quiz, scam detection, travel time, domains
  api.test.js           accounts, swiping, super-likes, filters, WG majority, chat, viewings, reviews, bans, verification
```

## API

All routes except register/login/places need `Authorization: Bearer <token>`.
Live events: connect to `/ws?token=<token>`; events have a `type` (`message`, `match`, `unmatch`, `read`,
`presence`, `viewings`, `household`, `superlike`, `banned`).

| Method | Route | Purpose |
|---|---|---|
| POST | /api/auth/register | `{email, password, name, role, inviteCode?}` |
| POST | /api/auth/login | log in |
| GET | /api/places | commute targets (universities, city centres) |
| GET/PUT/DELETE | /api/me | own profile / update / delete account |
| POST | /api/verify/start, /api/verify/confirm | university e-mail verification |
| GET | /api/household | WG members, invite code, majority |
| POST | /api/household/code | new invite code (main tenant) |
| DELETE | /api/household/members/:id | remove a flatmate / leave the WG |
| GET | /api/deck | cards to swipe; query: `city maxRent minSize availableBy meldezettel minBudget moveBy gender nonSmoker pets verified` |
| POST | /api/swipes | `{targetId, action: like, pass or super}` → match / pending votes |
| DELETE | /api/swipes/last | undo |
| GET | /api/users/:id | public profile |
| POST | /api/users/:id/reviews | review someone you matched with |
| POST | /api/reports | report a profile |
| GET | /api/matches | matches with last message, unread count, online status |
| GET/POST | /api/matches/:id/messages | conversation (marks as read) / send |
| DELETE | /api/matches/:id | unmatch |
| GET | /api/matches/:id/viewings | free viewing slots of that WG |
| GET/POST | /api/viewings | own slots or bookings / create slots |
| DELETE | /api/viewings/:id | delete a slot (host) |
| POST/DELETE | /api/viewings/:id/book | book / cancel (seeker) |
| GET | /api/admin/stats, /reports, /flagged, /users | admin data |
| POST | /api/admin/reports/:id, /api/admin/users/:id/ban | resolve report, ban/unban |

## Known limits (good material for "future work")

- Storage is a JSON file: fine for a course project, replace `db.js` with PostgreSQL/SQLite for real use
- Verification codes are shown in the app instead of being e-mailed
- Travel times are straight-line estimates, not real timetables
- The scam detector is a list of patterns, not a trained model
- No password reset; the token lives in `localStorage` (an httpOnly cookie would be safer)
- Client has no automated tests yet (the server has 28)
