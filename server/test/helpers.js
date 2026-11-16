// Starts the API on a random port with an in-memory database and the demo data.
process.env.DB_FILE = ':memory:';
process.env.NODE_ENV = 'test';

const http = await import('node:http');
const { createApp } = await import('../src/app.js');
const { seed } = await import('../src/seed.js');
const { db } = await import('../src/db.js');

export { db };

export async function startServer() {
  const log = console.log;
  console.log = () => {}; // keep test output clean
  seed();
  console.log = log;
  const app = createApp({ secret: 'test-secret' });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;

  async function call(path, { method = 'GET', body, token } = {}) {
    const res = await fetch(base + path, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json().catch(() => null) };
  }
  const login = async (email, password = 'demo1234') => (await call('/auth/login', { method: 'POST', body: { email, password } })).body.token;
  const register = async (data) => call('/auth/register', { method: 'POST', body: { password: 'password123', ...data } });

  return { call, login, register, close: () => new Promise((r) => server.close(r)) };
}

// A complete seeker or host profile that passes the onboarding checks.
export const seekerProfile = (extra = {}) => ({
  name: 'Testy', age: 22, city: 'Wien', languages: ['German'], interests: ['Cooking'],
  lifestyle: { smoker: false, pets: false, cleanliness: 4, schedule: 'flex', social: 'balanced' },
  seeker: { budgetMax: 600, moveIn: '', stay: 'long', districts: '', commute: 'tuwien' }, ...extra,
});
export const hostProfile = (extra = {}) => ({
  name: 'Hosty', age: 28, city: 'Wien', languages: ['German'], interests: ['Cooking'],
  lifestyle: { smoker: false, pets: false, cleanliness: 4, schedule: 'flex', social: 'balanced' },
  listing: { title: 'Test room', rent: 500, size: 15, district: '1070 Neubau', amenities: [], photos: [], description: '', meldezettel: true }, ...extra,
});
