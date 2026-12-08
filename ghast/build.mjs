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
// Type: Bricolage Grotesque for headlines, Figtree for everything else. Both SIL OFL.
const fonts = {
  'display-600.woff2': '@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-600-normal.woff2',
  'text-500.woff2': '@fontsource/figtree/files/figtree-latin-500-normal.woff2',
  'text-700.woff2': '@fontsource/figtree/files/figtree-latin-700-normal.woff2',
  'text-600.woff2': '@fontsource/figtree/files/figtree-latin-600-normal.woff2',
  'text-500-italic.woff2': '@fontsource/figtree/files/figtree-latin-500-italic.woff2',
  'Bricolage-OFL.txt': '@fontsource/bricolage-grotesque/LICENSE',
  'Figtree-OFL.txt': '@fontsource/figtree/LICENSE',
};
for (const [to, from] of Object.entries(fonts)) fs.copyFileSync(path.join('node_modules', from), path.join(out, 'fonts', to));
