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
    env: { ...process.env, GHAST_TEST: '1', GHAST_HOME: data, GHAST_DOCS: docs,
      // Stands in for a model's reply to Ask, so that path runs without anything leaving the computer. c404 is a capture that does not exist.
      GHAST_FAKE_AI: 'Here: {"ids": ["c404", "c1"], "words": ["padding"], "label": "Card work"}' } });
  const errors = [];
  const watch = w => { w.on('pageerror', e => errors.push(e.message)); w.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); };
  app.on('window', watch);
  const win = await until('main window', () => app.windows().find(w => !/#(island|overlay)/.test(w.url())));
  watch(win);
  await win.waitForSelector('.app');
  const call = (m, ...a) => win.evaluate(([m, a]) => window.ghast.call(m, ...a), [m, a]);
  const state = () => call('state');
  const find = re => until('window ' + re, () => app.windows().find(w => !w.isClosed() && re.test(w.url())));
  const pic = async (w, n) => { if (shots) { await sleep(450); await w.screenshot({ path: path.join(shots, n + '.png') }); } };
  const step = n => console.log('ok  ' + n);

  // First run, done the way a person does it: name a project, double-tap to capture,
  // write one why, choose how Ghast documents, and land inside the project.
  let s = await state();
  assert.ok(s.entries.length > 100, 'examples seeded');
  const go = () => win.locator('.onboarding footer .btn.primary').click();
  const shown = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some(w => /index\.html$/.test(w.webContents.getURL()) && w.isVisible()));
  await win.waitForSelector('.onboarding .ob-step.s-hello');
  assert.equal(await win.locator('.topbar').count(), 0, 'the first run has the window to itself');
  await pic(win, 'e2e-first-run');
  await win.keyboard.press('Enter');
  await win.waitForSelector('.ob-step.s-name');
  assert.ok(await win.locator('.onboarding footer .btn.primary').isDisabled(), 'no name, no going on');
  await win.locator('.ob-line').fill('Test');
  assert.match(await win.locator('.ob-crumb h2').innerText(), /Test/, 'the project takes shape as it is named');
  await win.keyboard.press('Enter');
  await win.waitForSelector('.ob-step.s-first');
  assert.equal((await state()).settings.currentProject, 'Test');
  assert.ok(await win.locator('.onboarding footer .btn.primary').isDisabled(), 'nothing in it yet');
  await win.locator('.ob-capture .btn').waitFor();
  await win.keyboard.press('Control'); await win.keyboard.press('Control');
  const ov0 = await find(/#overlay/);
  await ov0.waitForSelector('.ov-bar');
  await until('window steps aside', async () => !(await shown()));
  await ov0.mouse.move(300, 200); await ov0.mouse.down(); await ov0.mouse.move(700, 480, { steps: 5 }); await ov0.mouse.up();
  const first = await until('first capture kept', async () => (await state()).entries.find(x => x.project === 'Test' && x.kind === 'capture'));
  assert.deepEqual(await app.evaluate(() => { const c = globalThis.__ghast.island.current; return [c.type, !!c.ask]; }), ['card', false], 'the island confirms; the why is asked in the window, not twice');
  await until('window comes back', shown);
  await win.waitForSelector('.ob-grid .block');
  await pic(win, 'e2e-first-block');
  // The system-wide gesture belongs to the first run on this step too. Backing out of it brings the window back with nothing added.
  await app.evaluate(() => globalThis.__ghast.gesture());
  const ov1 = await until('overlay again', () => app.windows().find(w => !w.isClosed() && w !== ov0 && /#overlay/.test(w.url())));
  await ov1.waitForSelector('.ov-bar');
  assert.equal(await shown(), false);
  await ov1.keyboard.press('Escape').catch(() => {}); // the overlay closes under the key press
  await until('window back after cancelling', shown);
  assert.equal((await state()).entries.filter(x => x.project === 'Test').length, 1);
  await go();
  await win.waitForSelector('.ob-step.s-why textarea');
  await win.locator('.ob-step.s-why textarea').fill('Kept the first frame so there is something to compare against.');
  assert.match(await win.locator('.ob-draft').innerText(), /compare against/);
  await win.keyboard.press('Enter');
  await until('first why saved', async () => (await state()).entries.find(e => e.id === first.id)?.rationale.startsWith('Kept the first'));
  await win.waitForSelector('.ob-solo.landed .why');
  await go();
  await win.waitForSelector('.ob-step.s-rhythm');
  await win.locator('.ob-mode', { has: win.locator('b', { hasText: /^Off$/ }) }).click();
  await until('mode chosen', async () => (await state()).settings.mode === 'off');
  await win.keyboard.press('Escape');
  await win.waitForSelector('.ob-step.s-why'); // Escape goes back, and the why is still there
  await go(); await win.waitForSelector('.ob-step.s-rhythm');
  await go(); await win.waitForSelector('.ob-step.s-ready');
  assert.match(await win.locator('.ob-facts').innerText(), /1 block · 1 with a why/);
  await go();
  await until('onboarding gone', async () => !(await win.locator('.onboarding').count()));
  s = await state();
  assert.ok(s.settings.onboarded && !s.settings.firstRun, 'finished, and nothing left to resume');
  assert.match(await win.locator('.crumb h1').innerText(), /Test/, 'it ends inside the project');
  await until('with the block in it', async () => (await win.locator('.channel .block').count()) === 1);
  step('first run');

  // Capture mode: drag an area, it lands in the project, the island asks why.
  const before = (await state()).entries.length;
  await app.evaluate(() => globalThis.__ghast.capture.openOverlay('shot'));
  const ov = await find(/#overlay/);
  await ov.waitForSelector('.ov-bar');
  await pic(ov, 'e2e-overlay');
  await ov.mouse.move(200, 160); await ov.mouse.down(); await ov.mouse.move(620, 430, { steps: 6 }); await pic(ov, 'e2e-overlay-drag'); await ov.mouse.up();
  const shot = await until('capture saved', async () => { const e = (await state()).entries; return e.length > before && e.find(x => x.project === 'Test' && x.kind === 'capture' && x.id !== first.id); });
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

  // The palette: one field, keyboard only. A project, a view, an action, then what was used comes back as recent.
  const palette = async text => { await win.keyboard.press('Control+k'); await win.waitForSelector('.palette'); if (text) await win.keyboard.type(text); };
  const top = () => win.locator('.pal-row.on').innerText();
  await palette('umb');
  assert.match(await top(), /Umbrella/);
  await pic(win, 'e2e-palette');
  await win.keyboard.press('Enter');
  await until('palette opens a project', async () => /Umbrella/.test(await win.locator('.crumb h1').innerText()) && !(await win.locator('.palette').count()));
  await palette('timel'); await win.keyboard.press('Enter');
  await until('palette opens a view', async () => (await win.locator('.tabs button.on').innerText()).startsWith('Timeline'));
  await palette('dark theme'); assert.match(await top(), /Dark theme/); await win.keyboard.press('Enter');
  await until('palette runs an action', async () => (await state()).settings.appearance === 'dark');
  await call('saveSettings', { appearance: 'system' });
  await palette('');
  assert.equal(await win.locator('.pal-list h4').first().innerText(), 'RECENT');
  assert.match(await top(), /Dark theme/, 'the last thing used is first');
  await win.keyboard.press('ArrowUp'); await win.keyboard.press('ArrowDown'); // wraps round the end and back
  assert.match(await top(), /Dark theme/);
  await win.keyboard.type('zzqx');
  assert.match(await win.locator('.pal-none').innerText(), /Nothing is called/);
  await win.keyboard.press('Escape'); assert.equal(await win.locator('.pal-field input').inputValue(), '', 'Escape clears first');
  await win.keyboard.press('Escape'); await until('then closes', async () => !(await win.locator('.palette').count()));
  await palette('Keepers'); await win.locator('.pal-row.r-new', { hasText: 'New room' }).click();
  await until('a room made by name', async () => ((await state()).themes['@rooms']?.groups ?? []).some(r => r.title === 'Keepers'));
  step('palette');

  // Ask: the answer is the archive. Matched on this computer, stepped through, kept as a room.
  await palette('test'); assert.match(await top(), /Test/); await win.keyboard.press('Enter');
  await until('in Test', async () => /Test/.test(await win.locator('.crumb h1').innerText()));
  const question = 'why the tighter crop?';
  await palette(question);
  assert.match(await top(), /Ask Test/, 'a question puts Ask first');
  await win.keyboard.press('Enter');
  await win.waitForSelector('.ask .ask-cell');
  assert.equal(await win.locator('.ask-head h2').innerText(), question);
  assert.equal(await win.locator('.ask-cell').first().locator('.block').getAttribute('data-id'), shot.id, 'the capture whose why says so comes first');
  assert.match(await win.locator('.ask-cell').first().locator('.ask-why').innerText(), /Says tighter and crop/);
  assert.match(await win.locator('.ask-note').innerText(), /Nothing was sent anywhere/);
  const known = new Set((await state()).entries.map(e => e.id));
  for (const id of await win.locator('.ask-cell .block').evaluateAll(els => els.map(el => el.dataset.id))) assert.ok(known.has(id), 'every answer is a real capture');
  await pic(win, 'e2e-ask');
  const answers = await win.locator('.ask-cell').count();
  if (answers > 1) { await win.keyboard.press('ArrowRight'); assert.match(await win.locator('.askbar b').innerText(), new RegExp(`^2 of ${answers}$`)); await win.keyboard.press('ArrowLeft'); }
  await win.keyboard.press('Enter');
  await win.waitForSelector('.focus');
  assert.match(await win.locator('.focus-nav .pos').innerText(), new RegExp(`^1 of ${answers}$`), 'opened among the answers');
  await win.keyboard.press('Escape'); await until('back at the answer', async () => !(await win.locator('.focus').count()) && (await win.locator('.ask').count()) === 1);
  await win.locator('.askbar button', { hasText: 'Keep as a room' }).click();
  const kept = await until('kept as a room', async () => ((await state()).themes['@rooms']?.groups ?? []).find(r => r.note === question));
  assert.ok(kept.ids.includes(shot.id) && kept.ids.length === answers);
  await until('and the answer is let go', async () => !(await win.locator('.ask').count()));
  await palette('? zeppelins'); await win.keyboard.press('Enter');
  await win.waitForSelector('.ask');
  assert.match(await win.locator('.ask-found').innerText(), /^Nothing in .* answers that\./);
  assert.equal(await win.locator('.ask-cell').count(), 0, 'nothing is made up');
  await win.keyboard.press('Escape'); await until('Escape dismisses', async () => !(await win.locator('.ask').count()));
  // With a key set, a model plans the search from titles and whys. Its reply here is the stand-in above.
  await call('saveSettings', { ai: { provider: 'anthropic', key: 'test' } });
  await palette('test'); await win.keyboard.press('Enter');
  await until('in Test again', async () => /Test/.test(await win.locator('.crumb h1').innerText()));
  await palette('what happened to the card?');
  assert.match(await top(), /Claude reads titles and whys/, 'said before it is sent');
  await win.keyboard.press('Enter');
  await win.waitForSelector('.ask-cell.picked');
  assert.equal(await win.locator('.ask-cell.picked').count(), 1, 'a pick that is not in the archive is dropped');
  assert.match(await win.locator('.ask-note').innerText(), /^Sent to Claude \(claude-opus-5-5\): the question, and the date, kind, title and why of \d+ blocks? in Test\. No pictures/);
  assert.ok(await win.locator('.ask-cell.words').count() >= 1, 'and its words widen the search here');
  await pic(win, 'e2e-ask-model');
  await call('saveSettings', { ai: { provider: 'none' } });
  await win.keyboard.press('Escape');
  step('ask');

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
