// The Ghast service: accounts and public rooms.
//
// One fetch handler with no runtime dependencies, so the same code runs
// on Cloudflare Workers (D1 + R2) and, for local development and tests,
// on Node (SQLite + a folder). The app stays local-first: nothing reaches
// this service until someone signs in and makes a room public.

import { Mailer, mailerFrom } from './mail';
import { explorePage, messagePage, notFoundPage, profilePage, reportPage, resetPage, roomPage } from './pages';

/** The subset of Cloudflare D1 this service uses. */
export interface Stmt { bind(...values: unknown[]): Stmt; first<T = any>(): Promise<T | null>; all<T = any>(): Promise<{ results: T[] }>; run(): Promise<unknown> }
export interface DB { prepare(sql: string): Stmt; batch(statements: Stmt[]): Promise<unknown> }
/** The subset of Cloudflare R2 this service uses. */
export interface Bucket {
  put(key: string, body: ArrayBuffer, opts?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer>; httpMetadata?: { contentType?: string } } | null>;
  delete?(key: string): Promise<unknown>;
}
/** Bindings and settings. Everything but DB and FILES is optional; wrangler.toml lists them. */
export interface Env {
  DB: DB; FILES: Bucket;
  /** Opens /api/admin. Without it those addresses don't exist. */
  ADMIN_SECRET?: string;
  /** Where links in emails point, e.g. https://ghast.example. Falls back to the address the request came to. */
  PUBLIC_URL?: string;
  RESEND_API_KEY?: string; MAIL_FROM?: string;
  /** "1": publishing needs a verified address. Ignored while no email sender is configured. */
  REQUIRE_VERIFIED_EMAIL?: string;
  MAX_ACCOUNT_BYTES?: string; MAX_ROOM_BYTES?: string; MAX_ROOMS?: string;
}

export interface PublicBlock {
  id: string; title: string; why: string; kind: string; body: string; link: string; project: string; madeAt: string;
  file: string; w?: number; h?: number; via?: { handle: string; slug: string; id: string }; connections?: number;
}
export interface PublicRoom {
  handle: string; name: string; slug: string; title: string; note: string; updatedAt: string; count: number; covers: string[]; blocks?: PublicBlock[];
  /** Set when blocks were asked for a page at a time and there are more. */
  next?: string;
  /** Only ever shown to the room's owner. */
  takenDown?: { at: string; reason: string };
}
export interface Profile { handle: string; name: string; bio: string; joined: string; followers: number; following: number; rooms: PublicRoom[]; roomCount: number; next?: string; followed?: boolean }

const MB = 1024 * 1024;
const LIMITS = { blocks: 500, text: 4000, file: 10 * MB, json: MB, accountBytes: 2048 * MB, roomBytes: 500 * MB, rooms: 200 };
const SESSION_DAYS = 90, VERIFY_HOURS = 48, RESET_MINUTES = 60;
const DAY = 86_400_000;

/** Fixed windows: [how many, in how many seconds]. Counted in D1, so every Worker sees the same numbers. */
export const RATES = {
  signupIP: [10, 3600], loginIP: [20, 900], loginID: [10, 900], passwordUser: [10, 900],
  uploadUser: [1500, 3600], uploadIP: [3000, 3600], publishUser: [120, 3600],
  forgotIP: [5, 3600], forgotEmail: [3, 3600], resetIP: [10, 3600], verifyUser: [5, 3600],
  reportIP: [10, 3600], adminIP: [30, 900],
} satisfies Record<string, [number, number]>;
export type RateName = keyof typeof RATES;
export const REPORT_REASONS = ['spam', 'harassment', 'copyright', 'sexual', 'violence', 'illegal', 'other'] as const;

/** What tests and other hosts can swap: the clock, the mail sender, where log lines go, the limits. */
export interface Options { now?: () => number; mail?: Mailer; log?: (line: string) => void; rates?: Partial<Record<RateName, [number, number]>>; fetch?: typeof fetch }

const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const RESERVED = new Set(['api', 'files', 'explore', 'about', 'login', 'signup', 'settings', 'admin', 'ghast', 'help', 'static', 'assets', 'www', 'u', 'room', 'rooms', 'verify', 'reset', 'report', 'privacy', 'terms']);
const HANDLE = /^[a-z0-9][a-z0-9-]{1,29}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{0,59}$/;
const HASH = /^[a-f0-9]{64}$/;

class Fail extends Error { constructor(readonly status: number, message: string, readonly headers: Record<string, string> = {}, readonly extra: Record<string, unknown> = {}) { super(message); } }
const fail = (status: number, message: string, extra?: Record<string, unknown>): never => { throw new Fail(status, message, {}, extra); };
const id = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const url64 = (s: string) => s.replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' }[c]!));
const secret = () => url64(b64(crypto.getRandomValues(new Uint8Array(32))));
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (data: ArrayBuffer | string) => hex(await crypto.subtle.digest('SHA-256', typeof data === 'string' ? new TextEncoder().encode(data) : data));
const clip = (v: unknown, max = LIMITS.text) => (typeof v === 'string' ? v : '').slice(0, max);
const chunks = <T>(list: T[], n: number) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
const marks = (n: number) => Array(n).fill('?').join(', ');
const size = (bytes: number) => bytes >= 1024 * MB ? `${+(bytes / 1024 / MB).toFixed(1)} GB` : `${Math.round(bytes / MB)} MB`;
const bearer = (req: Request) => /^Bearer (.+)$/.exec(req.headers.get('authorization') ?? '')?.[1];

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
// Pages carry no scripts. The few with a form (reset a password, report a room) may post back here and nowhere else,
// are never cached, and send no referrer, because their address can hold a one-time token.
const html = (body: string, status = 200, form = false) => new Response(body, { status, headers: {
  'content-type': 'text/html; charset=utf-8', 'cache-control': form ? 'no-store' : 'public, max-age=60', 'x-content-type-options': 'nosniff', 'referrer-policy': form ? 'no-referrer' : 'strict-origin-when-cross-origin',
  'content-security-policy': `default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action ${form ? "'self'" : "'none'"}; frame-ancestors 'none'`,
} });

async function text(req: Request): Promise<string> {
  if (Number(req.headers.get('content-length') ?? 0) > LIMITS.json) fail(413, 'That is too much to send at once.');
  const t = await req.text();
  if (t.length > LIMITS.json) fail(413, 'That is too much to send at once.');
  return t;
}
async function body<T = any>(req: Request): Promise<T> {
  const t = await text(req);
  let v: unknown;
  try { v = JSON.parse(t || '{}'); } catch { return fail(400, 'That was not valid JSON.'); }
  return (v && typeof v === 'object' && !Array.isArray(v) ? v : fail(400, 'That was not valid JSON.')) as T;
}

interface User { id: string; handle: string; email: string; name: string; bio: string; pass: string; created_at: string; email_verified_at: string | null; suspended_at: string | null; suspended_reason: string }
interface Page { limit: number; cursor?: string }
type MailState = 'sent' | 'off' | 'failed';

