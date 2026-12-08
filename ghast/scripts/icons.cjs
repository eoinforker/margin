// Draws Ghast's icons from the ghost. Run: npm run icons (needs Playwright's Chromium)
let pw; try { pw = require('playwright'); } catch { pw = require('playwright-core'); }
const fs = require('node:fs');
const BODY = 'M24 62C24 32 40 14 60 14s36 18 36 48v38c0 6-6 7-10 2l-6-7c-2-2.5-6-2.5-8 0l-6 7c-3 3.5-9 3.5-12 0l-6-7c-2-2.5-6-2.5-8 0l-6 7c-4 5-10 4-10-2Z';
const EYES = 'M46 44a8 10 0 1 0 0 20 8 10 0 1 0 0-20ZM74 44a8 10 0 1 0 0 20 8 10 0 1 0 0-20Z';
// The ghost's face, white on Ghast blue.
const ghost = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><path d="${BODY}" fill="#dfe9f7"/><clipPath id="c"><path d="${BODY}"/></clipPath><circle cx="48" cy="46" r="60" fill="#fff" clip-path="url(#c)"/>
<ellipse cx="34" cy="70" rx="6.5" ry="4.2" fill="#ff86b8"/><ellipse cx="86" cy="70" rx="6.5" ry="4.2" fill="#ff86b8"/>
<ellipse cx="47" cy="54" rx="7" ry="9" fill="#1d2b4f"/><ellipse cx="75" cy="54" rx="7" ry="9" fill="#1d2b4f"/><circle cx="49.5" cy="50.5" r="2.4" fill="#fff"/><circle cx="77.5" cy="50.5" r="2.4" fill="#fff"/>
<path d="M49 69h22a11 11 0 0 1-22 0Z" fill="#1d2b4f"/><path d="M54 76.5a7 5 0 0 1 12 0 11 11 0 0 1-12 0Z" fill="#ff86b8"/></svg>`;
const mono = c => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 4 104 108"><path fill="${c}" fill-rule="evenodd" d="${BODY}${EYES}"/></svg>`;
const tile = (size, r, inner) => `<div style="width:${size}px;height:${size}px;border-radius:${r}px;background:#3aa8ff;box-shadow:inset 0 -${Math.round(size * .07)}px 0 #1b84d9;display:grid;place-items:center"><div style="width:${inner}px;height:${inner}px;margin-top:-${Math.round(size * .02)}px">${ghost}</div></div>`;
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
