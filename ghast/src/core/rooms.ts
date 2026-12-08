// Rooms: collections that cut across projects. A project is where work
// happened; a room is what you keep for good: brand guidelines, type you
// return to, the context you hand an agent every time. A capture can sit
// in as many rooms as you like. Stored beside the theme boards.

import { Entry, KIND_LABEL, ThemeBoard, ThemeGroup, byTime, displayTitle } from './types';

export const ROOMS_KEY = '@rooms';
export type Room = ThemeGroup;

export const STARTER_ROOMS: { title: string; note: string }[] = [
  { title: 'Brand guidelines', note: 'The rules as they stand: type, colour, voice, and the decisions behind them.' },
  { title: 'Agent context', note: 'What an agent should always know before it builds for me.' },
  { title: 'References', note: 'Things that aren’t mine that I keep coming back to.' },
  { title: 'Things I’d do again', note: 'Moves that worked, from any project.' },
];

export const roomsOf = (themes: Record<string, ThemeBoard>): Room[] => themes[ROOMS_KEY]?.groups ?? [];
export const roomsWith = (rooms: Room[], id: string): Room[] => rooms.filter(r => r.ids.includes(id));

export function addRoom(rooms: Room[], title: string, note = ''): { rooms: Room[]; room: Room } {
  const room: Room = { id: `r${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`, title: title.trim() || 'New room', note, ids: [] };
  return { rooms: [...rooms, room], room };
}
/** Puts a capture in a room, or takes it out. It stays wherever else it was. */
export function toggleInRoom(rooms: Room[], roomID: string, entryID: string): Room[] {
  return rooms.map(r => r.id !== roomID ? r : { ...r, ids: r.ids.includes(entryID) ? r.ids.filter(x => x !== entryID) : [...r.ids, entryID] });
}
export const roomEntries = (room: Room, entries: Entry[]): Entry[] => { const by = new Map(entries.map(e => [e.id, e])); return room.ids.map(id => by.get(id)).filter((e): e is Entry => !!e); };

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/**
 * A room, or a project, as one page anyone can open: the blocks in a
 * grid with your reasons under them. No account, no server; it's a
 * folder you can put anywhere. `src` maps a capture's file to its place
 * beside the page.
 */
export function publishPage(title: string, note: string, entries: Entry[], src: (file: string) => string, by = ''): string {
  const list = [...entries].sort(byTime).reverse();
  const blocks = list.map(e => {
    const t = esc(displayTitle(e));
    const pic = e.imageFile ? `<img src="${esc(src(e.imageFile))}" alt="${t}" loading="lazy">`
      : `<div class="w"><span>${esc(KIND_LABEL[e.kind])}</span><p>${esc((e.body || e.prompt || e.label || e.link || e.title || '').slice(0, 400))}</p></div>`;
    // Only web links become links: this page is opened in a browser, and a block's link can come from someone else's room or an agent.
    const link = /^https?:\/\//i.test(e.link ?? '') ? `<a href="${esc(e.link)}" rel="noopener noreferrer">${esc(e.link.replace(/^https?:\/\//, '').slice(0, 40))}</a>` : '';
    return `<figure><div class="p">${pic}</div><figcaption><b>${t}</b>${e.rationale.trim() ? `<i>${esc(e.rationale.trim())}</i>` : ''}<small>${esc(e.project)} · ${new Date(e.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} ${link}</small></figcaption></figure>`;
  }).join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>
:root{color-scheme:light dark;--p:#fcfbf9;--i:#16171b;--l:rgba(22,23,27,.12)}@media(prefers-color-scheme:dark){:root{--p:#131418;--i:#f0efeb;--l:rgba(240,239,235,.14)}}
*{box-sizing:border-box}body{margin:0;background:var(--p);color:var(--i);font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
header{padding:56px 6vw 40px;max-width:1500px;margin:auto}h1{font-size:28px;letter-spacing:-.03em;margin:0 0 12px;font-weight:600}h1 span{opacity:.45;font-weight:400}
header p{max-width:60ch;margin:0 0 6px;font-size:15px}header small{opacity:.5}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:52px 36px;padding:0 6vw 120px;max-width:1500px;margin:auto}
figure{margin:0;min-width:0}.p{aspect-ratio:1;display:grid;place-items:center}.p img{max-width:100%;max-height:100%;object-fit:contain;box-shadow:0 0 0 1px var(--l)}
.w{width:100%;height:100%;border:1px solid var(--l);padding:16px;overflow:hidden;text-align:left}.w span{font:500 9px ui-monospace,monospace;text-transform:uppercase;letter-spacing:.07em;opacity:.5}.w p{margin:8px 0 0}
figcaption{display:grid;gap:4px;padding-top:12px;text-align:center}b{font-weight:500;font-size:13px}i{font:italic 16px/1.3 Georgia,"Times New Roman",serif}small{font-size:11px;opacity:.5}a{color:inherit}
footer{padding:0 6vw 40px;max-width:1500px;margin:auto;font-size:12px;opacity:.5}
</style></head><body>
<header><h1><span>${by ? esc(by) + ' / ' : ''}</span>${esc(title)}</h1>${note.trim() ? `<p>${esc(note.trim())}</p>` : ''}<small>${list.length} block${list.length === 1 ? '' : 's'}</small></header>
<main>
${blocks}
</main>
<footer>Kept with Ghast. The words in italics are the designer’s own.</footer>
</body></html>`;
}
