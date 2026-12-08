import { build } from 'esbuild';
import * as fs from 'node:fs';
import * as path from 'node:path';

const out = 'dist';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });

const common = { bundle: true, sourcemap: true, logLevel: 'info', minify: process.argv.includes('--minify') };
await Promise.all([
  build({ ...common, entryPoints: ['src/main/main.ts'], outfile: `${out}/main.js`, platform: 'node', target: 'node22', format: 'cjs', external: ['electron', 'uiohook-napi'] }),
  build({ ...common, entryPoints: ['src/preload/preload.ts'], outfile: `${out}/preload.js`, platform: 'node', target: 'node22', format: 'cjs', external: ['electron'] }),
  build({ ...common, entryPoints: ['src/mcp/server.ts'], outfile: `${out}/mcp.js`, platform: 'node', target: 'node20', format: 'cjs' }),
  build({ ...common, entryPoints: ['src/renderer/main.tsx'], outfile: `${out}/renderer.js`, platform: 'browser', target: 'chrome130', format: 'iife', loader: { '.css': 'css' }, external: ['fonts/*'], define: { 'process.env.NODE_ENV': '"production"' } }),
]);

fs.copyFileSync('src/renderer/index.html', `${out}/index.html`);
// Type: Fraunces for the designer's words, Mona Sans for the interface, Geist Mono for data. All SIL OFL.
const fraunces = 'node_modules/@fontsource-variable/fraunces/files';
for (const f of ['fraunces-latin-full-normal.woff2', 'fraunces-latin-full-italic.woff2']) fs.copyFileSync(path.join(fraunces, f), path.join(out, 'fonts', f));
for (const f of fs.readdirSync('assets/fonts')) fs.copyFileSync(path.join('assets/fonts', f), path.join(out, 'fonts', f));
