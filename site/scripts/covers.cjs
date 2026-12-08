// Draws the website's covers with the app's own rules (ghast/src/core/cover.ts),
// from the example project's own pictures, read the way the app reads them:
// each drawn at 40 x 40 in Chromium and counted. Writes src/covers.json, which
// build.mjs reads, so building the site needs nothing but Node.
//
//   node scripts/covers.cjs          (from site/; needs Playwright's Chromium and ghast's esbuild)
//
// What it writes:
//   pictures   each example picture's colours, most telling first (for its glow)
//   covers     Umbrella's cover from its latest pictures, as the app draws it on a
//              card and on its band; the Brand guidelines room's; and every theme,
//              for words anywhere on it ("<id>") and for words on its lower part ("<id>-band")
const fs = require('node:fs'), path = require('node:path');
const ghast = path.join(__dirname, '..', '..', 'ghast');
const need = n => require(require.resolve(n, { paths: [ghast, ...module.paths] }));
const { browser } = require('./overflow.cjs');

// cover.ts, as CommonJS, so this script uses exactly what the app uses.
const { code } = need('esbuild').transformSync(fs.readFileSync(path.join(ghast, 'src', 'core', 'cover.ts'), 'utf8'), { loader: 'ts', format: 'cjs' });
const mod = { exports: {} }; new Function('exports', 'module', code)(mod.exports, mod);
const { extractColours, mergePalettes, coverOf, THEMES } = mod.exports;

const demo = path.join(__dirname, '..', '..', 'Resources', 'Demo');
const entries = JSON.parse(fs.readFileSync(path.join(demo, 'entries.json'), 'utf8')).filter(e => e.project === 'Umbrella');
const name = e => e.imageFile.slice(5, -4);
const pictured = entries.filter(e => (e.imageFile || '').startsWith('demo-')).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

(async () => {
  const chromium = browser();
  if (!chromium) throw new Error('No Chromium for Playwright here');
  const b = await chromium.launch(), page = await b.newPage();
  const pictures = {};
  for (const e of pictured) {
    const n = name(e), bytes = fs.readFileSync(path.join(demo, 'images', n + '.jpg')).toString('base64');
    // The app: createImageBitmap at 40 x 40, low quality, drawn on a canvas, counted.
    const data = await page.evaluate(async (b64) => {
      const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const bmp = await createImageBitmap(new Blob([bin], { type: 'image/jpeg' }), { resizeWidth: 40, resizeHeight: 40, resizeQuality: 'low' });
      const c = new OffscreenCanvas(40, 40), ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(bmp, 0, 0);
      return Array.from(ctx.getImageData(0, 0, 40, 40).data);
    }, bytes);
    pictures[n] = extractColours(data);
  }
  await b.close();
  const keep = c => ({ css: c.css, ink: c.ink, glow: c.glow, top: c.top, foot: c.foot, from: c.from, veil: c.veil });
  const palette = files => mergePalettes(files.map(f => pictures[f]).filter(Boolean));
  // A project's cover is drawn from its latest four pictures, as useCover does.
  const latest = pictured.slice(0, 4).map(name);
  const room = ['ref-type', 'parent-dashboard', 'brand-hero', 'deck-agenda', 'problem-slide', 'filter-v3'];
  const covers = {
    umbrella: keep(coverOf({ seed: 'Umbrella', colours: palette(latest), words: 1 })),
    'umbrella-band': keep(coverOf({ seed: 'Umbrella', colours: palette(latest), words: .45 })),
    'brand-guidelines': keep(coverOf({ seed: 'Brand guidelines', colours: palette(room), words: .45 })),
  };
  for (const t of THEMES) {
    covers[t.id] = keep(coverOf({ seed: 'Ghast', theme: t.id, words: 0 }));
    covers[t.id + '-band'] = keep(coverOf({ seed: 'Umbrella', theme: t.id, words: .45 }));
  }
  const out = { note: 'Written by scripts/covers.cjs from cover.ts and the example project\'s pictures. Do not edit.', latest, themes: THEMES.map(t => ({ id: t.id, name: t.name, stops: t.stops })), pictures, covers };
  fs.writeFileSync(path.join(__dirname, '..', 'src', 'covers.json'), JSON.stringify(out, null, 1) + '\n');
  console.log('latest', latest.join(', '), '\numbrella', covers.umbrella.from, covers.umbrella.top, covers.umbrella.foot, covers['umbrella-band'].ink);
})().catch(e => { console.error(e); process.exit(1); });
