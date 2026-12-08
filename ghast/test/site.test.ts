// The website as it is deployed (site/public): every link between its pages
// leads somewhere, and the download buttons look for the files a release makes.
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';

const site = path.join(__dirname, '..', '..', 'site');
const pub = path.join(site, 'public');
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const pages = walk(pub).filter(f => f.endsWith('.html'));
const read = (f: string) => fs.readFileSync(f, 'utf8');
/** The file a root-absolute address is served from, as Cloudflare's static assets resolve it. */
const fileFor = (p: string) => path.join(pub, p.endsWith('/') ? p + 'index.html' : p);

describe('website', () => {
  it('has its pages', () => {
    expect(pages.map(f => path.relative(pub, f)).sort()).toEqual(['404.html', 'changelog/index.html', 'download/index.html', 'index.html', 'manifesto/index.html', 'privacy/index.html', 'terms/index.html']);
  });

  it('links between pages, and to its own files, all lead somewhere', () => {
    const broken: string[] = [];
    for (const f of pages) {
      const html = read(f);
      for (const m of html.matchAll(/\b(?:href|src|srcset|poster)="(\/[^"]*)"/g)) {
        const [p, hash] = m[1].split('#');
        const target = fileFor(p);
        if (!fs.existsSync(target)) { broken.push(`${path.relative(pub, f)} -> ${m[1]}`); continue; }
        // A link to a part of a page needs that part to be there.
        if (hash && !new RegExp(`\\bid="${hash}"`).test(read(target))) broken.push(`${path.relative(pub, f)} -> ${m[1]} (no such id)`);
      }
      for (const m of html.matchAll(/href="#([^"]+)"/g)) if (!new RegExp(`\\bid="${m[1]}"`).test(html)) broken.push(`${path.relative(pub, f)} -> #${m[1]}`);
    }
    expect(broken).toEqual([]);
  });

  it('is built from its sources: nothing left unfilled, and the version is the app’s', () => {
    for (const f of pages) expect(read(f), path.relative(pub, f)).not.toMatch(/\{\{[\w:|-]+\}\}/);
    expect(read(path.join(pub, 'download', 'index.html'))).toContain(`v${pkg.version}`);
  });

  it('download buttons look for exactly the files a release carries', () => {
    const html = read(path.join(pub, 'download', 'index.html'));
    const v = pkg.version;
    // The names the release workflow insists on (ghast-release.yml, "Checksums and notes").
    const made = [`Ghast-${v}-mac-arm64.dmg`, `Ghast-${v}-mac-x64.dmg`, `Ghast-${v}-mac-arm64.zip`, `Ghast-${v}-mac-x64.zip`, `Ghast-${v}-win-x64.exe`, `Ghast-${v}-linux-x86_64.AppImage`, `Ghast-${v}-linux-amd64.deb`, `Ghast-${v}-win-x64.exe.blockmap`, 'latest.yml', 'SHA256SUMS.txt'];
    const workflow = read(path.join(__dirname, '..', '..', '.github', 'workflows', 'ghast-release.yml'));
    const patterns = [...html.matchAll(/data-asset="([^"]+)"/g)].map(m => m[1]);
    expect(patterns).toHaveLength(5);
    const hits = patterns.map(p => made.filter(n => new RegExp(p, 'i').test(n)));
    // Each button finds one file and no two find the same one.
    for (const h of hits) expect(h).toHaveLength(1);
    expect(new Set(hits.flat()).size).toBe(5);
    for (const [name] of hits) expect(workflow).toContain(name.replace(v, '$VERSION'));
  });

  it('never sends anyone to "latest", which answers 404 until something is released', () => {
    for (const f of pages) expect(read(f), path.relative(pub, f)).not.toContain('/releases/latest');
  });

  it('says nothing is released until something is: no page offers a download as it is written', () => {
    const download = read(path.join(pub, 'download', 'index.html')), home = read(path.join(pub, 'index.html'));
    // As built without RELEASED, the page says so in words that need no script, and the files are names, not links.
    expect(download).toMatch(/data-unreleased>[\s\S]*has not been released/);
    expect(download).not.toMatch(/data-unreleased hidden/);
    expect(download).not.toMatch(/<a [^>]*data-asset/);
    expect(home).toMatch(/not released yet/);
    for (const f of pages) expect(read(f), path.relative(pub, f)).not.toMatch(/>\s*Download( for| Ghast)?\b[^<]*<\/a>/);
    // Only the script says "Download", and only from inside what it does once a release is known.
    const js = read(path.join(pub, 'assets', 'site.js'));
    expect(js.match(/Download for/g)).toHaveLength(1);
    expect(js.indexOf('Download for')).toBeGreaterThan(js.indexOf('var released = function'));
    expect(js).toContain('[data-unreleased]');
  });

  it('keeps to the brand: no dot grids, no rooms of green or highlighter, no drawn stand-ins for the app', () => {
    const css = read(path.join(pub, 'assets', 'site.css'));
    expect(css).not.toMatch(/radial-gradient|linear-gradient/);
    expect(css).not.toMatch(/\.room\.(green|yellow)|\.pill\.go\b/);
    // Green and the highlighter are never the colour of a whole surface.
    for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const fills = /background(-color)?:\s*(var\(--g\)|var\(--mark\)|#3ddba4|#ffe270)/.test(rule[2]);
      // The dot, the highlighter, a turning point's hairline on the timeline, and the caret in the island.
      if (fills) expect(rule[1].trim(), 'filled with an accent').toMatch(/^(\.dot|mark|::selection|\.hl::before|\.draft \.label|\.tl-turn::before|\.motion \.isle-type i)$/);
    }
    for (const f of pages) {
      const html = read(f), name = path.relative(pub, f);
      expect(html, name).not.toMatch(/class="[^"]*\broom (green|yellow)\b/);
      expect(html, name).not.toMatch(/<use |<symbol /);
    }
    expect(fs.existsSync(path.join(site, 'src', 'sprite.svg'))).toBe(false);
  });

  it('shows the app itself: every picture is a capture that is there, in both themes, and the film has a still to stand in for it', () => {
    const home = read(path.join(pub, 'index.html'));
    const shots = [...home.matchAll(/"(\/shots\/[^"]+)"/g)].map(m => m[1]);
    expect(shots.length).toBeGreaterThan(20);
    for (const m of home.matchAll(/src="\/shots\/([\w-]+)-light\.webp"/g)) expect(home, m[1]).toContain(`srcset="/shots/${m[1]}-dark.webp"`);
    const films = [...home.matchAll(/<video[^>]*>/g)].map(m => m[0]);
    expect(films).toHaveLength(2);
    for (const v of films) {
      // Without the script it is a still with the browser's controls; it never starts by itself, so nothing moves for someone who asked for less.
      expect(v).toMatch(/poster="\/film\/capture-(light|dark)\.webp"/);
      expect(v).toMatch(/\bmuted\b/); expect(v).toMatch(/\bcontrols\b/); expect(v).toMatch(/preload="none"/); expect(v).toMatch(/aria-label="/);
      expect(v).not.toMatch(/autoplay/);
    }
    expect(read(path.join(pub, 'assets', 'site.js'))).toMatch(/want = !still/);
    for (const scheme of ['light', 'dark']) expect(fs.statSync(path.join(pub, 'film', `capture-${scheme}.mp4`)).size).toBeLessThan(1_200_000);
  });

  it('prints no address that is somebody’s own, and takes the service’s from the build', () => {
    const mine = walk(site).filter(f => !f.includes('node_modules') && /\.(html|mjs|cjs|js|css|md|py|jsonc|txt)$/.test(f) && !/OFL\.txt$/.test(f));
    for (const f of mine) expect(read(f), path.relative(site, f)).not.toMatch(/workers\.dev|pages\.dev/);
    // As committed, no service is configured: a placeholder address in the demo, and no Explore link to nowhere.
    const home = read(path.join(pub, 'index.html'));
    expect(home).toContain('ghast.example/mira/brand-guidelines');
    expect(home).not.toMatch(/>Explore<\/a>/);
    // Built with a service and a release, both are used.
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'ghast-site-'));
    execFileSync(process.execPath, [path.join(site, 'build.mjs')], { env: { ...process.env, OUT: out, SERVICE_URL: 'https://rooms.example.org/', RELEASED: '1' }, stdio: 'ignore' });
    const built = read(path.join(out, 'index.html')), get = read(path.join(out, 'download', 'index.html'));
    expect(built).toContain('<a href="https://rooms.example.org/">Explore</a>');
    expect(built).toContain('rooms.example.org/mira/brand-guidelines');
    expect(built).not.toContain('ghast.example');
    expect(built).toMatch(/<html lang="en" data-released>/);
    expect(built).not.toMatch(/not released/);
    expect(get).toMatch(/data-unreleased hidden/);
    expect([...get.matchAll(/<a class="pill big" href="https:\/\/github\.com\/[^"]+\/releases" data-asset=/g)]).toHaveLength(5);
    // And building elsewhere left the deployed pages as they were.
    expect(read(path.join(pub, 'index.html'))).toBe(home);
  });

  it('keeps the serif italic for a person’s words and the second half of a headline', () => {
    const css = read(path.join(pub, 'assets', 'site.css'));
    for (const rule of css.matchAll(/([^{}]+)\{([^{}]*var\(--serif\)[^{}]*)\}/g)) {
      if (/^\s*:root/.test(rule[1])) continue;
      expect(rule[1].trim()).toMatch(/^(h1 em, h2 em, \.blk i, blockquote|\.blk i|\.toy input|\.tl-read i|\.prose blockquote)$/);
    }
  });

  it('draws the example project from the archive Ghast ships with, in the designer’s own words', () => {
    const home = read(path.join(pub, 'index.html'));
    const entries = JSON.parse(fs.readFileSync(path.join(site, '..', 'Resources', 'Demo', 'entries.json'), 'utf8')).filter((e: { project: string }) => e.project === 'Umbrella');
    const items = [...home.matchAll(/<li class="tl-it[^"]*"[^>]*>/g)].map(m => m[0]);
    expect(items).toHaveLength(entries.length);
    const unesc = (t: string) => t.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
    const whys = new Set(items.map(li => unesc((li.match(/data-why="([^"]*)"/) || [])[1] || '')).filter(Boolean));
    // Every line on it is one a person wrote: a reason, or a decision's own words. Nothing is made up.
    const written = new Set(entries.flatMap((e: { kind: string; rationale: string; body: string }) => [e.rationale, e.kind === 'decision' ? e.body : '']).filter(Boolean));
    for (const w of whys) expect(written.has(w), w).toBe(true);
    // Each picture on it is the example's own, exported, and there.
    for (const m of home.matchAll(/data-pic="([\w-]+)"/g)) expect(fs.existsSync(path.join(pub, 'shots', `ex-${m[1]}.webp`)), m[1]).toBe(true);
  });

  it('keeps every scene still for people who ask for less, and the page reads without the script', () => {
    const css = read(path.join(pub, 'assets', 'site.css')), js = read(path.join(pub, 'assets', 'site.js'));
    // Scroll-driven movement is only switched on under html.motion, which the script sets only when motion is not reduced.
    expect(js).toMatch(/classList\.toggle\('motion', !still\)/);
    for (const rule of css.matchAll(/([^{}]+)\{([^{}]*var\(--(p|in|e|a|b|c|t|d|o)\b[^{}]*)\}/g)) {
      if (/^\s*(\.lens|\.lens-in|\.js \.deck|\.art-|\.js \.tl-head)/.test(rule[1].trim())) continue;
      expect(rule[1].trim(), 'moves with the scroll without .motion').toMatch(/\.motion\b/);
    }
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*animation: none !important/);
  });

  // The same check as site/scripts/overflow.cjs, where a Chromium is to hand (it is skipped where none is).
  const { browser, check } = require(path.join(site, 'scripts', 'overflow.cjs'));
  it.skipIf(!browser())('never scrolls sideways, at any width from 320 to 1440, and the home page stays under 10,000px at 1440', async () => {
    const { problems, heights } = await check({ schemes: ['light'] });
    expect(problems).toEqual([]);
    expect(heights[1440]).toBeLessThan(10000);
  }, 300_000);
});
