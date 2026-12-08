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
// Covers, drawn by the app's own rules (ghast/src/core/cover.ts) from the example project's
// pictures: scripts/covers.cjs writes them to src/covers.json, so the build needs nothing but Node.
const COVERS = JSON.parse(readFileSync(join(src, 'covers.json'), 'utf8'));
const vivid = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return (Math.max(r, g, b) - Math.min(r, g, b)) / 255; };
// The colour a picture glows with: its most telling vivid colour, or the project's own when it has none.
const glowOf = (name) => (COVERS.pictures[name] || []).find((h) => vivid(h) > 0.16) || COVERS.covers.umbrella.glow;
// A cover as an element's style: its mesh, the colour words are set in on it, and the colour it glows with.
const coverStyle = (key) => {
  const c = COVERS.covers[key];
  if (!c) throw new Error(`No cover called ${key} in src/covers.json`);
  return ` style="--mesh: ${c.css}; --cover-ink: ${c.ink}; --glow: ${c.glow}; --top: ${c.top}; --foot: ${c.foot}"`;
};
// The theme picker on the example's cover: its own pictures first, then every curated theme.
const themes = () => [['umbrella-band', 'Its own pictures', 'own'], ...COVERS.themes.map((t) => [`${t.id}-band`, t.name, t.id])]
  .map(([key, name, id], i) => { const c = COVERS.covers[key]; return `<button type="button" role="radio" class="sw${i ? '' : ' own'}" aria-checked="${!i}" aria-label="${name}" title="${name}" data-sw="${id}" data-mesh="${esc(c.css)}" data-ink="${c.ink}" data-glow="${c.glow}" style="--sw: ${c.css}"></button>`; }).join('');
// A block: one of the example project's own pictures, mounted like a print, its name, and the designer's line in italic.
const blk = (name, title, why) => {
  const [w, h] = size(`shots/ex-${name}.webp`);
  return `<figure class="blk" style="--glow: ${glowOf(name)}"><img src="/shots/ex-${name}.webp" width="${w}" height="${h}" alt="" draggable="false"><figcaption><b>${title}</b>${why ? `<i>${why}</i>` : ''}</figcaption></figure>`;
};
// The example project's latest pictures, laid on its cover like prints.
const prints = () => COVERS.latest.slice(0, 3).map((name, i) => { const [w, h] = size(`shots/ex-${name}.webp`); return `<img class="p${i}" src="/shots/ex-${name}.webp" width="${w}" height="${h}" alt="" loading="lazy" draggable="false">`; }).join('');
// What each picture in the demo glows with, for the script.
const glows = () => esc(JSON.stringify(Object.fromEntries(Object.keys(COVERS.pictures).map((n) => [n, glowOf(n)]))));
// A file a release carries. Until there is a release it is a name, not a link.
const asset = (label, pattern) => RELEASED
  ? `<a class="pill big" href="https://github.com/${REPO}/releases" data-asset="${pattern}">${label}</a>`
  : `<span class="chip" data-asset="${pattern}">${label}</span>`;

// The example project Ghast ships with (Resources/Demo), drawn as it was kept: one lane per
// thread of work, each block at the hour it was made, decisions as turning points across
// every lane. The words are the designer's own, exactly as they are in the archive.
const timeline = () => {
  const all = JSON.parse(readFileSync(join(here, '..', 'Resources', 'Demo', 'entries.json'), 'utf8'));
  const list = all.filter((e) => e.project === 'Umbrella').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const LANES = [['Research', 'Research'], ['Visual references', 'References'], ['Intervention concepts', 'Concepts'], ['Filter overlay', 'Filter'], ['agent', 'With an agent'], ['Annotation cards', 'Annotations'], ['Escalating popups', 'Popups'], ['Deck', 'Deck']];
  const lane = (e) => e.kind === 'iteration' ? 4 : LANES.findIndex(([k]) => k === (e.ai?.topic || e.tab));
  const t0 = Date.parse('2026-03-02T12:00:00Z'), t1 = Date.parse('2026-03-25T12:00:00Z');
  const x = (iso) => (Date.parse(iso) - t0) / (t1 - t0);
  const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const VERDICT = { keep: 'Kept', notQuite: 'Not quite', deadEnd: 'Dead end' };
  const KIND = { text: 'A quote', decision: 'Decision', iteration: 'Iteration' };
  const last = {};
  let n = 0;
  const items = list.map((e) => {
    const turn = e.kind === 'decision';
    const why = turn ? e.body : e.rationale;
    const title = turn ? e.title : e.label || (e.kind === 'iteration' ? e.prompt : e.kind === 'text' ? 'A quote from ' + e.windowTitle : e.windowTitle || 'Capture');
    const meta = [day(e.createdAt), turn ? 'Decision' : LANES[lane(e)][1], VERDICT[e.verdict]].filter(Boolean).join(' · ');
    const pic = e.imageFile ? e.imageFile.slice(5, -4) : '';
    const data = `data-meta="${esc(meta)}" data-title="${esc(title)}" data-why="${esc(why || '')}"${pic ? ` data-pic="${pic}"` : ''}`;
    const words = `<span class="tl-say"><time datetime="${e.createdAt}">${day(e.createdAt)}</time>. <b>${esc(title)}</b>.${why ? ` <i>${esc(why)}</i>` : ''}${VERDICT[e.verdict] ? ` <span class="tl-v">${VERDICT[e.verdict]}.</span>` : ''}</span>`;
    if (turn) return `<li class="tl-it tl-turn" style="--x:${x(e.createdAt).toFixed(4)}" data-n="${n++}" ${data}><mark class="tl-mark" aria-hidden="true">Decision</mark>${words}</li>`;
    const l = lane(e), px = x(e.createdAt);
    const k = last[l] && px - last[l].x < 0.03 ? last[l].k + 1 : 0;
    last[l] = { x: px, k };
    let thing;
    if (pic) { const [w, h] = size(`shots/ex-${pic}.webp`); thing = `<img src="/shots/ex-${pic}.webp" width="${w}" height="${h}" loading="lazy" alt="" draggable="false">`; }
    else thing = `<span class="tl-chip">${KIND[e.kind] || e.kind}</span>`;
    return `<li class="tl-it${pic ? '' : ' tl-word'}${VERDICT[e.verdict] === 'Dead end' ? ' tl-dead' : ''}" style="--x:${px.toFixed(4)};--l:${l};--k:${k}" data-n="${n++}" ${data}><span class="tl-pic" aria-hidden="true">${thing}</span>${words}</li>`;
  });
  const ticks = ['2026-03-03', '2026-03-10', '2026-03-17', '2026-03-24'].map((d) => `<span style="--x:${x(d + 'T12:00:00Z').toFixed(4)}">${day(d + 'T12:00:00Z')}</span>`).join('');
  const days = Array.from({ length: 23 }, (_, i) => `<i style="--x:${((i + 0.5) / 23).toFixed(4)}"></i>`).join('');
  const lanes = LANES.map(([, name], i) => `<span style="--l:${i}">${name}</span>`).join('');
  // Read without the script: the line the rest of the page is about.
  const lead = list.find((e) => e.label === 'Problem');
  const read = `<p class="tl-read" aria-hidden="true" data-tl-read><span class="label" data-r-meta>${day(lead.createdAt)} · Research</span><b data-r-title>${esc(lead.label)}</b><i data-r-why>${esc(lead.rationale)}</i></p>`;
  return `<div class="tl" data-tl style="--lanes:${LANES.length}">
      <div class="tl-scroll" data-tl-scroll role="region" tabindex="0" aria-label="The timeline of Umbrella. It scrolls sideways.">
        <div class="tl-map">
          <div class="tl-days" aria-hidden="true">${days}</div>
          <div class="tl-lanes" aria-hidden="true">${lanes}</div>
          <ol class="tl-list" aria-label="Umbrella, an example project: ${list.length} things kept from 3 to 24 March, oldest first">${items.join('')}</ol>
          <div class="tl-ticks" aria-hidden="true">${ticks}</div>
          <div class="tl-head" aria-hidden="true" data-tl-head><span class="tl-ghost">${ghost('curious', 44)}</span></div>
        </div>
      </div>
      ${read}
    </div>`;
};

const fill = (text, vars) => text
  .replace(/\{\{timeline\}\}/g, () => timeline())
  .replace(/\{\{themes\}\}/g, () => themes())
  .replace(/\{\{prints\}\}/g, () => prints())
  .replace(/\{\{glows\}\}/g, () => glows())
  .replace(/ ?\{\{cover:([\w-]+)\}\}/g, (_, k) => coverStyle(k))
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
