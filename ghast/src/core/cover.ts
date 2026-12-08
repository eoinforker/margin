// Covers: every project and room gets one. Pure, so it can be tested and so the
// app and the service's public pages draw the same cover from the same inputs.
//
// A cover is a mesh: a vertical wash between two colours with three soft
// ellipses of colour over it. Its colours come, in order of preference, from a
// theme the person chose, from the project's own pictures, or from one of the
// curated themes picked by the name. Whatever it is made of, the words set on it
// are AA: the cover is sampled exactly as the browser composites it, and a veil
// is laid over it only when neither ink nor white would otherwise read at 4.5:1.

export type RGB = [number, number, number];

export interface CoverTheme { id: string; name: string; stops: [string, string, string, string] }

/**
 * The curated themes. Each is four colours: the top and the foot of the wash,
 * then two that bloom over it. Garden is Ghast's own and comes first.
 */
export const THEMES: readonly CoverTheme[] = [
  { id: 'garden', name: 'Garden', stops: ['#0b3d2e', '#0c7a57', '#3ddba4', '#c8f169'] },
  { id: 'dusk', name: 'Dusk', stops: ['#2a1b4d', '#6b3fa0', '#ff8a5b', '#f2c6de'] },
  { id: 'tide', name: 'Tide', stops: ['#082f49', '#1d4ed8', '#22d3ee', '#a5f3fc'] },
  { id: 'ember', name: 'Ember', stops: ['#3b0d0c', '#b3261e', '#ff5a36', '#ffc857'] },
  { id: 'orchid', name: 'Orchid', stops: ['#2e1065', '#7e22ce', '#c084fc', '#fbcfe8'] },
  { id: 'citrus', name: 'Citrus', stops: ['#2f3a05', '#ea8f0c', '#facc15', '#bef264'] },
  { id: 'rose', name: 'Rose', stops: ['#4c0519', '#be123c', '#fb7185', '#fecdd3'] },
  { id: 'sky', name: 'Sky', stops: ['#0c1e4a', '#4f46e5', '#60a5fa', '#e0e7ff'] },
  { id: 'clay', name: 'Clay', stops: ['#3a1d12', '#9a4a2a', '#e07a4f', '#f5d0b5'] },
  { id: 'lagoon', name: 'Lagoon', stops: ['#003c3c', '#0f766e', '#2dd4bf', '#fde68a'] },
  { id: 'sage', name: 'Sage', stops: ['#1f3326', '#40513b', '#9dc08b', '#edf1d6'] },
  { id: 'night', name: 'Night', stops: ['#0b0c10', '#1a1d29', '#3d4a6e', '#a3b1d6'] },
];

export const INK = '#16171b', WHITE = '#ffffff';
/** What words on a cover are held to: AA for body text, with a little to spare for the grain laid over it. */
export const COVER_AA = 4.8;

// MARK: Colour arithmetic

export const parseHex = (h: string): RGB => {
  const s = h.replace('#', '');
  const f = s.length === 3 ? s.split('').map(c => c + c).join('') : s.padEnd(6, '0').slice(0, 6);
  return [0, 2, 4].map(i => parseInt(f.slice(i, i + 2), 16) || 0) as RGB;
};
export const toHex = (c: RGB) => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const validHex = (h: unknown): h is string => typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h);

const lin = (v: number) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
export const luminance = (c: RGB) => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
export const contrastOf = (a: RGB, b: RGB) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
/** `top` at `alpha` over `under`, as a browser composites in sRGB. */
export const over = (under: RGB, top: RGB, alpha: number): RGB => [0, 1, 2].map(i => under[i] * (1 - alpha) + top[i] * alpha) as RGB;

export function toHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > .5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
export function fromHsl(h: number, s: number, l: number): RGB {
  h = ((h % 360) + 360) % 360 / 360;
  if (!s) return [l * 255, l * 255, l * 255];
  const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const t = (x: number) => { x = (x + 1) % 1; return 255 * (x < 1 / 6 ? p + (q - p) * 6 * x : x < .5 ? q : x < 2 / 3 ? p + (q - p) * (2 / 3 - x) * 6 : p); };
  return [t(h + 1 / 3), t(h), t(h - 1 / 3)];
}
/** How colourful a colour reads, 0 to 1: chroma, so a pale grey and a near-black both count as grey. */
export const vividness = ([r, g, b]: RGB) => (Math.max(r, g, b) - Math.min(r, g, b)) / 255;

/** A stable 32-bit hash of a string (FNV-1a), for every choice a cover makes. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
/** A small seeded sequence of numbers in [0, 1), so one name always lays its cover out the same way. */
function seeded(seed: string) { let x = hash(seed) || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }

// MARK: Colours from pictures

/**
 * The colours a picture is made of, most telling first: pixels (RGBA, as a
 * canvas gives them) are counted in buckets, near buckets are merged, and each
 * is weighed by how much of the picture it is and how vivid it is, so a small
 * orange in a screenshot of white and black still comes through. Transparent
 * pixels are left out. At most `most`, as #rrggbb.
 */
export function extractColours(data: ArrayLike<number>, most = 5): string[] {
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  let seen = 0;
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const k = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4);
    const c = buckets.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
    c.n++; c.r += r; c.g += g; c.b += b; buckets.set(k, c); seen++;
  }
  if (!seen) return [];
  const found = [...buckets.values()].map(c => ({ n: c.n, c: [c.r / c.n, c.g / c.n, c.b / c.n] as RGB }))
    .sort((a, b) => b.n - a.n || luminance(a.c) - luminance(b.c));
  // Merge what the eye would call one colour.
  const merged: { n: number; c: RGB }[] = [];
  for (const f of found) {
    const near = merged.find(m => dist(m.c, f.c) < 40);
    if (near) { const t = near.n + f.n; near.c = near.c.map((v, i) => (v * near.n + f.c[i] * f.n) / t) as RGB; near.n = t; }
    else merged.push({ ...f });
  }
  const score = (m: { n: number; c: RGB }) => (m.n / seen) ** .55 * (.12 + vividness(m.c) ** 1.1 * 2.4);
  return merged.filter(m => m.n / seen >= .004).sort((a, b) => score(b) - score(a) || luminance(a.c) - luminance(b.c)).slice(0, most).map(m => toHex(m.c));
}
const dist = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Several pictures' colours as one palette: what they share counts for more, and the first picture leads. */
export function mergePalettes(lists: string[][], most = 5): string[] {
  const out: { c: RGB; w: number }[] = [];
  lists.forEach((list, li) => list.forEach((h, i) => {
    const c = parseHex(h), w = (1 / (1 + i)) * (1 / (1 + li * .35));
    const near = out.find(o => dist(o.c, c) < 48);
    if (near) near.w += w; else out.push({ c, w });
  }));
  return out.sort((a, b) => b.w - a.w || luminance(a.c) - luminance(b.c)).slice(0, most).map(o => toHex(o.c));
}

// MARK: Covers

export interface Blob { x: number; y: number; rx: number; ry: number; c: string }
export interface Cover {
  /** The theme it was drawn from, or 'pictures'. */
  from: string;
  /** The wash, top (the vivid colour) and foot (the deep one), then the blooms over it, bottom first. */
  top: string; foot: string; blobs: Blob[];
  /** The colour words are set in on it, and the veil laid over where they sit so they read (alpha 0 when none is needed). */
  ink: string; veil: Veil;
  /** One colour that stands for the cover: for a glow under a card, a dot, an accent. */
  glow: string;
  /** The CSS background, layers top first. */
  css: string;
}
export interface CoverInput {
  seed: string; colours?: string[]; theme?: string | null;
  /** Where words start on it, as a fraction of its height: 0 when they may be anywhere, 1 when it carries none. */
  words?: number;
}
/** A veil: colour `c` at `a`, over the cover from `from` (a fraction of its height) down, fading in over the fifth above. */
export interface Veil { c: string; a: number; from: number }
type Mesh = { top: string; foot: string; blobs: Blob[]; veil?: Veil };
const FADE = .2;
/** How much of the veil is laid at height v. */
const veilAt = (w: Veil, v: number) => w.a <= 0 ? 0 : v >= w.from ? w.a : v <= w.from - FADE ? 0 : w.a * (v - (w.from - FADE)) / FADE;

/** A theme by its id, or null. */
export const themeOf = (id?: string | null) => THEMES.find(t => t.id === id) ?? null;
/** The theme a name falls to when there is nothing else to go on. */
export const themeFor = (seed: string) => THEMES[hash(seed.trim().toLowerCase()) % THEMES.length];

/**
 * Four colours for a mesh from what a picture gave: vivid ones lead, made a
 * little richer; a deep and a light companion of the leading hue fill in
 * what is missing, so even one accent makes a whole cover. With nothing
 * vivid at all there is no colour to draw from, and null says so.
 */
export function stopsFrom(colours: string[]): [string, string, string, string] | null {
  const cs = colours.filter(validHex).map(parseHex);
  const vivid = cs.filter(c => vividness(c) > .16);
  if (!vivid.length) return null;
  const rich = vivid.map(c => { const [h, s, l] = toHsl(c); return fromHsl(h, Math.min(1, s * 1.15 + .06), Math.min(.8, Math.max(.24, l))); });
  const [h, s] = toHsl(rich[0]);
  const deep = fromHsl(h + 8, Math.min(.85, s * .9 + .1), .16);
  const mid = rich[1] ?? fromHsl(h - 24, Math.min(.9, s + .05), .46);
  const light = rich[2] ?? fromHsl(h + 30, Math.min(.85, s * .8 + .1), .78);
  return [toHex(deep), toHex(rich[0]), toHex(mid), toHex(light)];
}

/**
 * The cover for a project or a room. The same input always draws the same
 * cover. A chosen theme wins; then the pictures' own colours; then a theme
 * picked by the name.
 */
export function coverOf({ seed, colours, theme, words = 0 }: CoverInput): Cover {
  const chosen = themeOf(theme), fromPics = !chosen && colours?.length ? stopsFrom(colours) : null;
  const t = chosen ?? (fromPics ? null : themeFor(seed));
  const stops = chosen?.stops ?? fromPics ?? t!.stops;
  const rnd = seeded(seed + '|' + stops.join(''));
  const place = (cx: number, cy: number, spread: number, r: [number, number]) => ({ x: +(cx + (rnd() - .5) * spread).toFixed(3), y: +(cy + (rnd() - .5) * spread).toFixed(3), rx: +(r[0] + rnd() * .25).toFixed(3), ry: +(r[1] + rnd() * .25).toFixed(3) });
  // Light from above, weight at the foot: the vivid colour blooms high on one side, the light one at the top of the
  // other, and the deepest gathers low where words are set. The wash itself runs from the vivid colour down to the deep one.
  const side = rnd() < .5 ? .2 : .8;
  const blobs: Blob[] = [
    { ...place(1 - side * .9, 1.02, .2, [.5, .45]), c: stops[0] },
    { ...place(side, .22, .2, [.5, .6]), c: stops[2] },
    { ...place(1 - side, -.02, .3, [.42, .5]), c: stops[3] },
  ];
  const base = { top: stops[1], foot: stops[0], blobs };
  const { ink, veil } = inkFor(base, Math.max(0, Math.min(1, words)));
  const glow = stops[2];
  return { from: chosen?.id ?? (fromPics ? 'pictures' : t!.id), ...base, ink, veil, glow, css: coverCss({ ...base, veil }) };
}

const pct = (v: number) => `${+(v * 100).toFixed(1)}%`;
export function coverCss(c: Mesh): string {
  const layers = [...c.blobs].reverse().map(b => `radial-gradient(ellipse ${pct(b.rx)} ${pct(b.ry)} at ${pct(b.x)} ${pct(b.y)}, ${b.c}, ${b.c}00)`);
  const w = c.veil, veil = w && w.a > 0 ? [w.from <= 0 ? `linear-gradient(${rgba(w.c, w.a)}, ${rgba(w.c, w.a)})`
    : `linear-gradient(${rgba(w.c, 0)} ${pct(Math.max(0, w.from - FADE))}, ${rgba(w.c, w.a)} ${pct(w.from)})`] : [];
  return [...veil, ...layers, `linear-gradient(${c.top}, ${c.foot})`].join(', ');
}
const rgba = (h: string, a: number) => { const [r, g, b] = parseHex(h); return `rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})`; };

/**
 * The colour at a point of a cover (u, v in 0..1 across and down), composited
 * exactly as the CSS above is: the wash, each ellipse fading linearly to
 * nothing at its edge, then the veil.
 */
export function sampleCover(c: Mesh, u: number, v: number): RGB {
  let px = over(parseHex(c.top), parseHex(c.foot), v);
  for (const b of c.blobs) {
    const d = Math.hypot((u - b.x) / b.rx, (v - b.y) / b.ry);
    if (d < 1) px = over(px, parseHex(b.c), 1 - d);
  }
  return c.veil ? over(px, parseHex(c.veil.c), veilAt(c.veil, v)) : px;
}

/** The least contrast for words in `ink` anywhere they may sit (from `from` down): sampled on a fine grid, corners and edges included. */
export function leastContrast(c: Mesh, ink: string, n = 24, from = 0): number {
  const k = parseHex(ink);
  let least = 21;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) least = Math.min(least, contrastOf(sampleCover(c, i / n, from + (1 - from) * j / n), k));
  return least;
}

/**
 * Ink or white, whichever needs less help; and the least veil (of the
 * cover's own deepest colour for white words, of white for ink) that makes
 * every point of the cover read at AA.
 */
export function inkFor(c: Mesh, from = 0): { ink: string; veil: Veil } {
  // A cover that carries no words is never veiled; its ink is only for what is laid on it in a frame of its own.
  if (from >= 1) return { ink: leastContrast(c, INK, 16) > leastContrast(c, WHITE, 16) + 1 ? INK : WHITE, veil: { c: '#0c0d10', a: 0, from: 1 } };
  const tries = [
    { ink: WHITE, veil: '#0c0d10' },
    { ink: INK, veil: '#ffffff' },
  ].map(t => {
    const veil = (a: number): Veil => ({ c: t.veil, a: +a.toFixed(2), from });
    for (let a = 0; a <= .9; a += .04) if (leastContrast({ ...c, veil: veil(a) }, t.ink, 16, from) >= COVER_AA) {
      // Checked again at the fine grid, since the coarse one may step over the worst point.
      for (; a <= .9; a += .02) if (leastContrast({ ...c, veil: veil(a) }, t.ink, 24, from) >= COVER_AA) return { ink: t.ink, veil: veil(a) };
    }
    return { ink: t.ink, veil: veil(.9) };
  });
  // White words read best on a cover; ink is chosen only when it needs clearly less veil.
  return tries[1].veil.a + .08 < tries[0].veil.a ? tries[1] : tries[0];
}
