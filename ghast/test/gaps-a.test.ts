import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { edgesOf } from '../src/renderer/fingers';

// What GAPS-APP's first pass fixed, held here: a why in the web composer, a phone that answers a finger, and the
// phone's bar of four places with a floating add.

const read = (f: string) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const app = read('src/renderer/app.tsx');
const css = ['styles.css', 'ghast.css', 'chrome.css', 'cover.css', 'occasion.css', 'surfaces.css'].map(f => read(`src/renderer/${f}`)).join('\n') + read('src/web/web.css');

describe('the web composer', () => {
  it('has a why under the note or the link, kept with it in the same call, and starts empty each time', () => {
    expect(app).toMatch(/<label className="cp-why"><span>Why<\/span><textarea/);
    expect(app).toMatch(/call\('addNote', current, \{ kind: 'note', body: text, \.\.\.why \}\)/);
    expect(app).toMatch(/call\('addNote', current, \{ kind: 'link', link, label: [^}]*\.\.\.why \}\)/);
    expect(app).toMatch(/const compose = \(w: 'note' \| 'link'\) => \{ setDraft\(''\); setDraftWhy\(''\); setPop\(w\); \}/);
  });
});

describe('a phone', () => {
  it('draws no ring after a tap, and shows a press under the finger at once', () => {
    expect(css).toMatch(/\.by-touch :focus-visible \{ outline: none; \}/);
    const touch = css.slice(css.indexOf('/* ——— Fingers'));
    expect(touch).toMatch(/@media \(hover: none\) \{[^}]*\.door:active[^}]*\{ background: var\(--press\); transition-duration: var\(--t-instant\); \}/);
    expect(read('src/renderer/chrome.css')).toMatch(/@media \(hover: none\) \{\s*\.block:active/);
  });

  it('fades a sideways row only at an edge with more beyond it', () => {
    expect(edgesOf(0, 300, 300)).toBe('');
    expect(edgesOf(0, 300, 600)).toBe('r');
    expect(edgesOf(150, 300, 600)).toBe('lr');
    expect(edgesOf(300, 300, 600)).toBe('l');
    expect(edgesOf(299.5, 300, 600)).toBe('l');
    for (const at of ['r', 'l', 'lr']) expect(css).toContain(`[data-more="${at}"] { mask-image: linear-gradient(`);
  });

  it('has a bar of four named places and the add button floating over the page', () => {
    const bar = app.slice(app.indexOf('<nav className="dock bar"'), app.indexOf('</nav>', app.indexOf('<nav className="dock bar"')));
    expect([...bar.matchAll(/<span[^>]*>([A-Z][a-z]+)<\/span>/g)].map(m => m[1])).toEqual(['Library', 'Search', 'Inbox', 'You']);
    expect(css).toMatch(/\.app\.web \.fab-wrap \{ left: auto; right: 16px; translate: none; bottom: calc\(var\(--bar\) \+ 16px\);/);
  });

  it('offers the camera and the photo library first in the add sheet, and a voice note', () => {
    const sheet = app.slice(app.indexOf("<Pop className=\"add\" label=\"Add\""), app.indexOf('</Pop>', app.indexOf("<Pop className=\"add\" label=\"Add\"")));
    const rows = [...sheet.matchAll(/<span>\{?([^<]+?)\}?<\/span><\/button>/g)].map(m => m[1]);
    expect(rows.filter(r => !/area/.test(r))).toEqual(['Camera', 'Photos', "phone ? 'Files' : 'Add files'", 'Paste a link', 'Write a note', 'Say a voice note']);
    expect(read('src/web/backend.ts')).toMatch(/from === 'camera' \? choose\('image\/\*', false, true\)/);
  });
});
