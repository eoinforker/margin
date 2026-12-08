// End to end, in the real app: capture by dragging, write the why in the
// island, record, import, read git, and tell. Needs a display:
//   xvfb-run -a node test/e2e.cjs [shots-dir]
let pw; try { pw = require('playwright-core'); } catch { pw = require('playwright'); }
const { _electron: electron } = pw;
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(what, fn, ms = 8000) {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('Timed out: ' + what); await sleep(120); }
}

(async () => {
  const shots = process.argv[2];
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ghast-e2e-'));
  const data = path.join(tmp, 'data'), home = path.join(data, 'Archive'), docs = path.join(tmp, 'docs');
  const app = await electron.launch({ executablePath: require('electron'), args: ['.', '--no-sandbox', '--use-fake-ui-for-media-stream'], cwd: path.join(__dirname, '..'),
    env: { ...process.env, GHAST_TEST: '1', GHAST_HOME: data, GHAST_DOCS: docs } });
  const errors = [];
  const watch = w => { w.on('pageerror', e => errors.push(e.message)); w.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); };
  app.on('window', watch);
  const win = await until('main window', () => app.windows().find(w => !/#(island|overlay)/.test(w.url())));
  watch(win);
  await win.waitForSelector('.app');
  const call = (m, ...a) => win.evaluate(([m, a]) => window.ghast.call(m, ...a), [m, a]);
  const state = () => call('state');
  const find = re => until('window ' + re, () => app.windows().find(w => re.test(w.url())));
  const pic = async (w, n) => { if (shots) { await sleep(450); await w.screenshot({ path: path.join(shots, n + '.png') }); } };
  const step = n => console.log('ok  ' + n);

  // First run: examples are there, onboarding shows once.
  let s = await state();
  assert.ok(s.entries.length > 100, 'examples seeded');
  assert.equal(await win.locator('.onboarding').count(), 1);
  await call('saveSettings', { onboarded: true, mode: 'off' });
  await call('createProject', 'Test'); await call('saveSettings', { currentProject: 'Test' });
  await until('onboarding gone', async () => !(await win.locator('.onboarding').count()));
  step('first run');

  // Capture mode: drag an area, it lands in the project, the island asks why.
  const before = (await state()).entries.length;
  await app.evaluate(() => globalThis.__ghast.capture.openOverlay('shot'));
  const ov = await find(/#overlay/);
  await ov.waitForSelector('.ov-bar');
  await pic(ov, 'e2e-overlay');
  await ov.mouse.move(200, 160); await ov.mouse.down(); await ov.mouse.move(620, 430, { steps: 6 }); await pic(ov, 'e2e-overlay-drag'); await ov.mouse.up();
  const shot = await until('capture saved', async () => { const e = (await state()).entries; return e.length > before && e.find(x => x.project === 'Test' && x.kind === 'capture'); });
  assert.ok(shot.imageFile && shot.width > 300 && shot.height > 200, `cropped to the drag (${shot.width}×${shot.height})`);
  assert.ok(fs.existsSync(path.join(home, 'images', shot.imageFile)));
  step('drag to capture');

  const isl = await find(/#island/);
  await isl.waitForSelector('.island.open form input');
  await pic(isl, 'e2e-island-card');
  await isl.locator('form input').fill('Went with the tighter crop because the header was noise.');
  await isl.keyboard.press('Enter');
  await until('why saved', async () => (await state()).entries.find(e => e.id === shot.id)?.rationale.startsWith('Went with'));
  step('why from the island');

  // Recording: pick an area, the island records it and keeps a film with a poster.
  await app.evaluate(() => globalThis.__ghast.capture.openOverlay('record'));
  const ov2 = await until('record overlay', () => app.windows().find(w => /#overlay/.test(w.url()) && w !== ov && !w.isClosed()));
  await ov2.waitForSelector('.ov-bar');
  await ov2.mouse.move(100, 100); await ov2.mouse.down(); await ov2.mouse.move(500, 400, { steps: 4 }); await ov2.mouse.up();
  await isl.waitForSelector('.island.open .rec');
  await sleep(1600); await pic(isl, 'e2e-island-rec');
  await isl.locator('.stop').click();
  const rec = await until('recording saved', async () => (await state()).entries.find(e => e.kind === 'recording' && e.project === 'Test'), 12000);
  assert.ok(rec.mediaFile && fs.statSync(path.join(home, 'images', rec.mediaFile)).size > 200, 'film written');
  assert.ok(rec.imageFile, 'poster written');
  step('record an area');

  // Bring in files that already exist; keep their dates.
  const png = path.join(tmp, 'Card v1.png');
  fs.copyFileSync(path.join(home, 'images', shot.imageFile), png);
  fs.copyFileSync(png, path.join(tmp, 'Card v2.png'));
  assert.equal(await call('importPaths', 'Test', [png, path.join(tmp, 'Card v2.png')]), 2);
  step('import files');

  // Git: commits come in as iterations, once.
  const repo = path.join(tmp, 'repo'); fs.mkdirSync(repo);
  const git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=T', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...a]);
  git('init', '-q'); fs.writeFileSync(path.join(repo, 'a.txt'), '1'); git('add', '.'); git('commit', '-qm', 'Start the card');
  fs.writeFileSync(path.join(repo, 'a.txt'), '2'); git('commit', '-qam', 'Tighten the card padding');
  await call('updateProject', 'Test', { repo });
  assert.equal(await call('pullGit', 'Test'), 2);
  assert.equal(await call('pullGit', 'Test'), 0, 'no duplicates');
  step('git history');

  // The views, with real data in them.
  await win.reload(); await win.waitForSelector('.app');
  await win.locator('.dock .proj').click();
  await win.locator('.side-list .side-item', { hasText: 'Test' }).click();
  await until('blocks show captures', async () => (await win.locator('.channel .block').count()) >= 1);
  await win.locator('.tabs button', { hasText: 'Timeline' }).click();
  await win.locator('.zoom-track button').first().click();
  await until('timeline shows captures', async () => (await win.locator('.timeline .thumb').count()) >= 5);
  await pic(win, 'e2e-timeline');
  await win.locator('.tabs button', { hasText: 'Evolution' }).click();
  await win.waitForSelector('.evo-stage h2'); // Card v1 / v2 line up as one thread
  assert.match(await win.locator('.evo-stage h2').innerText(), /Card/);
  await pic(win, 'e2e-evolution');
  await win.locator('.tabs button', { hasText: 'Look back' }).click();
  await win.waitForSelector('.q-ask textarea');
  const q = await win.locator('.q-ask h2').innerText();
  await win.locator('.q-ask textarea').fill('Because it reads at a glance.');
  await win.locator('.q-ask .btn.primary').click();
  await until('question moves on', async () => !(await win.locator('.q-ask h2').count()) || (await win.locator('.q-ask h2').innerText()) !== q || (await win.locator('.q-left').innerText()) !== '');
  step('timeline, evolution, look back');

  // Telling: every lens renders, and the handoff folder has what an agent needs.
  for (const lens of ['agent', 'update', 'craft', 'strategy', 'visual', 'range', 'talk', 'film']) {
    const r = await call('tell', 'Test', lens, lens === 'talk' ? 'html' : 'md');
    const file = typeof r === 'string' ? r : r.file;
    assert.ok(fs.statSync(file).size > 200, lens + ' written');
  }
  const h = await call('handoff', 'Test', {});
  const folder = typeof h === 'string' ? h : h.folder;
  for (const f of ['AGENTS.md', 'CLAUDE.md', 'CONTEXT.md', 'HANDOFF.md', 'moments.json']) assert.ok(fs.existsSync(path.join(folder, f)), f);
  assert.ok(fs.readdirSync(path.join(folder, 'captures')).length >= 3);
  assert.match(fs.readFileSync(path.join(folder, 'CONTEXT.md'), 'utf8'), /tighter crop/);
  step('tell and handoff');

  // The MCP server reads the same archive.
  const mcp = path.join(__dirname, '..', 'dist', 'mcp.js');
  const req = [{ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } } },
    { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'get_context', arguments: { project: 'Test' } } }].map(x => JSON.stringify(x)).join('\n') + '\n';
  await app.close();
  const out = execFileSync(process.execPath, [mcp], { input: req, env: { ...process.env, GHAST_ARCHIVE: home } }).toString().trim().split('\n').map(l => JSON.parse(l));
  assert.match(out[1].result.content[0].text, /tighter crop/);
  step('mcp');

  assert.deepEqual(errors, [], 'no console errors');
  console.log('\nAll end-to-end checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
