// Launches Ghast with a throwaway archive and screenshots every view.
// Run: xvfb-run -a node scripts/look.cjs <outdir>
let pw; try { pw = require('playwright-core'); } catch { pw = require('playwright'); }
const { _electron: electron } = pw;
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
(async () => {
  const out = process.argv[2] || 'shots'; fs.mkdirSync(out, { recursive: true });
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ghast-'));
  const app = await electron.launch({ executablePath: require('electron'), args: ['.', '--no-sandbox'], cwd: path.join(__dirname, '..'), env: { ...process.env, GHAST_TEST: '1', GHAST_HOME: home } });
  const errors = [];
  app.on('console', m => { if (m.type() === 'error') errors.push('main: ' + m.text()); });
  let win;
  for (let i = 0; i < 40 && !win; i++) { win = app.windows().find(w => !/#(island|overlay)/.test(w.url())); if (!win) await new Promise(r => setTimeout(r, 250)); }
  win.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  win.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await win.setViewportSize({ width: 1360, height: 860 }).catch(() => {});
  const shot = async n => { await win.waitForTimeout(500); await win.screenshot({ path: path.join(out, n + '.png') }); };
  await win.waitForSelector('.app');
  await shot('01-onboarding');
  for (let i = 0; i < 6; i++) { const b = win.locator('.onboarding footer .btn.primary'); if (!(await b.count())) break; await b.click(); await win.waitForTimeout(250); if (i === 1) await shot('02-onboarding-mid'); }
  await shot('03-first');
  await win.locator('.side-item', { hasText: 'All projects' }).click(); await shot('04-home');
  await win.locator('.side-list .side-item').first().click(); await shot('05-timeline-key');
  for (const [i, n] of [[0, 'every'], [2, 'chapters'], [3, 'whole']]) { await win.locator('.zoom-track button').nth(i).click(); await shot('06-timeline-' + n); }
  await win.locator('.zoom-track button').nth(1).click();
  await win.locator('.thumb').first().click(); await shot('07-focus'); await win.keyboard.press('Escape');
  for (const t of ['Evolution', 'Themes', 'Look back', 'Tell']) { await win.locator('.tabs button', { hasText: t }).click(); await shot('08-' + t.toLowerCase().replace(' ', '')); }
  await win.locator('.tabs button', { hasText: 'Evolution' }).click();
  const seg = win.locator('.evo-stage .seg button');
  if (await seg.count()) { await seg.nth(1).click(); await shot('09-evo-side'); await seg.nth(2).click();
    const box = await win.locator('.marquee').boundingBox();
    if (box) { await win.mouse.move(box.x + box.width * .2, box.y + box.height * .2); await win.mouse.down(); await win.mouse.move(box.x + box.width * .6, box.y + box.height * .6, { steps: 5 }); await win.mouse.up(); }
    await shot('10-evo-detail'); }
  await win.locator('.mode-line .icon').click(); await shot('11-settings'); await win.keyboard.press('Escape');
  await win.locator('.scrim').click({ position: { x: 5, y: 5 } }).catch(() => {});
  await win.locator('.proj-title').click(); await shot('12-project'); 
  await win.keyboard.press('Escape'); await win.locator('.scrim').click({ position: { x: 5, y: 5 } }).catch(() => {});
  await win.locator('.tabs button', { hasText: 'Look back' }).click();
  for (let i = 0; i < 60 && await win.locator('.q-ask textarea').count(); i++) { await win.locator('.q-ask textarea').fill('Because the first version buried the point.'); await win.locator('.q-ask .btn.primary').click(); await win.waitForTimeout(300); }
  await win.waitForTimeout(250); await win.screenshot({ path: path.join(out, '13-caughtup.png') });
  await win.locator('.side-item.add').click(); await win.locator('.side-new').fill('Fresh'); await win.keyboard.press('Enter'); await shot('14-empty');
  console.log(JSON.stringify({ errors, windows: app.windows().map(w => w.url()) }, null, 1));
  await app.close();
})().catch(e => { console.error(e); process.exit(1); });
