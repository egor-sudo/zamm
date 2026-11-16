// WebSocket connection for live updates (messages, matches, read receipts,
// online status, bookings). Components subscribe with useLive().
import { useEffect, useRef } from 'react';

const listeners = new Set();
let ws = null, token = null, retry = 0, timer = null;

function open() {
  if (!token) return;
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/ws?token=${encodeURIComponent(token)}`);
  ws.onopen = () => { retry = 0; listeners.forEach((fn) => fn({ type: 'connected' })); };
  ws.onmessage = (e) => {
    let event;
    try { event = JSON.parse(e.data); } catch { return; }
    listeners.forEach((fn) => fn(event));
  };
  ws.onclose = (e) => {
    ws = null;
    if (!token || e.code === 4001) return;
    // reconnect with backoff: 1s, 2s, 4s … max 30s
    timer = setTimeout(open, Math.min(30_000, 1000 * 2 ** retry++));
  };
}

export function connectLive(t) {
  if (t === token && ws) return;
  disconnectLive();
  token = t;
  open();
}

export function disconnectLive() {
  token = null;
  clearTimeout(timer);
  if (ws) { ws.onclose = null; ws.close(); ws = null; }
}

export function useLive(handler) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const fn = (e) => ref.current(e);
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);
}
