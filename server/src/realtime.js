// WebSocket push: new messages, matches, read receipts, bookings and online status.
// Clients connect to /ws?token=<jwt>. One user may have several tabs open.
import { WebSocketServer } from 'ws';

const sockets = new Map(); // userId -> Set<WebSocket>
let onPresence = () => {};

export const isOnline = (id) => sockets.has(id);

export function send(userIds, event) {
  const data = JSON.stringify(event);
  for (const id of new Set(userIds)) {
    for (const ws of sockets.get(id) || []) if (ws.readyState === 1) ws.send(data);
  }
}

export function attachRealtime(server, { verify, presence }) {
  onPresence = presence || onPresence;
  const wss = new WebSocketServer({ server, path: '/ws' });
  wss.on('connection', (ws, req) => {
    const token = new URL(req.url, 'http://x').searchParams.get('token');
    const userId = verify(token);
    if (!userId) return ws.close(4001, 'unauthorized');

    const first = !sockets.has(userId);
    if (first) sockets.set(userId, new Set());
    sockets.get(userId).add(ws);
    if (first) onPresence(userId, true);

    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('close', () => {
      const set = sockets.get(userId);
      set?.delete(ws);
      if (set && !set.size) { sockets.delete(userId); onPresence(userId, false); }
    });
  });
  // drop dead connections so online status stays honest
  const timer = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) { ws.terminate(); continue; }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30_000);
  wss.on('close', () => clearInterval(timer));
  return wss;
}
