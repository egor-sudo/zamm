import http from 'http';
import { createApp, onPresence } from './app.js';
import { attachRealtime } from './realtime.js';
import { seed } from './seed.js';

const PORT = process.env.PORT || 3001;
const secret = process.env.JWT_SECRET || 'dev-only-secret-change-me';
if (!process.env.JWT_SECRET) console.warn('JWT_SECRET is not set: using an insecure development secret.');

seed();

const app = createApp({ secret });
const server = http.createServer(app);
attachRealtime(server, { verify: app.locals.verifyToken, presence: onPresence });

server.listen(PORT, () => console.log(`Zamm API listening on http://localhost:${PORT}`));
