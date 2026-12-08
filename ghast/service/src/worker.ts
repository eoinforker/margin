// Cloudflare Workers entry. DB is a D1 database. FILES holds the pictures:
// an R2 bucket where the account has R2, otherwise a Workers KV namespace
// (pictures are capped at 10 MB, well inside KV's limit). See wrangler.toml.
import { Bucket, Env, createApp } from './app';
import { Migration, migrate } from './migrate';
import m0001 from '../migrations/0001_init.sql';
import m0002 from '../migrations/0002_hardening.sql';

// Every numbered file in ../migrations is listed here, so a deploy brings its own schema changes with it.
const MIGRATIONS: Migration[] = [{ id: '0001_init', sql: m0001 }, { id: '0002_hardening', sql: m0002 }];

interface KV {
  put(key: string, value: ArrayBuffer, opts?: { metadata?: unknown }): Promise<void>;
  getWithMetadata(key: string, type: 'arrayBuffer'): Promise<{ value: ArrayBuffer | null; metadata: { type?: string } | null }>;
  delete(key: string): Promise<void>;
}
const fromKV = (kv: KV): Bucket => ({
  put: (key, body, opts) => kv.put(key, body, { metadata: { type: opts?.httpMetadata?.contentType } }),
  get: async key => { const r = await kv.getWithMetadata(key, 'arrayBuffer'); return r.value ? { arrayBuffer: async () => r.value!, httpMetadata: { contentType: r.metadata?.type } } : null; },
  delete: key => kv.delete(key),
});

// Checked once each time a Worker starts (one small query when there is nothing to do), then remembered.
let ready: Promise<unknown> | undefined;

export default {
  async fetch(req: Request, env: Omit<Env, 'FILES'> & { FILES: Bucket | KV }): Promise<Response> {
    try { await (ready ??= migrate(env.DB, MIGRATIONS)); }
    catch (e) {
      ready = undefined;
      console.error(JSON.stringify({ level: 'error', what: 'migrate', error: e instanceof Error ? e.message : String(e) }));
      return new Response(JSON.stringify({ error: 'The service is being updated. Try again in a moment.' }), { status: 503, headers: { 'content-type': 'application/json; charset=utf-8', 'retry-after': '10' } });
    }
    return createApp({ ...env, FILES: 'getWithMetadata' in env.FILES ? fromKV(env.FILES as KV) : env.FILES as Bucket })(req);
  },
};
