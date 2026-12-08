// The website as it is deployed (site/public): every link between its pages
// leads somewhere, and the download buttons look for the files a release makes.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';

const pub = path.join(__dirname, '..', '..', 'site', 'public');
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
      for (const m of html.matchAll(/\b(?:href|src|srcset)="(\/[^"]*)"/g)) {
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
    // Without a release the page has to say so; the script reveals this line.
    expect(read(path.join(pub, 'download', 'index.html'))).toMatch(/data-unreleased hidden/);
    expect(read(path.join(pub, 'assets', 'site.js'))).toContain('[data-unreleased]');
  });
});
