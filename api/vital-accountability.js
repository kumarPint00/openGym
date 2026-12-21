import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { createWindow } from './rate-limit.js';

const DAY = 86400000;
const token = () => randomBytes(16).toString('hex');
const validToken = value => typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
const fields = (obj, names) => obj && typeof obj === 'object' && !Array.isArray(obj)
  && Object.keys(obj).length === names.length && names.every(name => Object.hasOwn(obj, name));
const bad = (status, error) => ({ status, body: { error } });
const ok = body => ({ status: 200, body });
const unavailable = () => bad(404, 'This invitation is unavailable.');

export function createAccountabilityStore(dir, atomicWrite, userById, now = Date.now) {
  const file = path.join(dir, 'vital-accountability.json');
  const active = id => { const u = userById(id); return u && !u.disabled ? u : null; };
  // One service process owns this self-hosted file, like the existing profile store. A failed
  // write never mutates live state. Reading malformed storage fails closed, rather than resetting.
  const read = () => {
    let raw;
    try { raw = fs.readFileSync(file, 'utf8'); }
    catch (e) { if (e.code === 'ENOENT') return { codes: [], pairs: [] }; throw e; }
    const value = JSON.parse(raw);
    if (!Array.isArray(value.codes) || !Array.isArray(value.pairs)) throw new Error('invalid accountability store');
    return value;
  };
  const save = value => atomicWrite(file, JSON.stringify(value), 0o600);
  const prune = (value, at) => {
    value.codes = value.codes.filter(c => c.expires > at && active(c.user));
    value.pairs = value.pairs.filter(p => (p.accepted || p.blockedBy || p.expires > at) && active(p.from) && active(p.to));
    for (const p of value.pairs) p.snapshots = p.snapshots.filter(s => s.expires > at);
  };
  const view = (value, uid) => ({
    receive: value.codes.find(c => c.user === uid)?.code || null,
    partners: value.pairs.filter(p => (p.from === uid || p.to === uid) && (!p.blockedBy || p.blockedBy === uid)).map(p => {
      const peer = p.from === uid ? p.to : p.from;
      const snapshot = s => s && { days: s.days, goal: s.goal, expires: s.expires };
      return { id: p.id, name: active(peer).name, state: p.blockedBy ? 'blocked' : p.accepted ? 'connected' : p.from === uid ? 'sent' : 'received',
        own: snapshot(p.snapshots.find(s => s.user === uid)) || null,
        partner: snapshot(p.snapshots.find(s => s.user === peer)) || null };
    }),
  });
  return {
    sweep() {
      const value = read();
      const before = JSON.stringify(value);
      prune(value, now());
      if (JSON.stringify(value) !== before) save(value);
    },
    remove(uid) {
      const value = read();
      const next = { codes: value.codes.filter(c => c.user !== uid), pairs: value.pairs.filter(p => p.from !== uid && p.to !== uid) };
      if (next.codes.length !== value.codes.length || next.pairs.length !== value.pairs.length) save(next);
    },
    run(uid, input) {
      const at = now();
      const value = read();
      prune(value, at);
      if (input === undefined) return ok(view(value, uid));
      const { action } = input || {};
      if ((action === 'code' || action === 'closeCode') && fields(input, ['action'])) {
        value.codes = value.codes.filter(c => c.user !== uid);
        if (action === 'code') value.codes.push({ user: uid, code: token(), expires: at + DAY });
      } else if (action === 'invite' && fields(input, ['action', 'code']) && validToken(input.code)) {
        const receive = value.codes.find(c => c.code === input.code);
        if (!receive || receive.user === uid) return unavailable();
        const to = receive.user;
        if (value.pairs.some(p => (p.from === uid && p.to === to) || (p.from === to && p.to === uid))) return unavailable();
        const count = id => value.pairs.filter(p => p.blockedBy ? p.blockedBy === id : p.from === id || p.to === id).length;
        if (count(uid) >= 30 || count(to) >= 30 || value.pairs.length >= 5000) return unavailable();
        value.codes = value.codes.filter(c => c !== receive);
        value.pairs.push({ id: token(), from: uid, to, expires: at + 7 * DAY, snapshots: [] });
      } else if (['accept', 'disconnect', 'block', 'unblock', 'publish', 'withdraw'].includes(action)
          && fields(input, action === 'publish' ? ['action', 'id', 'days', 'goal'] : ['action', 'id']) && validToken(input.id)) {
        const p = value.pairs.find(row => row.id === input.id && (row.from === uid || row.to === uid));
        if (!p || (p.blockedBy ? p.blockedBy !== uid || action !== 'unblock' : action === 'unblock')) return unavailable();
        if (action === 'accept') {
          if (p.to !== uid || p.accepted) return unavailable();
          p.accepted = true;
        } else if (action === 'disconnect' || action === 'unblock') {
          value.pairs = value.pairs.filter(row => row !== p);
        } else if (action === 'block') {
          p.blockedBy = uid;
          p.snapshots = [];
          delete p.accepted;
        } else {
          if (!p.accepted) return unavailable();
          p.snapshots = p.snapshots.filter(s => s.user !== uid);
          if (action === 'publish') {
            const { days, goal } = input;
            if (!Number.isInteger(days) || days < 0 || days > 7 || !Number.isInteger(goal) || goal < 1 || goal > 7) {
              return bad(400, 'Only a seven-day training total and goal can be shared.');
            }
            p.snapshots.push({ user: uid, days, goal, expires: at + 7 * DAY });
          }
        }
      } else return bad(400, 'Invalid accountability action.');
      save(value);
      return ok(view(value, uid));
    },
  };
}

export function accountabilityRoutes({ store, json, readBody, readSession, wrongAccount, mismatch }) {
  const reads = createWindow({ max: 60, windowMs: 60000 });
  const rate = createWindow({ max: 20, windowMs: 60000 });
  const handle = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const user = readSession(req);
    if (!user) return json(res, 401, { error: 'not signed in' });
    if (wrongAccount(req, user)) return json(res, 409, mismatch);
    const write = req.method === 'POST';
    if ((write ? rate : reads).take(user.id)) return json(res, 429, { error: 'Please wait before making another change.' });
    const body = write ? await readBody(req, { maxBytes: 512 }) : undefined;
    if (readSession(req) !== user) return json(res, 401, { error: 'not signed in' });
    try {
      const result = store.run(user.id, body);
      return json(res, result.status, result.body);
    } catch {
      return json(res, 503, { error: 'Private accountability storage is unavailable.' });
    }
  };
  return {
    'GET /api/vital/accountability': handle,
    'POST /api/vital/accountability': handle,
  };
}
