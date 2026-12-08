import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createApp, slugify } from '../service/src/app';
import { localEnv } from '../service/src/local';

const schema = fs.readFileSync(path.join(__dirname, '..', 'service', 'schema.sql'), 'utf8');
const fresh = () => {
  const app = createApp(localEnv(schema));
  const call = async (method: string, url: string, body?: unknown, token?: string, type = 'application/json') => {
    const r = await app(new Request('https://ghast.test' + url, { method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { 'content-type': type } : {}) },
      body: body === undefined ? undefined : body instanceof Uint8Array ? (body as unknown as BodyInit) : JSON.stringify(body) }));
    const text = await r.text();
    let data: any = text; try { data = JSON.parse(text); } catch { /* a page */ }
    return { status: r.status, data, headers: r.headers };
  };
  return call;
};
// The smallest valid PNG: one transparent pixel.
const PNG = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'));
const hash = createHash('sha256').update(PNG).digest('hex');

describe('service', () => {
  it('signs up, signs in, and refuses bad handles, short passwords and duplicates', async () => {
    const call = fresh();
    expect((await call('POST', '/api/signup', { handle: 'api', email: 'a@b.co', password: 'long enough' })).status).toBe(400);
    expect((await call('POST', '/api/signup', { handle: 'mira', email: 'a@b.co', password: 'short' })).status).toBe(400);
    const made = await call('POST', '/api/signup', { handle: 'Mira', email: 'mira@example.com', password: 'correct horse', name: 'Mira Okafor' });
    expect(made.status).toBe(201);
    expect(made.data).toMatchObject({ handle: 'mira', name: 'Mira Okafor' });
    expect((await call('POST', '/api/signup', { handle: 'MIRA', email: 'other@example.com', password: 'correct horse' })).status).toBe(409);
    expect((await call('POST', '/api/login', { id: 'mira', password: 'wrong horse' })).status).toBe(401);
    const back = await call('POST', '/api/login', { id: 'mira@example.com', password: 'correct horse' });
    expect(back.status).toBe(200);
    expect((await call('GET', '/api/me', undefined, back.data.token)).data.handle).toBe('mira');
    expect((await call('GET', '/api/me')).status).toBe(401);
    await call('POST', '/api/logout', {}, back.data.token);
    expect((await call('GET', '/api/me', undefined, back.data.token)).status).toBe(401);
  });

  it('publishes a room with its pictures, serves it, and takes it down', async () => {
    const call = fresh();
    const { token } = (await call('POST', '/api/signup', { handle: 'mira', email: 'mira@example.com', password: 'correct horse' })).data;
    const blocks = [{ id: 'b1', title: 'Wordmark', why: 'Lowercase, <always>.', kind: 'capture', file: hash, madeAt: '2026-03-01T10:00:00Z' }, { id: 'b2', title: 'Rule', kind: 'decision', body: 'Four sizes are enough.', link: 'javascript:alert(1)' }];
    // A room can't point at a picture that was never uploaded.
    expect((await call('PUT', '/api/rooms/brand', { title: 'Brand guidelines', blocks }, token)).status).toBe(400);
    expect((await call('POST', '/api/files/missing', { hashes: [hash] }, token)).data.missing).toEqual([hash]);
    expect((await call('PUT', `/api/files/${hash}`, PNG, undefined, 'image/png')).status).toBe(401);
    expect((await call('PUT', `/api/files/${'0'.repeat(64)}`, PNG, token, 'image/png')).status).toBe(400);
    expect((await call('PUT', `/api/files/${hash}`, PNG, token, 'image/svg+xml')).status).toBe(415);
    expect((await call('PUT', `/api/files/${hash}`, PNG, token, 'image/png')).status).toBe(200);
    expect((await call('POST', '/api/files/missing', { hashes: [hash] }, token)).data.missing).toEqual([]);

    const put = await call('PUT', '/api/rooms/brand', { title: 'Brand guidelines', note: 'The rules as they stand.', blocks }, token);
    expect(put.data).toMatchObject({ path: '/mira/brand', count: 2 });
    const room = (await call('GET', '/api/u/mira/brand')).data;
    expect(room).toMatchObject({ title: 'Brand guidelines', count: 2, covers: [hash] });
    expect(room.blocks[1].link).toBe('');
    const file = await call('GET', `/files/${hash}`);
    expect(file.headers.get('content-type')).toBe('image/png');
    const page = await call('GET', '/mira/brand');
    expect(page.data).toContain('Lowercase, &lt;always&gt;.');
    expect(page.headers.get('content-security-policy')).toContain("default-src 'none'");
    expect((await call('GET', '/api/explore')).data.rooms).toHaveLength(1);

    // Publishing again replaces the room rather than adding to it.
    await call('PUT', '/api/rooms/brand', { title: 'Brand', blocks: [blocks[0]] }, token);
    expect((await call('GET', '/api/u/mira/brand')).data).toMatchObject({ title: 'Brand', count: 1 });
    // Only its owner can take it down.
    const other = (await call('POST', '/api/signup', { handle: 'jon', email: 'jon@example.com', password: 'correct horse' })).data.token;
    await call('DELETE', '/api/rooms/brand', undefined, other);
    expect((await call('GET', '/api/u/mira/brand')).status).toBe(200);
    await call('DELETE', '/api/rooms/brand', undefined, token);
    expect((await call('GET', '/api/u/mira/brand')).status).toBe(404);
    expect((await call('GET', '/mira/brand')).status).toBe(404);
  });

  it('follows people and counts blocks connected from someone else’s room', async () => {
    const call = fresh();
    const mira = (await call('POST', '/api/signup', { handle: 'mira', email: 'mira@example.com', password: 'correct horse' })).data.token;
    const jon = (await call('POST', '/api/signup', { handle: 'jon', email: 'jon@example.com', password: 'correct horse' })).data.token;
    await call('PUT', '/api/rooms/type', { title: 'Type', blocks: [{ id: 'b1', title: 'Scale', body: 'Four sizes.' }] }, mira);
    expect((await call('PUT', '/api/follow/mira', {}, mira)).status).toBe(400);
    await call('PUT', '/api/follow/mira', {}, jon);
    const feed = (await call('GET', '/api/following', undefined, jon)).data;
    expect(feed.people.map((p: any) => p.handle)).toEqual(['mira']);
    expect(feed.rooms[0]).toMatchObject({ handle: 'mira', slug: 'type' });
    expect((await call('GET', '/api/u/mira', undefined, jon)).data).toMatchObject({ followers: 1, followed: true });
    await call('PUT', '/api/rooms/refs', { title: 'References', blocks: [{ id: 'x9', title: 'Scale', body: 'Four sizes.', via: { handle: 'mira', slug: 'type', id: 'b1' } }] }, jon);
    expect((await call('GET', '/api/u/mira/type')).data.blocks[0].connections).toBe(1);
    expect((await call('GET', '/jon/refs')).data).toContain('via <a href="/mira/type">@mira</a>');
    await call('DELETE', '/api/follow/mira', undefined, jon);
    expect((await call('GET', '/api/u/mira')).data.followers).toBe(0);
    // Deleting an account takes its rooms with it.
    await call('DELETE', '/api/me', undefined, mira);
    expect((await call('GET', '/api/u/mira')).status).toBe(404);
    expect((await call('GET', '/api/explore')).data.rooms.map((r: any) => r.handle)).toEqual(['jon']);
  });

  it('makes room addresses from names', () => {
    expect(slugify('Brand guidelines')).toBe('brand-guidelines');
    expect(slugify('Things I’d do again!')).toBe('things-i-d-do-again');
    expect(slugify('✨')).toBe('room');
  });
});
