// The public face: an explore page, a profile, a room. Plain HTML with
// no scripts, so a link to a room works anywhere and loads at once.

import type { Profile, PublicRoom } from './app';

const esc = (s: string) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const day = (iso: string) => { const d = new Date(iso); return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' }); };
const MARK = '<svg width="22" height="22" viewBox="8 4 104 108" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M24 62C24 32 40 14 60 14s36 18 36 48v38c0 6-6 7-10 2l-6-7c-2-2.5-6-2.5-8 0l-6 7c-3 3.5-9 3.5-12 0l-6-7c-2-2.5-6-2.5-8 0l-6 7c-4 5-10 4-10-2ZM46 44a8 10 0 1 0 0 20 8 10 0 1 0 0-20ZM74 44a8 10 0 1 0 0 20 8 10 0 1 0 0-20Z"/></svg>';

const CSS = `
:root{color-scheme:light dark;--p:#fcfbf9;--r:#f5f3ee;--i:#16171b;--i2:rgba(22,23,27,.7);--i3:rgba(22,23,27,.46);--l:rgba(22,23,27,.1);--e:rgba(22,23,27,.17)}
@media(prefers-color-scheme:dark){:root{--p:#131418;--r:#191a1f;--i:#f0efeb;--i2:rgba(240,239,235,.7);--i3:rgba(240,239,235,.46);--l:rgba(240,239,235,.1);--e:rgba(240,239,235,.18)}}
*{box-sizing:border-box}body{margin:0;background:var(--p);color:var(--i);font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}.wrap{max-width:1500px;margin:auto;padding:0 5vw}
nav{display:flex;align-items:center;gap:8px;height:64px;font-weight:600;letter-spacing:-.02em;font-size:15px}nav a{display:flex;align-items:center;gap:8px}nav span{margin-left:auto;font-weight:400;font-size:13px;color:var(--i3)}
h1{font-size:28px;line-height:1.15;letter-spacing:-.03em;font-weight:600;margin:14px 0 22px;display:flex;flex-wrap:wrap;gap:0 10px}h1 a,h1 i{color:var(--i3);font-style:normal}h1 i{font-weight:400}h1 a:hover{color:var(--i)}
.info{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0 28px;margin-bottom:56px}.info h4{font-weight:400;font-size:12.5px;color:var(--i2);margin:0 0 8px;padding-bottom:7px;border-bottom:1px solid var(--e)}
.info p{margin:0 0 8px;font-size:13px}.info dl{margin:0;display:grid;grid-template-columns:1fr auto;font-size:12.5px}.info dt,.info dd{margin:0;padding:4px 0;border-bottom:1px solid var(--l)}.info dt{color:var(--i2)}.info dd{text-align:right}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(228px,1fr));gap:46px 34px;padding-bottom:120px}
figure{margin:0;min-width:0}.pic{aspect-ratio:1;display:grid;place-items:center}.pic img{max-width:100%;max-height:100%;object-fit:contain;box-shadow:0 0 0 1px var(--l)}
.words{width:100%;height:100%;border:1px solid var(--e);padding:16px;overflow:hidden;text-align:left}.words span{font:500 9px ui-monospace,Menlo,monospace;text-transform:uppercase;letter-spacing:.07em;color:var(--i3)}.words p{margin:8px 0 0}
figcaption{display:grid;gap:4px;padding-top:12px;text-align:center}figcaption b{font-weight:400;font-size:12.5px;color:var(--i2)}figcaption i{font:italic 16px/1.3 Georgia,"Times New Roman",serif}figcaption small{font-size:11px;color:var(--i3)}figcaption small a{text-decoration:underline}
.chans{display:grid;gap:22px;padding-bottom:120px}.chan{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:22px}
.card{aspect-ratio:1;border:1px solid var(--e);border-radius:16px;background:var(--r);padding:14px;display:flex;flex-direction:column;gap:3px;overflow:hidden}.card:hover{background:var(--i);color:var(--p)}
.card b{font-weight:600;font-size:16px;line-height:1.15;letter-spacing:-.02em;margin-bottom:auto}.card span{font:10.5px ui-monospace,Menlo,monospace;opacity:.6}
.none{color:var(--i3);padding:40px 0 120px}footer{padding:0 0 40px;font-size:12px;color:var(--i3);display:flex;gap:18px;justify-content:space-between}footer a{text-decoration:underline}footer a:hover{color:var(--i)}
.more{display:flex;justify-content:center;margin:-76px 0 120px}.more a,button{font:500 13px/1 inherit;font-family:inherit;height:36px;padding:0 16px;border-radius:999px;border:1px solid var(--e);display:inline-flex;align-items:center;background:none;color:var(--i);cursor:pointer}.more a:hover{background:var(--i);color:var(--p)}
.say{max-width:460px;padding:8px 0 120px}.say p{margin:0 0 22px;color:var(--i2);font-size:15px;line-height:1.5}.say p.bad{color:var(--i)}.say p.bad:before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:#c8442f;margin-right:8px;vertical-align:1px}
form{display:grid;gap:18px}label{display:grid;gap:7px;font-size:12.5px;color:var(--i2)}input,select,textarea{font:15px/1.4 inherit;font-family:inherit;color:var(--i);background:var(--p);border:1px solid var(--e);border-radius:10px;padding:10px 12px;width:100%}textarea{min-height:110px;resize:vertical}
input:focus,select:focus,textarea:focus,button:focus-visible,a:focus-visible{outline:2px solid var(--i);outline-offset:2px}button{justify-self:start;background:var(--i);color:var(--p);border-color:var(--i);height:40px;padding:0 20px}
@media(max-width:900px){.info{grid-template-columns:1fr 1fr}.chan{grid-template-columns:repeat(3,minmax(0,1fr))}.chan>:nth-child(n+4){display:none}}
`;

const page = (title: string, inner: string, foot = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${CSS}</style></head><body><div class="wrap">
<nav><a href="/">${MARK}Ghast</a><span>A designer’s process, kept.</span></nav>
${inner}
<footer><span>Kept with Ghast. Words in italics are the designer’s own.</span>${foot}</footer></div></body></html>`;

const chan = (r: PublicRoom, withOwner: boolean) => `<div class="chan"><a class="card" href="/${esc(r.handle)}/${esc(r.slug)}"><b>${esc(r.title)}</b>${withOwner ? `<span>@${esc(r.handle)}</span>` : ''}<span>${r.count} block${r.count === 1 ? '' : 's'}</span></a>
${r.covers.map(f => `<a class="pic" href="/${esc(r.handle)}/${esc(r.slug)}"><img src="/files/${esc(f)}" alt="" loading="lazy"></a>`).join('')}</div>`;

// Lists come a page at a time; the link carries the marker for the next one.
const more = (next?: string) => next ? `<p class="more"><a href="?cursor=${esc(encodeURIComponent(next))}">Older rooms</a></p>` : '';

export function explorePage(rooms: PublicRoom[], next?: string): string {
  return page('Ghast', `<h1><span>Ghast</span><i>/</i>Explore</h1>${rooms.length ? `<div class="chans">${rooms.map(r => chan(r, true)).join('\n')}</div>${more(next)}` : '<p class="none">No public rooms yet.</p>'}`);
}

export function profilePage(p: Profile): string {
  return page(`${p.name} on Ghast`, `<h1><a href="/">Ghast</a><i>/</i>${esc(p.name)}</h1>
<div class="info"><section><h4>Info</h4>${p.bio ? `<p>${esc(p.bio)}</p>` : ''}<dl><dt>Handle</dt><dd>@${esc(p.handle)}</dd><dt>Joined</dt><dd>${day(p.joined)}</dd><dt>Rooms</dt><dd>${p.roomCount}</dd><dt>Followers</dt><dd>${p.followers}</dd></dl></section></div>
${p.rooms.length ? `<div class="chans">${p.rooms.map(r => chan(r, false)).join('\n')}</div>${more(p.next)}` : '<p class="none">No public rooms yet.</p>'}`);
}

export function roomPage(r: PublicRoom): string {
  const blocks = (r.blocks ?? []).map(b => {
    const pic = b.file ? `<img src="/files/${esc(b.file)}" alt="${esc(b.title)}" loading="lazy">` : `<div class="words"><span>${esc(b.kind)}</span><p>${esc((b.body || b.link || b.title).slice(0, 400))}</p></div>`;
    const via = b.via ? ` · via <a href="/${esc(b.via.handle)}/${esc(b.via.slug)}">@${esc(b.via.handle)}</a>` : '';
    const link = /^https?:\/\//i.test(b.link) ? ` · <a href="${esc(b.link)}" rel="nofollow noopener">${esc(b.link.replace(/^https?:\/\//i, '').slice(0, 36))}</a>` : '';
    const conn = b.connections ? ` · connected ${b.connections}×` : '';
    return `<figure id="${esc(b.id)}"><div class="pic">${pic}</div><figcaption><b>${esc(b.title)}</b>${b.why.trim() ? `<i>${esc(b.why.trim())}</i>` : ''}<small>${esc(day(b.madeAt))}${via}${link}${conn}</small></figcaption></figure>`;
  }).join('\n');
  return page(`${r.title} · ${r.name}`, `<h1><a href="/">Ghast</a><i>/</i><a href="/${esc(r.handle)}">${esc(r.name)}</a><i>/</i>${esc(r.title)}</h1>
<div class="info"><section><h4>Info</h4>${r.note ? `<p>${esc(r.note)}</p>` : ''}<dl><dt>By</dt><dd>@${esc(r.handle)}</dd><dt>Modified</dt><dd>${day(r.updatedAt)}</dd><dt>Length</dt><dd>${r.count}</dd></dl></section></div>
<div class="grid">${blocks}</div>`, `<a href="/report/${esc(r.handle)}/${esc(r.slug)}" rel="nofollow">Report this room</a>`);
}

export const notFoundPage = () => page('Not here · Ghast', '<h1><a href="/">Ghast</a><i>/</i>Nothing here</h1><p class="none">This room isn’t public, or it never was.</p>');

/** A page that only says something: an address confirmed, a link expired, a report received. */
export const messagePage = (title: string, text: string) => page(`${title} · Ghast`, `<h1><a href="/">Ghast</a><i>/</i>${esc(title)}</h1><div class="say"><p>${esc(text)}</p></div>`);

/** Where the link in a password email lands. The token rides in a hidden field; the page is never cached. */
export const resetPage = (token: string, error = '') => page('New password · Ghast', `<h1><a href="/">Ghast</a><i>/</i>New password</h1>
<div class="say">${error ? `<p class="bad">${esc(error)}</p>` : '<p>Choose a new password. Every device signed in to your account will be signed out.</p>'}
<form method="post" action="/reset"><input type="hidden" name="token" value="${esc(token)}">
<label>New password<input type="password" name="password" minlength="8" maxlength="200" autocomplete="new-password" required autofocus></label>
<button>Change password</button></form></div>`);

const REASON: Record<string, string> = { spam: 'Spam or advertising', harassment: 'Harassment or hate', copyright: 'Someone else’s work, used without permission', sexual: 'Sexual content', violence: 'Violence or threats', illegal: 'Something illegal', other: 'Something else' };
export const reportPage = (r: PublicRoom, reasons: readonly string[], error = '') => page(`Report ${r.title} · Ghast`, `<h1><a href="/">Ghast</a><i>/</i><a href="/${esc(r.handle)}/${esc(r.slug)}">${esc(r.title)}</a><i>/</i>Report</h1>
<div class="say">${error ? `<p class="bad">${esc(error)}</p>` : `<p>Tell us what is wrong with this room by @${esc(r.handle)}. A person reads every report. The room’s owner isn’t told who sent it.</p>`}
<form method="post" action="/report/${esc(r.handle)}/${esc(r.slug)}">
<label>What is wrong<select name="reason" required><option value="">Choose one</option>${reasons.map(k => `<option value="${esc(k)}">${esc(REASON[k] ?? k)}</option>`).join('')}</select></label>
<label>Anything that helps us find it (optional)<textarea name="details" maxlength="2000"></textarea></label>
<button>Send report</button></form></div>`);
