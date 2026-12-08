// The Ghast service: accounts and public rooms.
//
// One fetch handler with no runtime dependencies, so the same code runs
// on Cloudflare Workers (D1 + R2) and, for local development and tests,
// on Node (SQLite + a folder). The app stays local-first: nothing reaches
// this service until someone signs in and makes a room public.

import { explorePage, notFoundPage, profilePage, roomPage } from './pages';

/** The subset of Cloudflare D1 this service uses. */
export interface Stmt { bind(...values: unknown[]): Stmt; first<T = any>(): Promise<T | null>; all<T = any>(): Promise<{ results: T[] }>; run(): Promise<unknown> }
export interface DB { prepare(sql: string): Stmt; batch(statements: Stmt[]): Promise<unknown> }
/** The subset of Cloudflare R2 this service uses. */
export interface Bucket {
  put(key: string, body: ArrayBuffer, opts?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer>; httpMetadata?: { contentType?: string } } | null>;
}
export interface Env { DB: DB; FILES: Bucket }

export interface PublicBlock {
  id: string; title: string; why: string; kind: string; body: string; link: string; project: string; madeAt: string;
  file: string; w?: number; h?: number; via?: { handle: string; slug: string; id: string }; connections?: number;
}
export interface PublicRoom { handle: string; name: string; slug: string; title: string; note: string; updatedAt: string; count: number; covers: string[]; blocks?: PublicBlock[] }
export interface Profile { handle: string; name: string; bio: string; joined: string; followers: number; following: number; rooms: PublicRoom[]; followed?: boolean }

const LIMITS = { blocks: 500, text: 4000, file: 10 * 1024 * 1024, json: 1024 * 1024 };
const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const RESERVED = new Set(['api', 'files', 'explore', 'about', 'login', 'signup', 'settings', 'admin', 'ghast', 'help', 'static', 'assets', 'www', 'u', 'room', 'rooms']);
const HANDLE = /^[a-z0-9][a-z0-9-]{1,29}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{0,59}$/;
const HASH = /^[a-f0-9]{64}$/;

class Fail extends Error { constructor(readonly status: number, message: string) { super(message); } }
const fail = (status: number, message: string): never => { throw new Fail(status, message); };
const now = () => new Date().toISOString();
const id = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (data: ArrayBuffer | string) => hex(await crypto.subtle.digest('SHA-256', typeof data === 'string' ? new TextEncoder().encode(data) : data));
const clip = (v: unknown, max = LIMITS.text) => (typeof v === 'string' ? v : '').slice(0, max);

export function slugify(title: string): string {
  return title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'room';
}

// Passwords: PBKDF2-SHA256, salted, 100k rounds (the most Workers allows).
const ROUNDS = 100_000;
async function derive(password: string, salt: Uint8Array, rounds: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: rounds }, key, 256));
}
async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ROUNDS}$${b64(salt)}$${b64(await derive(password, salt, ROUNDS))}`;
}
async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, rounds, salt, want] = stored.split('$');
  if (scheme !== 'pbkdf2') return false;
  const got = await derive(password, unb64(salt), Number(rounds)), expected = unb64(want);
  if (got.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got[i] ^ expected[i];
  return diff === 0;
}

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*', ...headers } });
const html = (body: string, status = 200) => new Response(body, { status, headers: {
  'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin',
  'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
} });

async function body<T = any>(req: Request): Promise<T> {
  const text = await req.text();
  if (text.length > LIMITS.json) fail(413, 'That is too much to send at once.');
  try { return JSON.parse(text || '{}'); } catch { return fail(400, 'That was not valid JSON.'); }
}

interface User { id: string; handle: string; email: string; name: string; bio: string; pass: string; created_at: string }

export function createApp(env: Env) {
  const db = env.DB;
  const one = <T = any>(sql: string, ...v: unknown[]) => db.prepare(sql).bind(...v).first<T>();
  const many = async <T = any>(sql: string, ...v: unknown[]) => (await db.prepare(sql).bind(...v).all<T>()).results;
  const run = (sql: string, ...v: unknown[]) => db.prepare(sql).bind(...v).run();

  async function who(req: Request): Promise<User | null> {
    const token = /^Bearer (.+)$/.exec(req.headers.get('authorization') ?? '')?.[1];
    if (!token) return null;
    return one<User>('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?', await sha256(token));
  }
  const need = async (req: Request) => (await who(req)) ?? fail(401, 'Sign in first.');
  async function session(user: User) {
    const token = b64(crypto.getRandomValues(new Uint8Array(32))).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' }[c]!));
    await run('INSERT INTO sessions (token_hash, user_id, created_at) VALUES (?, ?, ?)', await sha256(token), user.id, now());
    return { token, handle: user.handle, name: user.name };
  }

  async function roomsOf(where: string, values: unknown[], limit = 60): Promise<PublicRoom[]> {
    const rows = await many<any>(`SELECT r.id, r.slug, r.title, r.note, r.updated_at, u.handle, u.name,
      (SELECT COUNT(*) FROM blocks b WHERE b.room_id = r.id) AS count FROM rooms r JOIN users u ON u.id = r.user_id ${where} ORDER BY r.updated_at DESC LIMIT ${limit}`, ...values);
    const out: PublicRoom[] = [];
    for (const r of rows) {
      const covers = await many<{ file: string }>("SELECT file FROM blocks WHERE room_id = ? AND file != '' ORDER BY pos LIMIT 6", r.id);
      out.push({ handle: r.handle, name: r.name, slug: r.slug, title: r.title, note: r.note, updatedAt: r.updated_at, count: r.count, covers: covers.map(c => c.file) });
    }
    return out;
  }
  async function profile(handle: string, viewer: User | null): Promise<Profile | null> {
    const u = await one<User>('SELECT * FROM users WHERE handle = ?', handle);
    if (!u) return null;
    const followers = (await one<{ n: number }>('SELECT COUNT(*) AS n FROM follows WHERE followee = ?', u.id))!.n;
    const following = (await one<{ n: number }>('SELECT COUNT(*) AS n FROM follows WHERE follower = ?', u.id))!.n;
    const followed = viewer ? !!(await one('SELECT 1 AS x FROM follows WHERE follower = ? AND followee = ?', viewer.id, u.id)) : undefined;
    return { handle: u.handle, name: u.name, bio: u.bio, joined: u.created_at, followers, following, followed, rooms: await roomsOf('WHERE r.user_id = ?', [u.id]) };
  }
  async function room(handle: string, slug: string): Promise<PublicRoom | null> {
    const [r] = await roomsOf('WHERE u.handle = ? AND r.slug = ?', [handle, slug], 1);
    if (!r) return null;
    const row = await one<{ id: string }>('SELECT r.id FROM rooms r JOIN users u ON u.id = r.user_id WHERE u.handle = ? AND r.slug = ?', handle, slug);
    const rows = await many<any>(`SELECT b.*, (SELECT COUNT(*) FROM blocks c WHERE c.via_id = b.id AND c.via_handle = ? COLLATE NOCASE) AS connections FROM blocks b WHERE b.room_id = ? ORDER BY b.pos`, handle, row!.id);
    r.blocks = rows.map(b => ({ id: b.id, title: b.title, why: b.why, kind: b.kind, body: b.body, link: b.link, project: b.project, madeAt: b.made_at, file: b.file, w: b.w ?? undefined, h: b.h ?? undefined,
      via: b.via_handle ? { handle: b.via_handle, slug: b.via_slug, id: b.via_id } : undefined, connections: b.connections }));
    return r;
  }

  async function api(req: Request, parts: string[]): Promise<Response> {
    const m = req.method, [a, b, c] = parts;

    if (a === 'signup' && m === 'POST') {
      const p = await body(req);
      const handle = clip(p.handle, 40).trim().toLowerCase(), email = clip(p.email, 200).trim().toLowerCase(), password = clip(p.password, 200);
      if (!HANDLE.test(handle) || RESERVED.has(handle)) fail(400, 'Pick a handle of 2 to 30 letters, numbers or dashes.');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail(400, 'That email address doesn’t look right.');
      if (password.length < 8) fail(400, 'Use a password of at least 8 characters.');
      if (await one('SELECT 1 AS x FROM users WHERE handle = ?', handle)) fail(409, 'That handle is taken.');
      if (await one('SELECT 1 AS x FROM users WHERE email = ?', email)) fail(409, 'There is already an account with that email.');
      const user: User = { id: id(), handle, email, name: clip(p.name, 80).trim() || handle, bio: '', pass: await hashPassword(password), created_at: now() };
      await run('INSERT INTO users (id, handle, email, name, bio, pass, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', user.id, user.handle, user.email, user.name, user.bio, user.pass, user.created_at);
      return json(await session(user), 201);
    }
    if (a === 'login' && m === 'POST') {
      const p = await body(req);
      const who = clip(p.id ?? p.email ?? p.handle, 200).trim().toLowerCase();
      const user = await one<User>('SELECT * FROM users WHERE email = ? OR handle = ?', who, who);
      // Checked even when there is no such user, so the answer takes as long either way.
      const ok = await checkPassword(clip(p.password, 200), user?.pass ?? 'pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=');
      if (!user || !ok) fail(401, 'That handle or password isn’t right.');
      return json(await session(user!));
    }
    if (a === 'logout' && m === 'POST') {
      const token = /^Bearer (.+)$/.exec(req.headers.get('authorization') ?? '')?.[1];
      if (token) await run('DELETE FROM sessions WHERE token_hash = ?', await sha256(token));
      return json({ ok: true });
    }
    if (a === 'me') {
      const user = await need(req);
      if (m === 'PATCH') {
        const p = await body(req);
        await run('UPDATE users SET name = ?, bio = ? WHERE id = ?', clip(p.name ?? user.name, 80).trim() || user.handle, clip(p.bio ?? user.bio, 400), user.id);
      }
      if (m === 'DELETE') {
        const rooms = await many<{ id: string }>('SELECT id FROM rooms WHERE user_id = ?', user.id);
        await db.batch([
          ...rooms.map(r => db.prepare('DELETE FROM blocks WHERE room_id = ?').bind(r.id)),
          db.prepare('DELETE FROM rooms WHERE user_id = ?').bind(user.id), db.prepare('DELETE FROM follows WHERE follower = ? OR followee = ?').bind(user.id, user.id),
          db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id), db.prepare('DELETE FROM users WHERE id = ?').bind(user.id),
        ]);
        return json({ ok: true });
      }
      return json(await profile(user.handle, null));
    }

    // Files: pictures, addressed by the hash of their bytes, so the same picture is stored once.
    if (a === 'files' && b === 'missing' && m === 'POST') {
      await need(req);
      const hashes: string[] = ((await body(req)).hashes ?? []).filter((h: unknown) => typeof h === 'string' && HASH.test(h)).slice(0, LIMITS.blocks);
      const missing: string[] = [];
      for (const h of hashes) if (!(await one('SELECT 1 AS x FROM files WHERE hash = ?', h))) missing.push(h);
      return json({ missing });
    }
    if (a === 'files' && b && m === 'PUT') {
      const user = await need(req);
      const type = (req.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
      if (!IMAGE_TYPES.has(type)) fail(415, 'Only PNG, JPEG, WebP and GIF pictures can be published.');
      const bytes = await req.arrayBuffer();
      if (bytes.byteLength > LIMITS.file) fail(413, 'That picture is over 10 MB.');
      if (!HASH.test(b) || (await sha256(bytes)) !== b) fail(400, 'The picture did not arrive intact.');
      if (!(await one('SELECT 1 AS x FROM files WHERE hash = ?', b))) {
        await env.FILES.put(b, bytes, { httpMetadata: { contentType: type } });
        await run('INSERT INTO files (hash, user_id, type, size, created_at) VALUES (?, ?, ?, ?, ?)', b, user.id, type, bytes.byteLength, now());
      }
      return json({ ok: true, hash: b });
    }

    // Rooms
    if (a === 'rooms' && b && m === 'PUT') {
      const user = await need(req);
      if (!SLUG.test(b)) fail(400, 'That room address isn’t valid.');
      const p = await body(req);
      const title = clip(p.title, 120).trim() || fail(400, 'A room needs a name.');
      const list: any[] = Array.isArray(p.blocks) ? p.blocks.slice(0, LIMITS.blocks) : [];
      for (const k of list) if (k.file && !(HASH.test(k.file) && await one('SELECT 1 AS x FROM files WHERE hash = ?', k.file))) fail(400, 'A picture in this room has not been uploaded yet.');
      const existing = await one<{ id: string; created_at: string }>('SELECT id, created_at FROM rooms WHERE user_id = ? AND slug = ?', user.id, b);
      const roomID = existing?.id ?? id(), at = now();
      await db.batch([
        db.prepare('INSERT INTO rooms (id, user_id, slug, title, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET title = excluded.title, note = excluded.note, updated_at = excluded.updated_at')
          .bind(roomID, user.id, b, title, clip(p.note), existing?.created_at ?? at, at),
        db.prepare('DELETE FROM blocks WHERE room_id = ?').bind(roomID),
        ...list.map((k, i) => db.prepare('INSERT OR REPLACE INTO blocks (room_id, id, pos, title, why, kind, body, link, project, made_at, file, w, h, via_handle, via_slug, via_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(roomID, clip(k.id, 80) || id(), i, clip(k.title, 300), clip(k.why), clip(k.kind, 30) || 'capture', clip(k.body), /^https?:\/\//i.test(k.link ?? '') ? clip(k.link, 2000) : '', clip(k.project, 120), clip(k.madeAt, 40),
            clip(k.file, 64), Number.isFinite(k.w) ? Math.round(k.w) : null, Number.isFinite(k.h) ? Math.round(k.h) : null, clip(k.via?.handle, 40).toLowerCase(), clip(k.via?.slug, 60), clip(k.via?.id, 80))),
      ]);
      return json({ ok: true, handle: user.handle, slug: b, path: `/${user.handle}/${b}`, count: list.length });
    }
    if (a === 'rooms' && b && m === 'DELETE') {
      const user = await need(req);
      const r = await one<{ id: string }>('SELECT id FROM rooms WHERE user_id = ? AND slug = ?', user.id, b);
      if (r) await db.batch([db.prepare('DELETE FROM blocks WHERE room_id = ?').bind(r.id), db.prepare('DELETE FROM rooms WHERE id = ?').bind(r.id)]);
      return json({ ok: true });
    }

    // Reading
    if (a === 'explore' && m === 'GET') return json({ rooms: await roomsOf('WHERE (SELECT COUNT(*) FROM blocks b WHERE b.room_id = r.id) > 0', [], 48) });
    if (a === 'following' && m === 'GET') {
      const user = await need(req);
      const people = await many<{ handle: string; name: string }>('SELECT u.handle, u.name FROM follows f JOIN users u ON u.id = f.followee WHERE f.follower = ? ORDER BY f.created_at DESC', user.id);
      return json({ people, rooms: await roomsOf('WHERE r.user_id IN (SELECT followee FROM follows WHERE follower = ?)', [user.id]) });
    }
    if (a === 'u' && b && !c && m === 'GET') return json((await profile(b, await who(req))) ?? fail(404, 'Nobody has that handle.'));
    if (a === 'u' && b && c && m === 'GET') return json((await room(b, c)) ?? fail(404, 'That room isn’t public.'));
    if (a === 'follow' && b && (m === 'PUT' || m === 'DELETE')) {
      const user = await need(req);
      const them = (await one<User>('SELECT * FROM users WHERE handle = ?', b)) ?? fail(404, 'Nobody has that handle.');
      if (them.id === user.id) fail(400, 'That’s you.');
      if (m === 'PUT') await run('INSERT OR IGNORE INTO follows (follower, followee, created_at) VALUES (?, ?, ?)', user.id, them.id, now());
      else await run('DELETE FROM follows WHERE follower = ? AND followee = ?', user.id, them.id);
      return json({ ok: true, following: m === 'PUT' });
    }
    return fail(404, 'There is nothing at that address.');
  }

  return async function handle(req: Request): Promise<Response> {
    try {
      const url = new URL(req.url);
      const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE' } });
      if (parts[0] === 'api') return await api(req, parts.slice(1));
      if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405, 'Not here.');
      if (parts[0] === 'files' && parts[1] && HASH.test(parts[1])) {
        const f = await env.FILES.get(parts[1]);
        if (!f) return fail(404, 'No such picture.');
        const type = f.httpMetadata?.contentType ?? 'application/octet-stream';
        return new Response(await f.arrayBuffer(), { headers: { 'content-type': IMAGE_TYPES.has(type) ? type : 'application/octet-stream', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'access-control-allow-origin': '*' } });
      }
      if (!parts.length || parts[0] === 'explore') return html(explorePage(await roomsOf('WHERE (SELECT COUNT(*) FROM blocks b WHERE b.room_id = r.id) > 0', [], 48)));
      if (parts.length === 1) { const p = await profile(parts[0], null); return p ? html(profilePage(p)) : html(notFoundPage(), 404); }
      if (parts.length === 2) { const r = await room(parts[0], parts[1]); return r ? html(roomPage(r)) : html(notFoundPage(), 404); }
      return html(notFoundPage(), 404);
    } catch (e) {
      if (e instanceof Fail) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Something went wrong on our side.' }, 500);
    }
  };
}
