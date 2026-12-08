// Draws Glast's icons from the mark: a gleam (one diagonal line) and a dot.
// Run: node scripts/icons.cjs   (needs Playwright's Chromium)
const { chromium } = require('playwright');
const fs = require('node:fs');
(async () => {

const mark = (color, w = 1.5) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none"><path d="M2.5 13.5 13.5 2.5" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/><circle cx="4.2" cy="4.2" r="1.45" fill="${color}"/></svg>`;
const page = h => `<html><body style="margin:0;background:transparent">${h}</body></html>`;
const b = await chromium.launch();
async function shot(html, size, file, scale = 1) {
  const p = await b.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: scale });
  await p.setContent(page(html));
  await p.screenshot({ path: file, omitBackground: true });
  await p.close();
}
fs.mkdirSync('assets', { recursive: true });
// App icon: ink tile, highlighter-yellow mark. Margin for macOS's icon grid.
await shot(`<div style="width:1024px;height:1024px;display:grid;place-items:center"><div style="width:824px;height:824px;border-radius:186px;background:#111;display:grid;place-items:center;box-shadow:0 14px 30px rgba(0,0,0,.25)"><div style="width:520px;height:520px">${mark('#ffe14d', 1.5)}</div></div></div>`, 1024, 'assets/icon.png');
await shot(`<div style="width:256px;height:256px;border-radius:52px;background:#111;display:grid;place-items:center"><div style="width:168px;height:168px">${mark('#ffe14d', 1.6)}</div></div>`, 256, 'assets/icon-256.png');
// Tray: black template for the Mac menu bar (and @2x), a tile for the Windows tray.
await shot(`<div style="width:18px;height:18px">${mark('#000', 1.6)}</div>`, 18, 'assets/trayTemplate.png');
await shot(`<div style="width:18px;height:18px">${mark('#000', 1.6)}</div>`, 18, 'assets/trayTemplate@2x.png', 2);
await shot(`<div style="width:32px;height:32px;border-radius:7px;background:#111;display:grid;place-items:center"><div style="width:24px;height:24px">${mark('#ffe14d', 1.8)}</div></div>`, 32, 'assets/tray.png');
await b.close();
})();
