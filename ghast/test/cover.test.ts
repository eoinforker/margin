import { describe, expect, it } from 'vitest';
import { frameStyle } from '../src/core/frame';
import { COVER_AA, THEMES, contrastOf, coverOf, extractColours, leastContrast, mergePalettes, parseHex, sampleCover, stopsFrom, themeFor, vividness } from '../src/core/cover';

/** A picture as a canvas would hand it over: RGBA, one pixel after another. */
function picture(parts: [string, number][], alpha = 255): Uint8ClampedArray {
  const total = parts.reduce((n, [, k]) => n + k, 0), out = new Uint8ClampedArray(total * 4);
  let i = 0;
  for (const [hex, k] of parts) { const [r, g, b] = parseHex(hex); for (let j = 0; j < k; j++, i += 4) out.set([r, g, b, alpha], i); }
  return out;
}

describe('colours drawn from a picture', () => {
  it('finds the colours a picture is made of', () => {
    const got = extractColours(picture([['#1d4ed8', 600], ['#f97316', 400]]));
    expect(got).toHaveLength(2);
    expect(got.map(parseHex).map(c => c[2] > c[0] ? 'blue' : 'orange').sort()).toEqual(['blue', 'orange']);
  });

  it('lets a small vivid accent in a screenshot of white and black come first', () => {
    const got = extractColours(picture([['#ffffff', 700], ['#111111', 250], ['#ff5a1f', 50]]));
    expect(vividness(parseHex(got[0]))).toBeGreaterThan(.6);
    expect(got).toHaveLength(3);
  });

  it('merges what the eye calls one colour, and leaves out specks and see-through pixels', () => {
    const got = extractColours(picture([['#2050d0', 300], ['#2252d4', 300], ['#2454d8', 300], ['#ff0000', 1]]));
    expect(got).toHaveLength(1);
    expect(extractColours(picture([['#ff0000', 50]], 0))).toEqual([]);
    expect(extractColours([])).toEqual([]);
  });

  it('is the same every time', () => {
    const px = picture([['#0c7a57', 300], ['#fde68a', 120], ['#16171b', 500]]);
    expect(extractColours(px)).toEqual(extractColours(px));
  });

  it('merges several pictures into one palette, the shared colours first', () => {
    const merged = mergePalettes([['#ff0000', '#00ff00'], ['#fe0101', '#0000ff']]);
    expect(merged[0]).toBe('#ff0000');
    expect(merged).toHaveLength(3);
  });
});

describe('a cover', () => {
  const seeds = ['Umbrella', 'Margin', 'Inbox', 'Checkout redesign', 'Brand guidelines', 'References', 'a', '名前', 'x'.repeat(300)];

  it('is the same for the same input, and differs between names', () => {
    expect(coverOf({ seed: 'Umbrella' })).toEqual(coverOf({ seed: 'Umbrella' }));
    const csss = new Set(seeds.map(s => coverOf({ seed: s }).css));
    expect(csss.size).toBeGreaterThan(5);
  });

  it('takes a chosen theme first, then the pictures, then a theme picked by the name', () => {
    expect(coverOf({ seed: 'Umbrella', theme: 'ember', colours: ['#1d4ed8'] }).from).toBe('ember');
    const pics = coverOf({ seed: 'Umbrella', colours: ['#1d4ed8', '#ffffff'] });
    expect(pics.from).toBe('pictures');
    expect(pics.css).not.toBe(coverOf({ seed: 'Umbrella' }).css);
    // Pictures with no colour in them (white, black, grey) give nothing to draw from: the name's theme is used.
    expect(coverOf({ seed: 'Umbrella', colours: ['#ffffff', '#111111', '#808080'] }).from).toBe(themeFor('Umbrella').id);
    expect(coverOf({ seed: 'Umbrella', theme: 'nonsense' }).from).toBe(themeFor('Umbrella').id);
  });

  it('makes a whole cover out of a single accent', () => {
    const s = stopsFrom(['#ff5a1f'])!;
    expect(s).toHaveLength(4);
    expect(new Set(s).size).toBe(4);
    expect(stopsFrom(['#ffffff', '#000000'])).toBeNull();
  });

  it('keeps words on it at AA everywhere, whatever it is drawn from', () => {
    const inputs = [
      ...THEMES.map(t => ({ seed: 'x', theme: t.id })),
      ...seeds.map(seed => ({ seed })),
      // Hard cases: a pale palette, a mid-grey-ish one, a clash of dark and light.
      { seed: 'pale', colours: ['#fde68a', '#fecdd3', '#bae6fd'] },
      { seed: 'mid', colours: ['#3b82f6', '#22c55e', '#ef4444'] },
      { seed: 'clash', colours: ['#facc15', '#1e1b4b', '#f0abfc'] },
      { seed: 'one', colours: ['#00ff00'] },
    ];
    for (const input of inputs) for (const words of [0, .4, .6]) {
      const c = coverOf({ ...input, words });
      expect(leastContrast(c, c.ink, 40, words), JSON.stringify({ ...input, words })).toBeGreaterThanOrEqual(COVER_AA - .05);
      expect(c.veil.a).toBeLessThanOrEqual(.9);
    }
  });

  it('only veils a cover when it has to', () => {
    // A cover that carries no words keeps every colour it has.
    for (const t of THEMES) expect(coverOf({ seed: 'x', theme: t.id, words: 1 }).veil.a).toBe(0);
    // Words low on a cover need less help than words anywhere on it, and the veil is laid only where they are.
    const anywhere = coverOf({ seed: 'Umbrella', theme: 'night' }), low = coverOf({ seed: 'Umbrella', theme: 'night', words: .6 });
    expect(low.veil.a).toBeLessThanOrEqual(anywhere.veil.a);
    expect(sampleCover(low, .5, 0)).toEqual(sampleCover({ ...low, veil: undefined }, .5, 0));
  });

  it('is sampled the way it is drawn: the wash runs from its top colour to its foot', () => {
    const c = { top: '#000000', foot: '#ffffff', blobs: [] };
    expect(sampleCover(c, .5, 0)).toEqual([0, 0, 0]);
    expect(sampleCover(c, .5, 1)).toEqual([255, 255, 255]);
    const blob = { top: '#000000', foot: '#000000', blobs: [{ x: .5, y: .5, rx: .5, ry: .5, c: '#ffffff' }] };
    expect(sampleCover(blob, .5, .5)).toEqual([255, 255, 255]);
    expect(sampleCover(blob, 0, 0)).toEqual([0, 0, 0]);
  });

  it('writes CSS a browser reads: every colour a hex, every layer a gradient', () => {
    const c = coverOf({ seed: 'Umbrella', colours: ['#f97316'] });
    expect(c.css).toMatch(/^(linear|radial)-gradient\(/);
    expect(c.css.match(/radial-gradient/g)).toHaveLength(3);
    expect(c.css).not.toMatch(/NaN|undefined/);
    expect(contrastOf(parseHex(c.ink), parseHex(c.ink === '#ffffff' ? '#000000' : '#ffffff'))).toBeGreaterThan(15);
  });
});

describe('a cover behind a framed picture', () => {
  it('is kept as a backdrop when it names a theme or the picture’s own colours, and nothing else', () => {
    expect(frameStyle({ backdrop: 'cover:garden' }).backdrop).toBe('cover:garden');
    expect(frameStyle({ backdrop: 'cover:own' }).backdrop).toBe('cover:own');
    expect(frameStyle({ backdrop: 'cover:nonsense' }).backdrop).toBe('paper');
    expect(frameStyle({ backdrop: 'cover:' }).backdrop).toBe('paper');
  });
});
