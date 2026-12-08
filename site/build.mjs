// Assembles site/src into site/public: one layout, a page per file.
// No dependencies. Run: node build.mjs   (SITE_URL=https://example.com to
// emit canonical links and absolute Open Graph addresses).
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, 'src'), pub = join(here, 'public');
// OUT writes the pages somewhere else (the site's test builds with other options without touching public/).
const out = process.env.OUT || pub;
// Options, all from the environment:
//   SITE_URL     where the site lives, for canonical links and the Open Graph picture.
//   SERVICE_URL  where public rooms live (a deployed ghast/service). Unset, the footer has no
//                Explore link and the public-room demo shows a placeholder address.
//   RELEASED=1   a release with Ghast's files is published. Unset, every page says plainly that
//                there is nothing to download yet (the script still looks, and says so if there is).
//   OUT          where to write the pages; public/ unless set.
//   REPO         owner/name on GitHub, for the source and releases links.
const REPO = process.env.REPO || 'eoinforker/margin';
const SERVICE = (process.env.SERVICE_URL || '').replace(/\/$/, '');
const SERVICE_HOST = SERVICE ? SERVICE.replace(/^https?:\/\//, '') : 'ghast.example';
const RELEASED = process.env.RELEASED === '1';
const SITE = (process.env.SITE_URL || '').replace(/\/$/, '');
const version = JSON.parse(readFileSync(join(here, '..', 'ghast', 'package.json'), 'utf8')).version;

// The ghost, as in ghast/src/renderer/ghost.tsx: one silhouette, two eyes.
const BODY = 'M24 62C24 32 40 14 60 14s36 18 36 48v38c0 6-6 7-10 2l-6-7c-2-2.5-6-2.5-8 0l-6 7c-3 3.5-9 3.5-12 0l-6-7c-2-2.5-6-2.5-8 0l-6 7c-4 5-10 4-10-2Z';
const mark = (size = 22) => `<svg class="mark" width="${size}" height="${size}" viewBox="8 4 104 108" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${BODY}M46 44a8 10 0 1 0 0 20 8 10 0 1 0 0-20ZM74 44a8 10 0 1 0 0 20 8 10 0 1 0 0-20Z"/></svg>`;
// Every eye is drawn in all three states; the mood class picks one, so the
// site's script can change a ghost's mood by changing its class.
const ghost = (mood = 'happy', size = 96) => {
  const line = 'fill="none" stroke="var(--eye)" stroke-width="5.5" stroke-linecap="round"';
  const eye = (x, side) => `<g class="eye ${side}"><ellipse class="e-open" cx="${x}" cy="54" rx="8" ry="10" fill="var(--eye)"/><path class="e-arc" d="M${x - 8} 58q8-11 16 0" ${line}/><path class="e-shut" d="M${x - 8} 55h16" ${line}/></g>`;
  const zzz = '<g class="g-zzz" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M100 14h9l-9 10h9" stroke-width="2.5"/><path d="M113 0h6l-6 7h6" stroke-width="2"/></g>';
  return `<svg class="ghost ${mood}" width="${size}" height="${size}" viewBox="-4 -8 128 128" aria-hidden="true"><g class="g-all"><path d="${BODY}" fill="currentColor"/><g class="g-look"><g class="g-eyes">${eye(46, 'l')}${eye(74, 'r')}</g></g></g>${zzz}</svg>`;
};
// How large a WebP is, read from its header, so pictures hold their place before they load.
const size = (file) => {
  const b = readFileSync(join(pub, file)), kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)];
};
// A still of the app from public/shots, as the day and the night draw it.
const shot = (name, alt, eager) => {
  const [w, h] = size(`shots/${name}-light.webp`);
  return `<picture><source srcset="/shots/${name}-dark.webp" media="(prefers-color-scheme: dark)"><img src="/shots/${name}-light.webp" width="${w}" height="${h}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} alt="${alt}"></picture>`;
};
// A block: one of the example project's own pictures with square corners, its name, and the designer's line in italic.
const blk = (name, title, why) => {
  const [w, h] = size(`shots/ex-${name}.webp`);
  return `<figure class="blk"><img src="/shots/ex-${name}.webp" width="${w}" height="${h}" alt="" draggable="false"><figcaption><b>${title}</b>${why ? `<i>${why}</i>` : ''}</figcaption></figure>`;
};
// A file a release carries. Until there is a release it is a name, not a link.
const asset = (label, pattern) => RELEASED
  ? `<a class="pill big" href="https://github.com/${REPO}/releases" data-asset="${pattern}">${label}</a>`
  : `<span class="chip" data-asset="${pattern}">${label}</span>`;

const fill = (text, vars) => text
  .replace(/\[\[released: ([^\]]*?) \|\| ([^\]]*?)\]\]/g, (_, yes, no) => RELEASED ? yes : no)
  .replace(/\{\{blk:([\w-]+)\|([^|}]*)\|([^}]*)\}\}/g, (_, n, t, w) => blk(n, t, w))
  .replace(/\{\{shot:([\w-]+)\|([^}]*)\}\}/g, (_, n, a) => shot(n, a))
  .replace(/\{\{asset:([^|}]*)\|([^}]*)\}\}/g, (_, l, p) => asset(l, p))
  .replace(/\{\{ghost:(\w+):(\d+)\}\}/g, (_, m, s) => ghost(m, +s))
  .replace(/\{\{mark:(\d+)\}\}/g, (_, s) => mark(+s))
  .replace(/\{\{(\w+)\}\}/g, (all, k) => k in vars ? vars[k] : all);

const layout = readFileSync(join(src, 'layout.html'), 'utf8');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

for (const file of readdirSync(join(src, 'pages')).filter((f) => f.endsWith('.html'))) {
  // A page is a few "key: value" lines, a line of three dashes, then its body.
  const [head, ...rest] = readFileSync(join(src, 'pages', file), 'utf8').split(/^---$/m);
  const meta = Object.fromEntries(head.trim().split('\n').map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]));
  const path = meta.path || '/';
  const vars = {
    repo: REPO, service_host: SERVICE_HOST, version, year: '2026',
    explore: SERVICE ? `\n        <li><a href="${SERVICE}/">Explore</a></li>` : '', released: RELEASED ? ' data-released' : '',
    title: esc(meta.title), description: esc(meta.description), path,
    canonical: SITE && meta.robots !== 'noindex' ? `<link rel="canonical" href="${SITE}${path}">\n<meta property="og:url" content="${SITE}${path}">` : '',
    robots: meta.robots ? `<meta name="robots" content="${meta.robots}">` : '',
    og_image: `${SITE}/og.png`, body_class: meta.class || '',
  };
  const html = fill(fill(layout, { ...vars, content: rest.join('---').trim() }), vars);
  const target = meta.out ? join(out, meta.out) : join(out, path, 'index.html');
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, html);
  console.log(target.startsWith(here) ? target.slice(here.length + 1) : target);
}
