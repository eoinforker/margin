// Cloudflare Workers entry. DB is a D1 database. FILES holds the pictures:
// an R2 bucket where the account has R2, otherwise a Workers KV namespace
// (pictures are capped at 10 MB, well inside KV's limit). See wrangler.toml.
import { Bucket, DB, createApp } from './app';

interface KV {
  put(key: string, value: ArrayBuffer, opts?: { metadata?: unknown }): Promise<void>;
  getWithMetadata(key: string, type: 'arrayBuffer'): Promise<{ value: ArrayBuffer | null; metadata: { type?: string } | null }>;
}
const fromKV = (kv: KV): Bucket => ({
  put: (key, body, opts) => kv.put(key, body, { metadata: { type: opts?.httpMetadata?.contentType } }),
  get: async key => { const r = await kv.getWithMetadata(key, 'arrayBuffer'); return r.value ? { arrayBuffer: async () => r.value!, httpMetadata: { contentType: r.metadata?.type } } : null; },
});

export default {
  fetch: (req: Request, env: { DB: DB; FILES: Bucket | KV }) =>
    createApp({ DB: env.DB, FILES: 'getWithMetadata' in env.FILES ? fromKV(env.FILES as KV) : env.FILES as Bucket })(req),
};
