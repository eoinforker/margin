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
  // The first run, done for real: a name, a capture with the double tap, a why, a mode.
  const go = () => win.locator('.onboarding footer .btn.primary').click();
  await win.waitForSelector('.ob-step.s-hello'); await win.waitForTimeout(1600); await shot('01-onboarding');
  await go(); await win.locator('.ob-line').fill('Checkout redesign'); await shot('02-onboarding-name');
  await go(); await win.waitForSelector('.ob-step.s-first'); await win.waitForTimeout(900); await shot('02-onboarding-first');
  await win.keyboard.press('Control'); await win.keyboard.press('Control');
  let ov; for (let i = 0; i < 40 && !ov; i++) { ov = app.windows().find(w => /#overlay/.test(w.url())); if (!ov) await new Promise(r => setTimeout(r, 250)); }
  await ov.waitForSelector('.ov-bar'); await ov.mouse.move(240, 160); await ov.mouse.down(); await ov.mouse.move(760, 520, { steps: 5 }); await ov.mouse.up();
  await win.waitForSelector('.ob-grid .block'); await win.waitForTimeout(900); await shot('02-onboarding-block');
  await go(); await win.locator('.ob-step.s-why textarea').fill('Because the middle plan is the one that should be chosen.'); await shot('02-onboarding-why');
  await go(); await win.waitForSelector('.ob-solo.landed'); await shot('02-onboarding-landed');
  await go(); await win.waitForSelector('.ob-step.s-rhythm'); await win.waitForTimeout(700); await shot('02-onboarding-rhythm');
  await go(); await win.waitForSelector('.ob-step.s-ready'); await win.waitForTimeout(700); await shot('02-onboarding-ready');
  await go(); await win.waitForSelector('.topbar');
  await shot('03-first');
  const tab = async t => { await win.locator('.tabs button', { hasText: t }).first().click(); };
  await win.locator('.dock .lib').click(); await shot('04-library');
  await tab('Everything'); await shot('04-everything');
  await tab('Throughlines'); await shot('04-throughlines');
  await win.locator('.dock .proj').click(); await shot('05-switcher');
  await win.locator('.side-list .side-item', { hasText: 'Umbrella' }).click(); await shot('05-channel');
  await win.locator('.tools .icon[title="View"]').click(); await shot('05-viewmenu');
  await win.locator('.pop .seg button', { hasText: 'Moodboard' }).click(); await win.keyboard.press('Escape'); await shot('05-moodboard');
  await win.locator('.tools .icon[title="View"]').click(); await win.locator('.pop .seg button', { hasText: 'List' }).click(); await win.keyboard.press('Escape'); await shot('05-list');
  await win.locator('.tools .icon[title="View"]').click(); await win.locator('.pop .seg button', { hasText: 'Grid' }).click(); await win.keyboard.press('Escape');
  await win.locator('.channel .block').nth(1).click({ button: 'right' }); await shot('05-contextmenu'); await win.keyboard.press('Escape'); await win.mouse.click(700, 300);
  await win.locator('.fab').click(); await shot('05-add'); await win.keyboard.press('Escape');
  await win.locator('.dock .me').click(); await shot('05-me'); await win.keyboard.press('Escape');
  // The palette and Ask, by keyboard alone.
  await win.keyboard.press('Control+k'); await win.waitForSelector('.palette'); await shot('09-palette');
  await win.keyboard.type('pop'); await shot('09-palette-typed'); await win.keyboard.press('Escape');
  await win.keyboard.type('zzqx'); await shot('09-palette-none'); await win.keyboard.press('Escape');
  await win.keyboard.type('how do the popups get louder?'); await shot('09-palette-ask'); await win.keyboard.press('Enter');
  await win.waitForSelector('.ask'); await win.waitForTimeout(900); await shot('09-ask');
  await win.keyboard.press('Control+k'); await win.keyboard.type('? zeppelins'); await win.keyboard.press('Enter'); await shot('09-ask-nothing'); await win.keyboard.press('Escape');
  await win.locator('.channel .block').nth(2).click(); await shot('07-block');
  await win.locator('.f-connect .btn').first().click(); await shot('07-connect'); await win.keyboard.press('Escape');
  await win.locator('.focus').evaluate(el => el.scrollTo(0, 700)); await shot('07-related'); await win.keyboard.press('Escape');
  await tab('Timeline'); await shot('06-timeline');
  await win.locator('.zoom-track button').nth(2).click(); await shot('06-chapters');
  for (const t of ['Evolution', 'Themes', 'Look back', 'Tell']) { await tab(t); await shot('08-' + t.toLowerCase().replace(' ', '')); }
  for (let i = 0; i < 60 && await win.locator('.q-ask textarea').count(); i++) { await tab('Look back'); await win.locator('.q-ask textarea').fill('Because the first version buried the point.'); await win.locator('.q-ask .btn.primary').click(); await win.waitForTimeout(300); }
  await win.waitForTimeout(250); await win.screenshot({ path: path.join(out, '13-caughtup.png') });
  await win.locator('.dock .proj').click(); await win.locator('.side-new').fill('Fresh'); await win.keyboard.press('Enter'); await shot('14-start');
  await win.locator('.dock .proj').click(); await win.locator('.side-list .side-item', { hasText: 'Umbrella' }).click();
  await win.emulateMedia({ colorScheme: 'dark' }); await shot('15-dark'); await win.locator('.channel .block').nth(2).click(); await shot('15-dark-block');
  await win.keyboard.press('Escape'); await win.keyboard.press('Control+k'); await win.keyboard.type('type'); await shot('15-dark-palette');
  await win.keyboard.press('Escape'); await win.keyboard.type('? decisions'); await win.keyboard.press('Enter'); await win.waitForSelector('.ask'); await shot('15-dark-ask');
  console.log(JSON.stringify({ errors, windows: app.windows().map(w => w.url()) }, null, 1));
  await app.close();
})().catch(e => { console.error(e); process.exit(1); });
