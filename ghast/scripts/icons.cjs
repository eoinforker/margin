// Draws Ghast's icons from the ghost. Run: npm run icons (needs Playwright's Chromium)
let pw; try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const fs = require('node:fs');
const BODY = 'M24 62C24 32 40 14 60 14s36 18 36 48v38c0 6-6 7-10 2l-6-7c-2-2.5-6-2.5-8 0l-6 7c-3 3.5-9 3.5-12 0l-6-7c-2-2.5-6-2.5-8 0l-6 7c-4 5-10 4-10-2Z';
const EYES = 'M46 44a8 10 0 1 0 0 20 8 10 0 1 0 0-20ZM74 44a8 10 0 1 0 0 20 8 10 0 1 0 0-20Z';
// The full ghost, white on the purple tile.
const ghost = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><path d="${BODY}" fill="#fff"/>
<ellipse cx="35" cy="70" rx="6" ry="4" fill="#ff8ac6" opacity=".8"/><ellipse cx="85" cy="70" rx="6" ry="4" fill="#ff8ac6" opacity=".8"/>
<ellipse cx="47" cy="55" rx="7" ry="9" fill="#2b2140"/><ellipse cx="75" cy="55" rx="7" ry="9" fill="#2b2140"/><circle cx="50" cy="51" r="2.4" fill="#fff"/><circle cx="78" cy="51" r="2.4" fill="#fff"/>
<path d="M53 72q7 7 14 0" fill="none" stroke="#2b2140" stroke-width="3.5" stroke-linecap="round"/></svg>`;
const mono = c => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 4 104 108"><path fill="${c}" fill-rule="evenodd" d="${BODY}${EYES}"/></svg>`;
const tile = (size, r, inner) => `<div style="width:${size}px;height:${size}px;border-radius:${r}px;background:#8f6bff;box-shadow:inset 0 -${Math.round(size * .06)}px 0 #6a45e0;display:grid;place-items:center"><div style="width:${inner}px;height:${inner}px;margin-top:-${Math.round(size * .02)}px">${ghost}</div></div>`;
(async () => {
  const b = await pw.chromium.launch();
  async function shot(html, size, file, scale = 1) {
    const p = await b.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: scale });
    await p.setContent(`<html><body style="margin:0;background:transparent">${html}</body></html>`);
    await p.screenshot({ path: file, omitBackground: true });
    await p.close();
  }
  await shot(`<div style="width:1024px;height:1024px;display:grid;place-items:center">${tile(824, 190, 620)}</div>`, 1024, 'assets/icon.png');
  await shot(tile(256, 58, 196), 256, 'assets/icon-256.png');
  await shot(tile(32, 8, 26), 32, 'assets/tray.png');
  await shot(`<div style="width:18px;height:18px">${mono('#000')}</div>`, 18, 'assets/trayTemplate.png');
  await shot(`<div style="width:18px;height:18px">${mono('#000')}</div>`, 18, 'assets/trayTemplate@2x.png', 2);
  await b.close();
})();
