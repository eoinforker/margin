// Wrangler bundles .sql files as text (the [[rules]] in wrangler.toml), so the Worker carries its own migrations.
declare module '*.sql' { const sql: string; export default sql; }
