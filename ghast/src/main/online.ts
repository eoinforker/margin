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
const trouble = (message: string, code: Trouble) => Object.assign(new Error(message), { code });

/** Where the Ghast service lives. Tests never reach it: they run their own copy. */
const SERVICE = 'https://ghast.eoinfr7.workers.dev';

const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
const clean = (url: string) => {
  // What was typed may be anything; say so in words rather than hand back the parser's "Invalid URL".
  try { const u = new URL(/^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`); if (u.hostname) return u.origin; } catch { /* said below */ }
  throw trouble('That doesn’t read as a service address. It looks like ghast.example.com.', 'refused');
};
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
    if (!res.ok) throw trouble(data.error || `The service answered ${res.status}.`, res.status === 404 || res.status === 410 ? 'missing' : res.status >= 500 ? 'unreachable' : 'refused');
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
  private keepSession(url: string, r: { token: string; handle: string; name: string }): Account {
    this.archive.saveSettings({ service: { url, handle: r.handle, name: r.name, token: this.seal(r.token) } });
    this.changed();
    return this.account!;
  }
  async signOut() { try { await this.req(this.base(), 'POST', '/api/logout', {}); } catch { /* signed out here regardless */ } this.forget(); }

  private rooms(): Room[] { return this.archive.themes[ROOMS_KEY]?.groups ?? []; }
  private saveRoom(id: string, patch: Partial<Room>) {
    this.archive.themes[ROOMS_KEY] = { groups: this.rooms().map(r => r.id === id ? { ...r, ...patch } : r), touched: true };
    this.archive.saveThemes(); this.changed();
  }

  /** Makes a room public, or brings its public copy up to date. Uploads only pictures the service doesn't have. */
  async publish(roomID: string): Promise<{ url: string; count: number; skipped: number }> {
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
    for (const h of missing) { const f = [...files.values()].find(f => f.hash === h)!; await this.req(base, 'PUT', `/api/files/${h}`, undefined, { bytes: f.bytes, type: f.type }); }
    const blocks = entries.map((e: Entry) => ({
      id: e.id, title: displayTitle(e), why: e.via ? '' : e.rationale, kind: KIND_LABEL[e.kind], body: e.kind === 'text' || e.kind === 'note' || e.kind === 'decision' ? e.body : '',
      link: e.via ? '' : e.link, project: e.via ? '' : e.project, madeAt: e.createdAt, file: files.get(e.id)?.hash ?? '', w: e.width, h: e.height, via: e.via,
    }));
    const address = room.pub?.slug ?? slug(room.title);
    const r = await this.req<{ path: string; count: number }>(base, 'PUT', `/api/rooms/${address}`, { title: room.title, note: room.note ?? '', blocks });
    const url = base + r.path;
    this.saveRoom(roomID, { pub: { slug: address, url, at: new Date().toISOString() } });
    return { url, count: r.count, skipped };
  }
  async unpublish(roomID: string) {
    const room = this.rooms().find(r => r.id === roomID);
    // A page that is already gone is as private as it gets: carry on and forget the address.
    if (room?.pub) await this.req(this.base(), 'DELETE', `/api/rooms/${room.pub.slug}`).catch(e => { if (e?.code !== 'missing') throw e; });
    this.saveRoom(roomID, { pub: undefined });
  }

  /** Reads from the service: explore, a profile, a room, who you follow. */
  get(pathname: string) {
    if (!/^\/api\/(explore|following|followers|me|u\/[\w-]+(\/[\w-]+(\/[\w.:%-]+)?)?)$/.test(pathname)) throw new Error('Ghast doesn’t read that.');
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
  fileURL(hash: string): string | null { const base = this.account?.url || this.defaultURL; return base && /^[a-f0-9]{64}$/.test(hash) ? `${base}/files/${hash}` : null; }

  /** Keeps someone else's block: a copy in your archive, marked with where it came from, and put in a room if you name one. */
  async keep(block: RemoteBlock, from: { handle: string; slug: string; title: string }, project: string, roomID?: string): Promise<Entry> {
    const base = this.account?.url || this.defaultURL;
    const e = newEntry(block.file ? 'capture' : block.link ? 'link' : 'note', project);
    e.title = block.title; e.origin = 'import'; e.sourceApp = `@${from.handle}`; e.label = `${from.title} · @${from.handle}`;
    e.link = block.link || `${base}/${from.handle}/${from.slug}#${block.id}`;
    e.body = block.body || (block.why.trim() ? `@${from.handle}: “${block.why.trim()}”` : '');
    e.via = block.via ?? { handle: from.handle, slug: from.slug, id: block.id };
    if (block.file) {
      const res = await net.fetch(`${base}/files/${block.file}`);
      if (res.ok) {
        const ext = EXT[(res.headers.get('content-type') ?? '').split(';')[0]] ?? 'png';
        const file = this.archive.newMediaPath(ext);
        fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
        e.imageFile = path.basename(file); e.width = block.w; e.height = block.h;
      }
    }
    this.archive.add(e);
    if (roomID) this.saveRoom(roomID, { ids: [...(this.rooms().find(r => r.id === roomID)?.ids ?? []), e.id] });
    return e;
  }
}
