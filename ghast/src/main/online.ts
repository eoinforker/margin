// The app's side of the Ghast service. Nothing here runs until someone
// signs in, and nothing is sent until they make a room public: then that
// room's blocks, and only those, are uploaded.

import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { net, safeStorage } from 'electron';
import { ROOMS_KEY, Room, roomEntries } from '../core/rooms';
import { Archive } from '../core/store';
import { Entry, KIND_LABEL, displayTitle, newEntry } from '../core/types';

export interface Account { url: string; handle: string; name: string }
export interface RemoteBlock { id: string; title: string; why: string; kind: string; body: string; link: string; project: string; madeAt: string; file: string; w?: number; h?: number; via?: { handle: string; slug: string; id: string } }

/** Why the service didn't answer as hoped: it couldn't be reached, the session is over, the thing is gone, or it said no. */
export type Trouble = 'unreachable' | 'signed-out' | 'missing' | 'refused';
const trouble = (message: string, code: Trouble, more: Record<string, unknown> = {}) => Object.assign(new Error(message), { code, more });

/** Where the Ghast service lives. Tests never reach it: they run their own copy. */
const SERVICE = 'https://ghast.eoinfr7.workers.dev';

const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
const clean = (url: string) => {
  // What was typed may be anything; say so in words rather than hand back the parser's "Invalid URL".
  let u: URL | undefined;
  try { u = new URL(/^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`); } catch { /* said below */ }
  if (!u?.hostname) throw trouble('That doesn’t read as a service address. It looks like ghast.example.com.', 'refused');
  // A password is about to be sent there. In the clear, that is only all right to a service on this computer.
  if (u.protocol === 'http:' && !LOCAL.test(u.hostname)) throw trouble('That address starts with http://, which would send your password in the open. Use https://.', 'refused');
  return u.origin;
};
const LOCAL = /^(localhost|127(\.\d{1,3}){3}|\[::1\])$/i;
const HASH = /^[a-f0-9]{64}$/;
/** The most a kept picture may weigh: what the service itself accepts, with room to spare. */
const KEEP_BYTES = 12 * 1024 * 1024;
const web = (v: unknown) => { if (typeof v !== 'string') return ''; try { return /^https?:$/.test(new URL(v).protocol) ? v : ''; } catch { return ''; } };
const text = (v: unknown, n: number) => typeof v === 'string' ? v.slice(0, n) : '';
const addr = (v: unknown) => typeof v === 'string' && /^[\w-]{1,80}$/.test(v) ? v : '';

/** What a service says it can do: without a sender it can't confirm an address or reset a password, so those aren't offered. */
export interface ServiceStatus { email: boolean; reportReasons: string[] }
/** What only the person signed in is told about their own account. */
export interface Mine { email: string; emailVerified: boolean; usage?: { bytes: number; rooms: number }; limits?: { accountBytes: number; rooms: number } }
const slug = (title: string) => title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'room';

export class Online {
  constructor(private archive: Archive, private changed: () => void) {}

  get account(): Account | null {
    const s = this.archive.settings.service;
    return s?.token ? { url: s.url, handle: s.handle, name: s.name ?? s.handle } : null;
  }
  get defaultURL(): string { return process.env.GHAST_SERVICE || this.archive.settings.service?.url || (process.env.GHAST_TEST ? '' : SERVICE); }

  private token(): string | null {
    const t = this.archive.settings.service?.token;
    if (!t) return null;
    if (!t.startsWith('enc:')) return t;
    try { return safeStorage.decryptString(Buffer.from(t.slice(4), 'base64')); } catch { return null; }
  }
  private seal(token: string): string {
    try { if (safeStorage.isEncryptionAvailable()) return 'enc:' + safeStorage.encryptString(token).toString('base64'); } catch { /* fall through */ }
    return token;
  }

  private async req<T = any>(base: string, method: string, pathname: string, body?: unknown, raw?: { bytes: Buffer; type: string }): Promise<T> {
    const token = this.token();
    let res: Response;
    try {
      res = await net.fetch(base + pathname, {
        method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(raw ? { 'content-type': raw.type } : body !== undefined ? { 'content-type': 'application/json' } : {}) },
        body: raw ? new Uint8Array(raw.bytes) : body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch { throw trouble('Ghast couldn’t reach the service. Check the address and your connection.', 'unreachable'); }
    const data: any = await res.json().catch(() => ({}));
    if (res.status === 401 && token && pathname !== '/api/login') { this.forget(); throw trouble('You’ve been signed out. Sign in again.', 'signed-out'); }
    if (res.status === 429) throw trouble(data.error || 'Too many tries. Wait a little and try again.', 'refused', data);
    // 501 is the service saying it has no way to do this (no email sender); that is a no, not an outage.
    if (!res.ok) throw trouble(data.error || `The service answered ${res.status}.`, res.status === 404 || res.status === 410 ? 'missing' : res.status >= 500 && res.status !== 501 ? 'unreachable' : 'refused', data);
    return data;
  }
  private base(): string { const a = this.account; if (!a) throw new Error('Sign in first.'); return a.url; }
  private forget() { const s = this.archive.settings.service; this.archive.saveSettings({ service: s ? { url: s.url, handle: '', token: '' } : undefined }); this.changed(); }

  async signUp(url: string, handle: string, email: string, password: string, name: string): Promise<Account> {
    const base = clean(url);
    this.archive.saveSettings({ service: { url: base, handle: '', token: '' } });
    const r = await this.req(base, 'POST', '/api/signup', { handle, email, password, name });
    return this.keepSession(base, r);
  }
  async signIn(url: string, id: string, password: string): Promise<Account> {
    const base = clean(url);
    this.archive.saveSettings({ service: { url: base, handle: '', token: '' } });
    const r = await this.req(base, 'POST', '/api/login', { id, password });
    return this.keepSession(base, r);
  }
  private keepSession(url: string, r: { token: string; handle: string; name: string; mail?: string; emailVerified?: boolean }): Account & { mail?: string } {
    this.archive.saveSettings({ service: { url, handle: r.handle, name: r.name, token: this.seal(r.token) } });
    this.changed();
    // "sent" after signing up: a link to confirm the address is on its way, and the window says so.
    return { ...this.account!, mail: typeof r.mail === 'string' ? r.mail : undefined };
  }
  async signOut() { try { await this.req(this.base(), 'POST', '/api/logout', {}); } catch { /* signed out here regardless */ } this.forget(); }
  /** Ends every session of the account, on every computer, this one included. Unlike signing out here, it has to reach the service to mean anything. */
  async signOutEverywhere() { await this.req(this.base(), 'POST', '/api/logout/all', {}); this.forget(); }

  /** What the service at an address can do. An older service that doesn't say is taken to do neither. */
  async status(url?: string): Promise<ServiceStatus> {
    const base = url ? clean(url) : this.account?.url || this.defaultURL;
    if (!base) throw trouble('No service address yet.', 'refused');
    const r = await this.req<any>(base, 'GET', '/api/status').catch(e => { if (e?.code === 'missing') return {}; throw e; });
    return { email: r?.email === true, reportReasons: Array.isArray(r?.reportReasons) ? r.reportReasons.filter((x: unknown) => typeof x === 'string').slice(0, 12) : [] };
  }
  /** Asks for a link to choose a new password. The answer is the same whether or not the address has an account. */
  async forgot(url: string, email: string): Promise<{ message: string }> {
    const r = await this.req<{ message?: string }>(clean(url), 'POST', '/api/password/forgot', { email });
    return { message: text(r.message, 200) || 'If there is an account with that address, a link is on its way.' };
  }
  /** Your own account as only you are told it: the address, and whether it has been confirmed. */
  async mine(): Promise<Mine> {
    const r = await this.req<any>(this.base(), 'GET', '/api/me');
    return { email: text(r.email, 200), emailVerified: r.emailVerified === true, usage: r.usage, limits: r.limits };
  }
  async sendVerify(): Promise<{ emailVerified: boolean }> { const r = await this.req<any>(this.base(), 'POST', '/api/verify/send', {}); return { emailVerified: r.emailVerified === true }; }
  /** A new password. The service ends every other session and hands back a new one for this computer. */
  async changePassword(current: string, password: string): Promise<Account> {
    const base = this.base();
    return this.keepSession(base, await this.req(base, 'POST', '/api/me/password', { current, password }));
  }
  /** Deletes the account and everything public under it. What is on this computer stays; its rooms just stop being public. */
  async deleteAccount(): Promise<void> {
    await this.req(this.base(), 'DELETE', '/api/me');
    this.archive.themes[ROOMS_KEY] = { groups: this.rooms().map(r => r.pub ? { ...r, pub: undefined } : r), touched: true };
    this.archive.saveThemes();
    this.forget();
  }
  /** Tells whoever runs the service about a public room. Signing in isn't needed. */
  report(handle: string, slug: string, reason: string, details: string, block?: string) {
    const base = this.account?.url || this.defaultURL;
    if (!base) throw trouble('No service address yet.', 'refused');
    return this.req(base, 'POST', '/api/report', { handle: addr(handle), slug: addr(slug), reason: text(reason, 40), details: text(details, 2000), ...(block ? { block: text(block, 80) } : {}) }).then(() => ({ ok: true }));
  }

  private rooms(): Room[] { return this.archive.themes[ROOMS_KEY]?.groups ?? []; }
  private saveRoom(id: string, patch: Partial<Room>) {
    this.archive.themes[ROOMS_KEY] = { groups: this.rooms().map(r => r.id === id ? { ...r, ...patch } : r), touched: true };
    this.archive.saveThemes(); this.changed();
  }

  /** Makes a room public, or brings its public copy up to date. Uploads only pictures the service doesn't have. */
  async publish(roomID: string): Promise<{ url: string; count: number; skipped: number; dropped: number }> {
    const base = this.base(), room = this.rooms().find(r => r.id === roomID);
    if (!room) throw new Error('That room is gone.');
    const entries = roomEntries(room, this.archive.entries);
    const files = new Map<string, { hash: string; bytes: Buffer; type: string }>();
    let skipped = 0;
    for (const e of entries) {
      if (!e.imageFile) continue;
      const file = this.archive.mediaPath(e.imageFile), type = TYPES[path.extname(e.imageFile).slice(1).toLowerCase()];
      if (!file || !type) { skipped++; continue; }
      const bytes = fs.readFileSync(file);
      if (bytes.length > 10 * 1024 * 1024) { skipped++; continue; }
      files.set(e.id, { hash: createHash('sha256').update(bytes).digest('hex'), bytes, type });
    }
    const hashes = [...new Set([...files.values()].map(f => f.hash))];
    const { missing } = hashes.length ? await this.req<{ missing: string[] }>(base, 'POST', '/api/files/missing', { hashes }) : { missing: [] as string[] };
    // A file named .png that isn't a picture inside is refused by the service. That is one block without its picture, not a room that can't be public.
    const refused = new Set<string>();
    for (const h of missing) {
      const f = [...files.values()].find(f => f.hash === h)!;
      await this.req(base, 'PUT', `/api/files/${h}`, undefined, { bytes: f.bytes, type: f.type }).catch(e => { if (e?.more?.notAPicture) refused.add(h); else throw e; });
    }
    for (const [id, f] of files) if (refused.has(f.hash)) { files.delete(id); skipped++; }
    const blocks = entries.map((e: Entry) => ({
      id: e.id, title: displayTitle(e), why: e.via ? '' : e.rationale, kind: KIND_LABEL[e.kind], body: e.kind === 'text' || e.kind === 'note' || e.kind === 'decision' ? e.body : '',
      link: e.via ? '' : e.link, project: e.via ? '' : e.project, madeAt: e.createdAt, file: files.get(e.id)?.hash ?? '', w: e.width, h: e.height, via: e.via,
    }));
    const address = room.pub?.slug ?? slug(room.title);
    const r = await this.req<{ path: string; count: number; dropped?: number }>(base, 'PUT', `/api/rooms/${address}`, { title: room.title, note: room.note ?? '', blocks });
    const url = base + r.path;
    this.saveRoom(roomID, { pub: { slug: address, url, at: new Date().toISOString() } });
    return { url, count: r.count, skipped, dropped: Number(r.dropped) || 0 };
  }
  async unpublish(roomID: string) {
    const room = this.rooms().find(r => r.id === roomID);
    // A page that is already gone is as private as it gets: carry on and forget the address.
    if (room?.pub) await this.req(this.base(), 'DELETE', `/api/rooms/${room.pub.slug}`).catch(e => { if (e?.code !== 'missing') throw e; });
    this.saveRoom(roomID, { pub: undefined });
  }

  /** Reads from the service: explore, a profile, a room, who you follow. */
  get(pathname: string) {
    if (!/^\/api\/(explore|following|followers|me|status|u\/[\w-]+(\/[\w-]+(\/[\w.:%-]+)?)?)$/.test(pathname)) throw new Error('Ghast doesn’t read that.');
    const base = this.account?.url || this.defaultURL;
    if (!base) throw new Error('No service address yet.');
    return this.req(base, 'GET', pathname);
  }
  follow(handle: string, on: boolean) { return this.req(this.base(), on ? 'PUT' : 'DELETE', `/api/follow/${encodeURIComponent(handle)}`, on ? {} : undefined); }
  /** Changes the name and the few words shown on your own page. The name is kept here too, so the window shows it at once. */
  async saveProfile(name: string, bio: string): Promise<{ name: string; bio: string }> {
    const r = await this.req<{ name: string; bio: string }>(this.base(), 'PATCH', '/api/me', { name, bio });
    const s = this.archive.settings.service;
    if (s && r.name && r.name !== s.name) { this.archive.saveSettings({ service: { ...s, name: r.name } }); this.changed(); }
    return { name: r.name, bio: r.bio };
  }
  fileURL(hash: string): string | null { const base = this.account?.url || this.defaultURL; return base && HASH.test(hash) ? `${base}/files/${hash}` : null; }

  /** Keeps someone else's block: a copy in your archive, marked with where it came from, and put in a room if you name one. */
  async keep(block: RemoteBlock, from: { handle: string; slug: string; title: string }, project: string, roomID?: string): Promise<Entry> {
    const base = this.account?.url || this.defaultURL;
    // Everything here came from someone else's page by way of the window. It is read as that: text is text, a link is a web address or nothing, a picture is a hash.
    const handle = addr(from?.handle), room = addr(from?.slug);
    if (!handle || !room || !block || typeof block !== 'object') throw trouble('That block can’t be kept.', 'refused');
    const id = text(block.id, 80), link = web(block.link), file = typeof block.file === 'string' && HASH.test(block.file) ? block.file : '';
    const title = text(block.title, 300), why = text(block.why, 4000), body = text(block.body, 100_000), roomTitle = text(from.title, 200);
    const via = block.via && addr(block.via.handle) && addr(block.via.slug) ? { handle: block.via.handle, slug: block.via.slug, id: text(block.via.id, 80) } : { handle, slug: room, id };
    const e = newEntry(file ? 'capture' : link ? 'link' : 'note', project);
    e.title = title; e.origin = 'import'; e.sourceApp = `@${handle}`; e.label = `${roomTitle} · @${handle}`;
    e.link = link || `${base}/${handle}/${room}#${encodeURIComponent(id)}`;
    e.body = body || (why.trim() ? `@${handle}: “${why.trim()}”` : '');
    e.via = via;
    if (file) {
      const res = await net.fetch(`${base}/files/${file}`);
      const ext = EXT[(res.headers.get('content-type') ?? '').split(';')[0].trim()];
      // Only one of the four kinds of picture, and no larger than a picture gets: anything else is kept without it.
      if (res.ok && ext && !(Number(res.headers.get('content-length')) > KEEP_BYTES)) {
        const bytes = Buffer.from(await res.arrayBuffer());
        if (bytes.length <= KEEP_BYTES) {
          const to = this.archive.newMediaPath(ext);
          fs.writeFileSync(to, bytes);
          e.imageFile = path.basename(to);
          if (Number.isFinite(block.w) && Number.isFinite(block.h)) { e.width = block.w; e.height = block.h; }
        }
      }
    }
    this.archive.add(e);
    if (roomID) this.saveRoom(roomID, { ids: [...(this.rooms().find(r => r.id === roomID)?.ids ?? []), e.id] });
    return e;
  }
}
