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
    expect(pages.map(f => path.relative(pub, f)).sort()).toEqual(['404.html', 'changelog/index.html', 'colophon/index.html', 'compare/are-na/index.html', 'compare/figma/index.html', 'compare/index.html', 'compare/sublime/index.html', 'download/index.html', 'index.html', 'manifesto/index.html', 'pricing/index.html', 'privacy/index.html', 'terms/index.html']);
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

  it('keeps to Brand v6: flat colour, no gradient, glass, blur, tilt or eyebrow capitals, modest corners, and green only where it is the accent', () => {
    const css = read(path.join(pub, 'assets', 'site.css')).replace(/\/\*[\s\S]*?\*\//g, '');
    // No gradient of any kind, anywhere: a cover is the work itself on one flat colour.
    expect(css).not.toMatch(/gradient\(/);
    for (const f of pages) expect(read(f), path.relative(pub, f)).not.toMatch(/gradient\(/);
    // No glass, no blurred light behind things, no gradient text, no tilt.
    expect(css).not.toMatch(/backdrop-filter|filter:\s*blur|drop-shadow\(|mix-blend-mode|background-clip:\s*text|perspective|rotate[XY]\(|text-transform:\s*uppercase/);
    expect(css).not.toMatch(/@keyframes\s+\w*(drift|shimmer|sheen|bob|fling|float|glow|confetti)/i);
    for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const sel = rule[1].trim(), body = rule[2];
      // Corners: 4px for a print, 6px for a card, up to 12px for a panel; anything rounder is a pill or a circle.
      for (const m of body.matchAll(/border-radius:\s*([^;]+)/g)) {
        const v = m[1].trim();
        if (/^var\(--r(-s|-l)?\)$|999px|50%/.test(v)) continue;
        for (const n of v.match(/[\d.]+(?=px)/g) || []) expect(+n, `${sel}: ${v}`).toBeLessThanOrEqual(12);
      }
      // One shadow, and only for something that floats.
      if (/box-shadow:\s*(?!none)/.test(body)) expect(sel, 'a shadow on something that does not float').toMatch(/^$/);
      // Green fills only the Get Ghast pill, the big button when it is pressed, a decision card and a selection.
      if (/background(-color)?:\s*(var\(--(go|go-hover|garden)\)|#3ddba4|#0c7a57)/.test(body)) expect(sel, 'filled with green').toMatch(/^(\.pill\.go(:hover)?|\.foot \.pill\.go|\.notice \.pill\.go|\.soft:hover|\.dec|::selection)$/);
    }
    // Every cover on every page is one of the flat covers cover.ts drew, with the ink it chose.
    const made = JSON.parse(fs.readFileSync(path.join(site, 'src', 'covers.json'), 'utf8'));
    const known = new Map(Object.values(made.covers).map((c: any) => [c.css, c.ink]));
    for (const f of pages) for (const m of read(f).matchAll(/style="--cover: ([^;"]+); --cover-ink: ([^;"]+);"/g)) {
      expect(known.get(m[1]), `${path.relative(pub, f)}: ${m[1]}`).toBe(m[2]);
    }
    // No drawn ghost outside the logo and the one empty page.
    for (const f of pages) if (!f.endsWith('404.html')) expect(read(f), path.relative(pub, f)).not.toMatch(/class="ghost /);
    for (const f of pages) {
      const html = read(f), name = path.relative(pub, f);
      expect(html, name).not.toMatch(/<use |<symbol /);
      // The generated cadence.
      expect(html, name).not.toMatch(/ready when you are|\b\w+, kept\.|good morning\./i);
    }
    expect(fs.existsSync(path.join(site, 'src', 'sprite.svg'))).toBe(false);
  });

  it('draws its covers exactly as the app does: one flat colour from the example project’s own pictures, words in the ink cover.ts chose', async () => {
    const { coverOf, mergePalettes, THEMES } = await import('../src/core/cover');
    const made = JSON.parse(fs.readFileSync(path.join(site, 'src', 'covers.json'), 'utf8'));
    // A project's cover comes from its latest four pictures, as useCover reads them.
    const entries = JSON.parse(fs.readFileSync(path.join(site, '..', 'Resources', 'Demo', 'entries.json'), 'utf8'))
      .filter((e: { project: string; imageFile?: string }) => e.project === 'Umbrella' && (e.imageFile || '').startsWith('demo-'))
      .sort((a: { createdAt: string }, b: { createdAt: string }) => b.createdAt.localeCompare(a.createdAt));
    expect(made.latest).toEqual(entries.slice(0, 4).map((e: { imageFile: string }) => e.imageFile.slice(5, -4)));
    const colours = mergePalettes(made.latest.map((n: string) => made.pictures[n]));
    for (const key of ['umbrella', 'umbrella-band']) {
      const c = coverOf({ seed: 'Umbrella', colours });
      expect(made.covers[key].css, `${key} is one flat colour`).toMatch(/^#[0-9a-f]{6}$/);
      expect(c.from).toBe('pictures');
      expect(made.covers[key].css, key).toBe(c.css); expect(made.covers[key].ink, key).toBe(c.ink);
    }
    for (const t of THEMES) {
      expect(made.covers[t.id].css, t.id).toBe(coverOf({ seed: 'Ghast', theme: t.id }).css);
      expect(made.covers[t.id].ink, t.id).toBe(coverOf({ seed: 'Ghast', theme: t.id }).ink);
    }
    const home = read(path.join(pub, 'index.html'));
    // Umbrella's cover on the home page is the one the app draws, with its own pictures laid on it.
    const own = new RegExp(`<span class="cover" style="--cover: ${made.covers.umbrella.css}; --cover-ink: ${made.covers.umbrella.ink};">((?:<img [^>]+>){4})`);
    const m = home.match(own);
    expect(m, 'Umbrella’s cover').toBeTruthy();
    expect([...m![1].matchAll(/ex-([\w-]+)\.webp/g)].map(x => x[1])).toEqual(made.latest);
  });

  it('shows the app itself: every picture of it is a capture that is there, in both themes, and the film has a still to stand in for it', () => {
    const home = read(path.join(pub, 'index.html'));
    const shots = [...home.matchAll(/"(\/shots\/[^"]+)"/g)].map(m => m[1]);
    expect(shots.length).toBeGreaterThan(15);
    for (const f of pages) for (const m of read(f).matchAll(/src="\/shots\/([\w-]+)-light\.webp"/g)) expect(read(f), m[1]).toContain(`srcset="/shots/${m[1]}-dark.webp"`);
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
    // The photographs are credited, on the colophon and beside the files.
    const credits = read(path.join(pub, 'photos', 'CREDITS.md')), colophon = read(path.join(pub, 'colophon', 'index.html'));
    for (const f of pages) for (const m of read(f).matchAll(/src="\/photos\/([\w-]+\.\w+)"/g)) {
      expect(credits, m[1]).toContain('`' + m[1] + '`');
      expect(colophon, m[1]).toMatch(/metmuseum\.org/);
    }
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

  it('keeps the serif italic for a person’s own words, and never sets a headline in it', () => {
    const css = read(path.join(pub, 'assets', 'site.css'));
    for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const sel = rule[1].trim(), body = rule[2];
      if (/^\s*:root|^@font-face/.test(sel)) continue;
      // The italic: a block's why, a decision's words. Nothing else.
      if (/var\(--serif\)|font-style:\s*italic|\bitalic\b/.test(body)) expect(sel).toMatch(/^(\.why)$/);
      if (/var\(--display\)/.test(body)) expect(body, sel).not.toMatch(/italic/);
    }
    for (const f of pages) expect(read(f), path.relative(pub, f)).not.toMatch(/<h[1-3][^>]*>[^<]*<(i|em)\b/);
    expect(css).toMatch(/@font-face \{ font-family: "Newsreader Display"; src: url\("\/fonts\/newsreader-500\.woff2"\)[^}]*font-style: normal/);
    expect(fs.existsSync(path.join(pub, 'fonts', 'newsreader-500.woff2'))).toBe(true);
  });

  it('draws the example project from the archive Ghast ships with, in the designer’s own words', () => {
    const home = read(path.join(pub, 'index.html'));
    const entries = JSON.parse(fs.readFileSync(path.join(site, '..', 'Resources', 'Demo', 'entries.json'), 'utf8')).filter((e: { project: string }) => e.project === 'Umbrella');
    const unesc = (t: string) => t.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
    const whys = [...home.matchAll(/<i class="why">([^<]*)<\/i>/g)].map(m => unesc(m[1]));
    expect(whys.length).toBeGreaterThan(6);
    // Every line in the italic is one a person wrote: a reason, or a decision's own words. Nothing is made up.
    const written = new Set(entries.flatMap((e: { kind: string; rationale: string; body: string }) => [e.rationale, e.kind === 'decision' ? e.body : '']).filter(Boolean));
    for (const w of whys) expect(written.has(w), w).toBe(true);
    // Each call shown on a block is the one the designer made.
    const VERDICT: Record<string, string> = { keep: 'Kept', notQuite: 'Not quite', deadEnd: 'Dead end' };
    for (const m of home.matchAll(/<figure class="blk"><img src="\/shots\/ex-([\w-]+)\.webp"[^>]*>(?:<span class="tag[^"]*">([^<]+)<\/span>)?/g)) {
      expect(fs.existsSync(path.join(pub, 'shots', `ex-${m[1]}.webp`)), m[1]).toBe(true);
      const e = entries.find((x: { imageFile?: string }) => x.imageFile === `demo-${m[1]}.jpg`);
      expect(e, m[1]).toBeTruthy();
      if (m[2]) expect(m[2]).toBe(VERDICT[e.verdict]);
    }
  });

  it('keeps every line still for people who ask for less, and the page reads without the script', () => {
    const css = read(path.join(pub, 'assets', 'site.css')).replace(/\/\*[\s\S]*?\*\//g, ''), js = read(path.join(pub, 'assets', 'site.js'));
    // The one fade is only switched on under html.motion, which the script sets only when motion is not reduced.
    expect(js).toMatch(/classList\.toggle\('motion', !still\)/);
    for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (/opacity:\s*\.\d|transition:|animation:/.test(rule[2]) && !/prefers-reduced-motion|^\s*\*/.test(rule[1])) expect(rule[1].trim(), 'moves without .motion').toMatch(/^\.motion\b/);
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
