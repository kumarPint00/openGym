import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { createWindow } from './rate-limit.js';

const DAY = 86400000;
const ROOM_TTL = 2 * 60 * 60 * 1000;
const ROOM_INVITE_TTL = 15 * 60 * 1000;
const PROGRESS_TTL = 5 * 60 * 1000;
const CHEERS = ['nice', 'keepGoing', 'wellDone'];
const connectedActions = ['roomInvite', 'roomAccept', 'roomEnd', 'roomProgress', 'roomClear', 'roomCheer',
  'challengeInvite', 'challengeAccept', 'challengeEnd', 'challengeScore', 'challengeClear'];
const dayKey = at => new Date(at).toISOString().slice(0, 10);
const dayStart = at => Math.floor(at / DAY) * DAY;
const sessionView = (session, uid, peer, challenge = false, at = 0) => {
  if (!session) return null;
  const state = session.accepted ? 'active' : session.from === uid ? 'sent' : 'received';
  const score = id => session.scores?.find(s => s.user === id)?.days ?? null;
  const progress = id => { const p = session.progress?.find(s => s.user === id); return p ? { done: p.done, total: p.total, expires: p.expires } : null; };
  const cheer = id => session.cheers?.find(s => s.user === id)?.kind || null;
  return { id: session.id, state, expires: session.expires, ...(state !== 'active' ? {} : challenge
    ? { start: dayKey(session.start), through: dayKey(Math.min(at, session.expires - 1)), end: dayKey(session.expires - 1), own: score(uid), partner: score(peer) }
    : { own: progress(uid), partner: progress(peer), ownCheer: cheer(uid), partnerCheer: cheer(peer) }) };
};

function applyConnected(value, uid, input, at) {
  const { action, id } = input;
  const challenge = action.startsWith('challenge');
  const kind = challenge ? 'challenge' : 'room';
  const verb = action.slice(kind.length);
  const names = verb === 'Invite' ? ['action', 'id'] : ['action', 'id', 'session'];
  if (verb === 'Progress') names.push('done', 'total');
  if (verb === 'Cheer') names.push('kind');
  if (verb === 'Score') names.push('days');
  if (!fields(input, names) || !validToken(id) || (verb !== 'Invite' && !validToken(input.session))) return bad(400, 'Invalid private session action.');
  const p = value.pairs.find(row => row.id === id && (row.from === uid || row.to === uid) && row.accepted && !row.blockedBy);
  if (!p) return unavailable();
  if (verb === 'Invite') {
    if (p[kind]) return bad(409, 'A private session is already pending or active. Refresh.');
    p[kind] = { id: token(), from: uid, expires: at + (challenge ? DAY : ROOM_INVITE_TTL) };
    return;
  }
  const session = p[kind];
  if (!session || session.id !== input.session) return unavailable();
  if (verb === 'End') { delete p[kind]; return; }
  if (verb === 'Accept') {
    if (session.accepted || session.from === uid) return unavailable();
    session.accepted = true;
    if (challenge) {
      session.start = dayStart(at);
      session.expires = session.start + 7 * DAY;
      session.scores = [];
    } else {
      session.expires = at + ROOM_TTL;
      session.progress = [];
      session.cheers = [];
    }
    return;
  }
  if (!session.accepted) return unavailable();
  if (challenge) {
    if (verb === 'Score') {
      const max = Math.min(7, Math.floor((dayStart(at) - session.start) / DAY) + 1);
      if (!Number.isInteger(input.days) || input.days < 0 || input.days > max) return bad(400, 'Only completed training days in the challenge window can be shared.');
    }
    session.scores = session.scores.filter(s => s.user !== uid);
    if (verb === 'Score') session.scores.push({ user: uid, days: input.days });
  } else if (verb === 'Cheer') {
    if (!CHEERS.includes(input.kind)) return bad(400, 'Only a preset encouragement can be shared.');
    session.cheers = session.cheers.filter(s => s.user !== uid);
    session.cheers.push({ user: uid, kind: input.kind });
  } else {
    if (verb === 'Progress' && (!Number.isInteger(input.done) || !Number.isInteger(input.total)
        || input.total < 1 || input.total > 200 || input.done < 0 || input.done > input.total)) return bad(400, 'Only completed and total set counts can be shared.');
    session.progress = session.progress.filter(s => s.user !== uid);
    if (verb === 'Progress') session.progress.push({ user: uid, done: input.done, total: input.total, expires: Math.min(session.expires, at + PROGRESS_TTL) });
  }
}

const token = () => randomBytes(16).toString('hex');
const validToken = value => typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
const fields = (obj, names) => obj && typeof obj === 'object' && !Array.isArray(obj)
  && Object.keys(obj).length === names.length && names.every(name => Object.hasOwn(obj, name));
const bad = (status, error) => ({ status, body: { error } });
const ok = body => ({ status: 200, body });
const unavailable = () => bad(404, 'This invitation is unavailable.');

export function createAccountabilityStore(dir, atomicWrite, userById, now = Date.now, connectedOn = false) {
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
    for (const p of value.pairs) {
      p.snapshots = p.snapshots.filter(s => s.expires > at);
      for (const kind of ['room', 'challenge']) {
        if (p[kind] && (!connectedOn || !p.accepted || p.blockedBy || p[kind].expires <= at)) delete p[kind];
      }
      if (p.room?.progress) p.room.progress = p.room.progress.filter(s => s.expires > at);
    }
  };
  const view = (value, uid, at = now()) => ({
    receive: value.codes.find(c => c.user === uid)?.code || null,
    partners: value.pairs.filter(p => (p.from === uid || p.to === uid) && (!p.blockedBy || p.blockedBy === uid)).map(p => {
      const peer = p.from === uid ? p.to : p.from;
      const snapshot = s => s && { days: s.days, goal: s.goal, expires: s.expires };
      return { id: p.id, name: active(peer).name, state: p.blockedBy ? 'blocked' : p.accepted ? 'connected' : p.from === uid ? 'sent' : 'received',
        own: snapshot(p.snapshots.find(s => s.user === uid)) || null,
        partner: snapshot(p.snapshots.find(s => s.user === peer)) || null,
        ...(connectedOn && p.accepted && !p.blockedBy ? { room: sessionView(p.room, uid, peer), challenge: sessionView(p.challenge, uid, peer, true, at) } : {}) };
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
      if (connectedActions.includes(action)) {
        if (!connectedOn) return unavailable();
        const rejected = applyConnected(value, uid, input, at);
        if (rejected) return rejected;
      } else if ((action === 'code' || action === 'closeCode') && fields(input, ['action'])) {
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
          delete p.room;
          delete p.challenge;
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
