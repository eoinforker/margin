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
// Type: Nunito, round and friendly, in the four cuts the interface uses. SIL OFL.
const nunito = 'node_modules/@fontsource/nunito/files';
for (const f of ['600-normal', '800-normal', '900-normal', '700-italic']) fs.copyFileSync(path.join(nunito, `nunito-latin-${f}.woff2`), path.join(out, 'fonts', `nunito-${f}.woff2`));
fs.copyFileSync('node_modules/@fontsource/nunito/LICENSE', path.join(out, 'fonts', 'Nunito-OFL.txt'));
