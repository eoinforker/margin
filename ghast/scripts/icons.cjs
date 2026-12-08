// Draws Ghast's icons from the ghost. Run: npm run icons (needs Playwright's Chromium)
let pw; try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const fs = require('node:fs');
const BODY = 'M24 62C24 32 40 14 60 14s36 18 36 48v38c0 6-6 7-10 2l-6-7c-2-2.5-6-2.5-8 0l-6 7c-3 3.5-9 3.5-12 0l-6-7c-2-2.5-6-2.5-8 0l-6 7c-4 5-10 4-10-2Z';
const EYES = 'M46 44a8 10 0 1 0 0 20 8 10 0 1 0 0-20ZM74 44a8 10 0 1 0 0 20 8 10 0 1 0 0-20Z';
const mono = c => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 4 104 108"><path fill="${c}" fill-rule="evenodd" d="${BODY}${EYES}"/></svg>`;
// The mark in white on the near-black of the app's rail, with a little of its green light from below.
const tile = (size, r, inner) => `<div style="width:${size}px;height:${size}px;border-radius:${r}px;background:radial-gradient(90% 80% at 50% 112%,rgba(61,219,164,.42),transparent 62%),#121317;display:grid;place-items:center"><div style="width:${inner}px;height:${inner}px">${mono('#fff')}</div></div>`;
(async () => {
  const b = await pw.chromium.launch();
  async function shot(html, size, file, scale = 1) {
    const p = await b.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: scale });
    await p.setContent(`<html><body style="margin:0;background:transparent">${html}</body></html>`);
    await p.screenshot({ path: file, omitBackground: true });
    await p.close();
  }
  await shot(`<div style="width:1024px;height:1024px;display:grid;place-items:center">${tile(824, 190, 500)}</div>`, 1024, 'assets/icon.png');
  await shot(tile(256, 58, 156), 256, 'assets/icon-256.png');
  await shot(tile(32, 8, 22), 32, 'assets/tray.png');
  await shot(`<div style="width:18px;height:18px">${mono('#000')}</div>`, 18, 'assets/trayTemplate.png');
  await shot(`<div style="width:18px;height:18px">${mono('#000')}</div>`, 18, 'assets/trayTemplate@2x.png', 2);
  await b.close();
})();
