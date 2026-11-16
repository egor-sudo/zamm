// Tiny JSON-file database. Everything lives in memory and is flushed to disk
// shortly after each change. Swap this module for SQLite/Postgres later if needed:
// the rest of the server only uses `db`, `save()` and `uid()`.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const FILE = process.env.DB_FILE || path.join(here, '..', 'data', 'db.json');

export const db = { users: [], swipes: [], matches: [], messages: [], reviews: [], reports: [], slots: [] };

if (FILE !== ':memory:' && fs.existsSync(FILE)) {
  try {
    Object.assign(db, JSON.parse(fs.readFileSync(FILE, 'utf8')));
  } catch (e) {
    console.error('Could not read database file, starting empty:', e.message);
  }
}
// collections added in later versions
for (const k of ['reviews', 'reports', 'slots']) db[k] ||= [];

let timer = null;
function flush() {
  timer = null;
  if (FILE === ':memory:') return; // used by the automated tests
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, FILE); // atomic replace, so a crash never leaves a half-written file
}

export function save() {
  if (!timer) timer = setTimeout(flush, 150);
}

export function saveNow() {
  if (timer) clearTimeout(timer);
  flush();
}

export const uid = () => crypto.randomUUID();

process.on('SIGINT', () => { saveNow(); process.exit(0); });
process.on('SIGTERM', () => { saveNow(); process.exit(0); });
