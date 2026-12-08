// Cloudflare Workers entry. DB is a D1 database, FILES an R2 bucket (see wrangler.toml).
import { createApp, Env } from './app';

export default { fetch: (req: Request, env: Env) => createApp(env)(req) };
