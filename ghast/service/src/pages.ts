// The public face: explore, a profile, a room, a single block, and the few
// pages that only say something. Plain HTML with its styles inline and no
// scripts, so a link works anywhere, loads at once, and passes a
// Content-Security-Policy of default-src 'none'. The look is the website's
// (site/src/assets/site.css): the same tokens, floating pills and footer.

import { avatarSVG } from '../../src/core/avatar';
import { coverOf } from '../../src/core/cover';
import { keepsakeSVG } from '../../src/core/keepsakeart';
import { KEEPSAKES, KeepsakeKind } from '../../src/core/rewards';
import type { BlockView, KeptBlock, Profile, PublicBlock, PublicRoom } from './app';
import { WORK_CSS, workSection } from './process';

/** What a page needs to know about where it is served. */
export interface Site {
  /** This service's own address, for absolute links in meta tags. */
  origin: string;
  /** The website's address (SITE_URL), or '' when there isn't one: then the links to it are left out. */
  home: string;
  /** Which static files this service was given to serve: the fonts, the preview card, the icon. */
  fonts: boolean; card: boolean; icon: boolean;
  /** Ghast for the browser is served here, at /app: the pages link into it. */
  app?: boolean;
  /** Who is reading, when they are signed in on the web: then a page carries its two forms (follow, keep), each with the value that proves it came from here. */
  me?: { handle: string; csrf: string };
}
export interface Head {
  title: string; desc: string;
  /** The page's one true address, without a query. Left out for pages that shouldn't be indexed. */
  path?: string;
  image?: { src: string; w?: number; h?: number; alt: string };
  type?: 'website' | 'article' | 'profile';
  /** Address of the feeds for this page, without the extension. */
  feed?: { base: string; title: string };
  noindex?: boolean;
  /** Which link in the navigation is this page. */
  here?: 'explore';
  foot?: string;
  /** Where in the app this page is: 'room/handle/slug' or 'person/handle'. */
  open?: string;
  /** Styles only this page needs, after the shared ones. */
  css?: string;
}

export const esc = (s: string) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const enc = encodeURIComponent;
export const day = (iso: string) => { const d = new Date(iso); return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }); };
export const cut = (s: string, n: number) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
export const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const roomPath = (r: { handle: string; slug: string }) => `/${enc(r.handle)}/${enc(r.slug)}`;
export const blockPath = (r: { handle: string; slug: string }, id: string) => `${roomPath(r)}/${enc(id)}`;

// The ghost, as in ghast/src/renderer/ghost.tsx: one silhouette, two eyes.
const BODY = 'M24 62C24 32 40 14 60 14s36 18 36 48v38c0 6-6 7-10 2l-6-7c-2-2.5-6-2.5-8 0l-6 7c-3 3.5-9 3.5-12 0l-6-7c-2-2.5-6-2.5-8 0l-6 7c-4 5-10 4-10-2Z';
export const mark = (size: number) => `<svg class="mark" width="${size}" height="${size}" viewBox="8 4 104 108" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${BODY}M46 44a8 10 0 1 0 0 20 8 10 0 1 0 0-20ZM74 44a8 10 0 1 0 0 20 8 10 0 1 0 0-20Z"/></svg>`;
// Asleep, eyes shut, a small z: the one mood it has on an empty page.
export const SLEEPY = `<svg class="ghost" width="120" height="120" viewBox="-4 -8 128 128" aria-hidden="true"><path d="${BODY}" fill="currentColor"/><g fill="none" stroke="var(--paper)" stroke-width="5.5" stroke-linecap="round"><path d="M38 55h16"/><path d="M66 55h16"/></g><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M100 14h9l-9 10h9" stroke-width="2.5"/><path d="M113 0h6l-6 7h6" stroke-width="2"/></g></svg>`;
const ARROW = (d: 'l' | 'r') => `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d === 'l' ? 'M13 8H3m4-4L3 8l4 4' : 'M3 8h10M9 4l4 4-4 4'}"/></svg>`;

export const FONTS = `
@font-face{font-family:"Geist";src:url("/fonts/geist-400.woff2") format("woff2");font-weight:400;font-display:swap}
@font-face{font-family:"Geist";src:url("/fonts/geist-500.woff2") format("woff2");font-weight:500 600;font-display:swap}
@font-face{font-family:"Geist Mono";src:url("/fonts/geist-mono-400.woff2") format("woff2");font-weight:400 500;font-display:swap}
@font-face{font-family:"Newsreader";src:url("/fonts/newsreader-400-italic.woff2") format("woff2");font-style:italic;font-weight:400 500;font-display:swap}
@font-face{font-family:"Newsreader Display";src:url("/fonts/newsreader-500.woff2") format("woff2");font-style:normal;font-weight:400 600;font-display:swap}`;

const CSS = `
:root{color-scheme:light dark;--paper:#fcfbf9;--raised:#f5f3ee;--ink:#16171b;--pill:#ecebe7;--pill-hover:#e3e2dd;--g-deep:#0c7a57;--mark:#ffe270;--mark-ink:#3d3000;--bad:#c8442f;
--ink2:color-mix(in srgb,var(--ink) 70%,transparent);--ink3:color-mix(in srgb,var(--ink) 46%,transparent);--line:color-mix(in srgb,var(--ink) 9%,transparent);--edge:color-mix(in srgb,var(--ink) 16%,transparent);
--sans:"Geist",system-ui,-apple-system,"Segoe UI",sans-serif;--mono:"Geist Mono",ui-monospace,"SF Mono",Consolas,monospace;--serif:"Newsreader","Iowan Old Style",Georgia,serif;--display:"Newsreader Display","Iowan Old Style",Georgia,serif;--garden:radial-gradient(ellipse 70% 90% at 82% 18%,#c8f169,#c8f16900),radial-gradient(ellipse 80% 80% at 12% 90%,#3ddba4,#3ddba400),linear-gradient(#0b3d2e,#0c7a57);--sh-3:0 0 0 1px rgba(28,24,18,.07),0 4px 10px rgba(28,24,18,.05),0 30px 70px -22px rgba(28,24,18,.34);
--ease:cubic-bezier(.2,.8,.2,1);--spring:cubic-bezier(.3,1.4,.5,1);--soft:cubic-bezier(.25,1.25,.45,1);--card:#fff;--sh-1:0 0 0 1px rgba(28,24,18,.06),0 1px 2px rgba(28,24,18,.05),0 6px 16px -10px rgba(28,24,18,.14);--sh-2:0 0 0 1px rgba(28,24,18,.06),0 2px 4px rgba(28,24,18,.04),0 18px 38px -16px rgba(28,24,18,.24);--gutter:clamp(16px,2.6vw,40px);--inset:clamp(8px,.9vw,14px);--r-room:clamp(22px,2.6vw,40px);--page:1480px}
@media(prefers-color-scheme:dark){:root{--card:#1b1c21;--sh-1:0 0 0 1px rgba(255,255,255,.06),0 8px 18px -10px rgba(0,0,0,.6);--sh-2:0 0 0 1px rgba(255,255,255,.07),0 20px 44px -16px rgba(0,0,0,.7);--paper:#131418;--raised:#191a1f;--ink:#f0efeb;--pill:#24252b;--pill-hover:#2d2e35;--g-deep:#57e2b0;--bad:#ff8a73}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--paper);color:var(--ink);font:400 16px/1.5 var(--sans);-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;overflow-x:hidden}
h1,h2,h3,p,ul,dl,dd,figure{margin:0;padding:0}ul{list-style:none}a{color:inherit;text-decoration:none}img,svg{display:block}
em,i{font-family:var(--serif);font-style:italic;letter-spacing:-.01em}::selection{background:var(--mark);color:var(--mark-ink)}
:focus-visible{outline:2px solid var(--g-deep);outline-offset:3px;border-radius:6px}
.skip{position:absolute;left:-999px;top:8px;z-index:30;background:var(--ink);color:var(--paper);padding:8px 14px;border-radius:999px;font-size:14px}.skip:focus{left:8px}
.label{font:400 11.5px/1 var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--ink3)}

.nav{position:fixed;z-index:30;top:0;left:0;right:0;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:calc(var(--inset) + 10px) calc(var(--inset) + 12px);pointer-events:none}.nav>*{pointer-events:auto}
.brand,.links{background:color-mix(in srgb,var(--paper) 80%,transparent);-webkit-backdrop-filter:blur(16px) saturate(1.4);backdrop-filter:blur(16px) saturate(1.4);box-shadow:0 0 0 1px var(--line)}
.brand{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 15px 0 11px;border-radius:999px;font:500 17px/1 var(--sans);letter-spacing:-.02em}.brand .mark{transition:transform .35s var(--spring);transform-origin:50% 90%}.brand:hover .mark{transform:rotate(-10deg)}
.links{position:absolute;left:50%;transform:translateX(-50%);display:flex;height:40px;padding:4px;border-radius:999px}
.links a{display:inline-flex;align-items:center;padding:0 14px;border-radius:999px;font:500 14px/1 var(--sans);letter-spacing:-.01em;color:var(--ink2);white-space:nowrap;transition:background-color .15s,color .15s}.links a:hover,.links a[aria-current]{background:var(--pill);color:var(--ink)}
.pill{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:40px;padding:0 17px;border:0;border-radius:999px;background:var(--pill);font:500 14.5px/1 var(--sans);letter-spacing:-.01em;color:var(--ink2);cursor:pointer;white-space:nowrap;transition:background-color .15s,color .15s,transform .15s var(--spring)}
.pill:hover{background:var(--pill-hover);color:var(--ink)}.pill:active{transform:scale(.96)}.pill.ink{background:var(--ink);color:var(--paper)}.pill.ink:hover{background:color-mix(in srgb,var(--ink) 84%,var(--paper));color:var(--paper)}
.pill.big{height:54px;padding:0 26px;font-size:16.5px}.pill.round{width:40px;padding:0}.pill.off{opacity:.35;pointer-events:none}.nav .pill.ink{box-shadow:0 0 0 1px color-mix(in srgb,var(--paper) 30%,transparent)}

main{max-width:var(--page);margin:0 auto;padding:clamp(104px,15vh,148px) clamp(16px,4.4vw,64px) 0}
.top h1{font:500 clamp(31px,4.7vw,62px)/1.03 var(--sans);letter-spacing:-.047em;text-wrap:balance;overflow-wrap:anywhere}.top h1 a,.top h1 span{color:var(--ink3)}.top h1 span{padding:0 .22em;font-weight:400}.top h1 a{transition:color .15s}.top h1 a:hover{color:var(--ink)}
.top .label{display:block;margin-bottom:18px}
.words{margin-top:16px;max-width:34em;font:italic 400 clamp(19px,1.9vw,24px)/1.32 var(--serif);letter-spacing:-.01em;color:var(--ink2);text-wrap:pretty;overflow-wrap:anywhere}
.plain{margin-top:14px;max-width:34em;font-size:clamp(16px,1.4vw,18px);line-height:1.45;color:var(--ink2);text-wrap:pretty}
.facts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:22px clamp(16px,2.4vw,32px);margin-top:clamp(30px,4vw,52px)}
.facts>div{border-top:1px solid var(--edge);padding-top:11px;min-width:0}.facts .label{display:block;margin-bottom:11px}.facts b{display:block;font:500 16px/1.3 var(--sans);letter-spacing:-.015em;overflow-wrap:anywhere}
.facts a{text-decoration:underline;text-decoration-color:var(--edge);text-underline-offset:3px}.facts a:hover{text-decoration-color:var(--ink)}.facts small{color:var(--ink3);font:inherit;font-weight:400}

.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(216px,1fr));gap:clamp(36px,4.4vw,60px) clamp(16px,2.6vw,38px);margin-top:clamp(52px,7vw,96px)}
.blk{min-width:0}.pic{display:block;position:relative;aspect-ratio:1;min-width:0}
.pic img{position:absolute;inset:0;margin:auto;max-width:100%;max-height:100%;width:auto;height:auto;box-shadow:0 0 0 1px var(--line)}.pic .text{position:absolute;inset:0}
.text{display:block;width:100%;height:100%;border:1px solid var(--edge);padding:16px;overflow:hidden;text-align:left;font-size:14px;line-height:1.45;color:var(--ink2)}.text .label{display:block;margin-bottom:10px}
.blk .pic img,.blk .text{transition:box-shadow .15s,border-color .15s}.blk .pic:hover img{box-shadow:0 0 0 1px var(--ink3)}.blk .pic:hover .text{border-color:var(--ink3)}
.cap{display:grid;gap:4px;padding-top:13px;text-align:center}.cap b{font:400 13px/1.35 var(--sans);color:var(--ink2);overflow-wrap:anywhere}.cap i{font-size:16.5px;line-height:1.3;overflow-wrap:anywhere}
.cap .said{font:400 12.5px/1.45 var(--sans);color:var(--ink2);overflow-wrap:anywhere}.cap small{font:400 10.5px/1.5 var(--mono);letter-spacing:.04em;text-transform:uppercase;color:var(--ink3)}.cap small a{text-decoration:underline;text-underline-offset:2px}.cap small a:hover{color:var(--ink)}

.who{display:flex;align-items:flex-start;gap:clamp(16px,2.4vw,30px)}.who .avatar{flex:none;width:clamp(72px,9vw,112px);height:auto;aspect-ratio:1;border-radius:50%;box-shadow:0 0 0 1px var(--line)}.who>div{min-width:0}
.from{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:14px;font:400 12.5px/1.4 var(--mono);letter-spacing:.02em;color:var(--ink2)}.from a{text-decoration:underline;text-decoration-color:var(--edge);text-underline-offset:3px}.from a:hover{text-decoration-color:var(--ink)}
.shelf{margin-top:clamp(30px,4vw,52px)}.shelf ul{display:flex;flex-wrap:wrap;gap:0 clamp(18px,2.6vw,36px);margin-top:14px;padding:0 clamp(8px,1vw,14px);border-bottom:1px solid var(--edge)}
.shelf li{display:grid;justify-items:center;align-content:start;gap:3px;width:118px;padding:6px 0 12px;text-align:center}.keepsake-art{color:var(--ink);margin-bottom:6px}.keepsake-art .mk{fill:var(--mark)}
.shelf b{font:500 13px/1.25 var(--sans);letter-spacing:-.01em}.shelf small{font:400 10.5px/1.4 var(--mono);letter-spacing:.03em;color:var(--ink3);overflow-wrap:anywhere}.shelf span{font:400 12px/1.3 var(--sans);color:var(--ink2);overflow-wrap:anywhere}
.tabs{display:flex;gap:4px;margin-top:clamp(36px,5vw,64px)}.tabs a{display:inline-flex;align-items:center;height:34px;padding:0 14px;border-radius:999px;font:500 14px/1 var(--sans);letter-spacing:-.01em;color:var(--ink2);transition:background-color .15s,color .15s}.tabs a:hover,.tabs a[aria-current]{background:var(--pill);color:var(--ink)}
.tabs+.chans,.tabs+.grid,.tabs+.none{margin-top:clamp(22px,3vw,36px)}
.chans{display:grid;grid-template-columns:repeat(auto-fill,minmax(236px,1fr));gap:34px 26px;align-items:start;margin-top:clamp(44px,6vw,80px)}
.cover-card{display:flex;flex-direction:column;padding:7px 7px 16px;border-radius:22px;background:var(--card);box-shadow:var(--sh-1);transition:transform .5s var(--soft),box-shadow .3s var(--ease)}.cover-card:hover{transform:translateY(-5px);box-shadow:var(--sh-2)}
.art{position:relative;display:block;aspect-ratio:4/3;border-radius:16px;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}
.art img,.prints img{position:absolute;left:50%;top:52%;width:50%;aspect-ratio:4/3;object-fit:cover;object-position:top;border-radius:6px;background:#fff;box-shadow:0 0 0 1px rgba(255,255,255,.28),0 18px 34px -12px rgba(0,0,0,.5);transform:translate(-50%,-50%) translate(var(--x,0),var(--y,0)) rotate(var(--r,0deg));transition:transform .6s var(--soft)}
.art .p0{z-index:3;--r:-2deg;--y:4%}.art.n1 .p0{width:60%}.art.n2 .p0{--x:-16%;--r:-5deg}.art.n2 .p1{z-index:2;--x:18%;--y:-4%;--r:6deg}.art.n3 .p1{z-index:2;--x:-38%;--r:-9deg}.art.n3 .p2{z-index:1;--x:38%;--y:-6%;--r:8deg}
.cover-card:hover .art.n3 .p1{--x:-46%;--r:-12deg}.cover-card:hover .art.n3 .p2{--x:46%;--r:11deg}.cover-card:hover .art .p0{--y:-2%}
.cover-card .body{display:grid;gap:3px;padding:14px 9px 0;min-width:0}.cover-card b{font:500 20px/1.15 var(--sans);letter-spacing:-.03em;overflow-wrap:anywhere}.cover-card .body span{font:400 11px/1.4 var(--mono);color:var(--ink3)}
.hero{position:relative;overflow:hidden;min-height:clamp(200px,24vw,300px);display:flex;align-items:flex-end;padding:clamp(20px,3vw,40px);border-radius:clamp(22px,2.4vw,32px);color:var(--on);box-shadow:var(--sh-2)}
.hero>div{position:relative;z-index:2;min-width:0}.hero h1{font:500 clamp(34px,5.2vw,72px)/1 var(--sans);letter-spacing:-.045em;text-wrap:balance;overflow-wrap:anywhere;color:var(--on)}
.hero .by{display:block;margin-bottom:12px;font:500 14px/1.2 var(--sans);color:var(--on)}.hero .by a{text-decoration:underline;text-underline-offset:3px}
.prints{position:absolute;right:4%;top:8%;bottom:-20%;width:min(46%,520px);z-index:1}.prints img{width:46%;left:auto;right:0;top:20%;transform:rotate(var(--r,0deg))}.prints .p0{--r:5deg;z-index:3}.prints .p1{right:30%;top:28%;--r:-6deg;z-index:2}.prints .p2{right:58%;top:36%;--r:3deg;z-index:1}
.pcover{height:clamp(110px,14vw,170px);border-radius:clamp(20px,2.2vw,30px);margin-bottom:calc(clamp(72px,9vw,112px) / -2);box-shadow:var(--sh-2)}.pcover+.who{padding-left:clamp(16px,2.4vw,30px)}.pcover+.who .avatar{box-shadow:0 0 0 6px var(--paper),0 14px 30px -10px rgba(0,0,0,.35)}.pcover+.who>div{padding-top:calc(clamp(72px,9vw,112px) / 2 + 8px)}
.none{margin-top:clamp(44px,6vw,80px);padding:clamp(40px,7vw,80px) 16px;border-radius:24px;background:var(--card);box-shadow:var(--sh-1);text-align:center;color:var(--ink2)}
.none .scene{display:grid;place-items:center;width:200px;height:124px;margin:0 auto 18px;border-radius:22px;background:radial-gradient(ellipse 50% 60% at 80% 10%,#c8f169,#c8f16900),radial-gradient(ellipse 60% 70% at 20% 30%,#3ddba4,#3ddba400),linear-gradient(#0c7a57,#0b3d2e);box-shadow:var(--sh-2)}.none .ghost{width:64px;height:64px;color:#fff;--paper:#0c7a57}
.older{display:flex;justify-content:center;margin-top:clamp(40px,5vw,64px)}

.bar{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:38px}.crumb{font:500 17px/1.25 var(--sans);letter-spacing:-.025em;min-width:0;overflow-wrap:anywhere}.crumb a,.crumb span{color:var(--ink3)}.crumb span{padding:0 .3em;font-weight:400}.crumb a:hover{color:var(--ink)}
.step{display:flex;align-items:center;gap:6px;flex:none}.step .label{margin-right:8px;white-space:nowrap}
.one{display:grid;grid-template-columns:minmax(0,1fr) clamp(300px,27vw,372px);margin-top:22px;border-top:1px solid var(--line)}
.show{display:grid;place-items:center;padding:clamp(22px,4vw,60px) clamp(0px,3vw,48px) clamp(22px,4vw,60px) 0;min-height:min(70vh,760px)}.show img{max-width:100%;max-height:min(76vh,900px);width:auto;height:auto;box-shadow:0 0 0 1px var(--line)}
.show .text{max-width:38em;height:auto;padding:clamp(20px,3vw,36px);font-size:clamp(17px,1.5vw,20px);line-height:1.5;color:var(--ink);white-space:pre-wrap;overflow-wrap:anywhere}
.side{border-left:1px solid var(--line);padding:26px 0 40px 26px;min-width:0}.side h1{font:500 19px/1.25 var(--sans);letter-spacing:-.02em;overflow-wrap:anywhere}
.side .why{margin-top:12px;font:italic 400 21px/1.34 var(--serif);letter-spacing:-.01em;text-wrap:pretty;overflow-wrap:anywhere}.side .body{margin-top:12px;font-size:14.5px;color:var(--ink2);white-space:pre-wrap;overflow-wrap:anywhere}
.rows{margin-top:22px;font-size:13.5px}.rows>div{display:flex;justify-content:space-between;gap:18px;padding:8px 0;border-bottom:1px solid var(--line)}.rows dt{color:var(--ink2);flex:none}.rows dd{text-align:right;min-width:0;overflow-wrap:anywhere}.rows a{text-decoration:underline;text-decoration-color:var(--edge);text-underline-offset:3px}.rows a:hover{text-decoration-color:var(--ink)}
.acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:22px}.acts form{display:contents}.acts form .pill{height:40px;padding:0 17px}.kept{margin-top:14px;font-size:13.5px;color:var(--ink2)}
.side h2{margin-top:32px;padding-bottom:9px;border-bottom:1px solid var(--edge);font:500 13.5px/1 var(--sans);display:flex;gap:8px;align-items:baseline}.side h2 small{font:400 11px/1 var(--mono);color:var(--ink3)}
.conn{display:grid;gap:6px;margin-top:10px}.conn a{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:11px 12px;border-radius:8px;background:var(--raised);font:500 14.5px/1.2 var(--sans);letter-spacing:-.015em;transition:background-color .15s}.conn a:hover{background:var(--pill)}
.conn small{font:400 12px/1.2 var(--sans);color:var(--ink3);flex:none}.quiet{margin-top:10px;font-size:13px;color:var(--ink3)}
.turn{display:grid;grid-template-columns:1fr 1fr;gap:clamp(8px,1.4vw,16px);margin-top:clamp(40px,6vw,80px)}
.turn a{display:flex;align-items:center;gap:16px;min-width:0;padding:clamp(12px,1.6vw,18px);border-radius:20px;background:var(--raised);transition:background-color .15s}.turn a:hover{background:var(--pill)}.turn a.next{flex-direction:row-reverse;text-align:right}
.turn .pic{width:clamp(52px,7vw,84px);flex:none}.turn .text{padding:6px;font-size:7px;line-height:1.3}.turn div:last-child{min-width:0}.turn .label{display:block;margin-bottom:8px}
.turn b{display:block;font:500 clamp(15px,1.4vw,18px)/1.2 var(--sans);letter-spacing:-.02em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

.lost{min-height:62vh;display:grid;place-items:center;text-align:center;padding:24px 0 0}.lost .ghost{margin:0 auto 24px;color:var(--ink)}
.lost h1{font:500 clamp(40px,7.4vw,104px)/.95 var(--sans);letter-spacing:-.06em;text-wrap:balance}.lost h1 em{font-style:normal;color:var(--ink2)}
.lost p{margin:clamp(18px,2.2vw,28px) auto 0;max-width:24em;font:500 clamp(17px,1.7vw,22px)/1.22 var(--sans);letter-spacing:-.025em;color:var(--ink3);text-wrap:balance}
.cta{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:30px}
.say{max-width:470px;margin-top:28px}.say p{margin:0 0 24px;color:var(--ink2);font-size:17px;line-height:1.5;text-wrap:pretty}.say p.bad{color:var(--ink)}.say p.bad:before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--bad);margin-right:9px;vertical-align:2px}
form{display:grid;gap:18px}label{display:grid;gap:7px;font-size:13.5px;color:var(--ink2)}input,select,textarea{font:400 16px/1.4 var(--sans);color:var(--ink);background:var(--paper);border:1px solid var(--edge);border-radius:10px;padding:11px 12px;width:100%}textarea{min-height:120px;resize:vertical}
input:focus,select:focus,textarea:focus{outline:2px solid var(--g-deep);outline-offset:1px}form .pill{justify-self:start;height:44px;padding:0 20px}

.foot{padding:clamp(90px,11vw,170px) var(--inset) var(--inset)}.foot-line{text-align:center;font:500 clamp(17px,1.5vw,20px)/1.2 var(--sans);letter-spacing:-.025em;margin:0 var(--gutter) 28px;text-wrap:balance}.foot-line span{color:var(--ink3)}
.foot-panel{position:relative;overflow:hidden;background:var(--pill);border-radius:var(--r-room);padding:clamp(22px,3vw,44px) clamp(22px,3vw,44px) 0;display:grid;grid-template-columns:1fr 2.2fr;column-gap:24px;row-gap:clamp(48px,6vw,88px)}
.foot-top{grid-column:1/-1;display:grid;grid-template-columns:subgrid;align-items:center}.foot-word{grid-column:2;grid-row:1;font:500 clamp(26px,2.6vw,36px)/1 var(--sans);letter-spacing:-.045em}
.foot-btns{grid-column:2;grid-row:1;justify-self:end;display:flex;gap:6px}.foot-btns .pill:not(.ink){background:var(--paper)}.foot-mark{width:max-content;transition:transform .35s var(--spring);transform-origin:50% 90%}.foot-mark:hover{transform:rotate(-10deg)}
.foot-cols{grid-column:2;display:grid;grid-template-columns:repeat(4,auto);justify-content:space-between;gap:28px 20px}.foot-cols a{display:block;width:max-content;max-width:100%;padding:4px 0;font:500 clamp(17px,1.6vw,22px)/1.25 var(--sans);letter-spacing:-.03em;color:var(--ink3);transition:color .15s,transform .25s var(--ease)}.foot-cols a:hover{color:var(--ink);transform:translateX(4px)}
.foot-legal{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px 18px;font:400 12px/1 var(--mono);color:var(--ink3)}
.foot-giant{grid-column:1/-1;margin:clamp(-30px,-2vw,-8px) 0 -.17em;font:500 clamp(110px,33.5vw,760px)/.74 var(--sans);letter-spacing:-.075em;text-align:center;color:color-mix(in srgb,var(--ink) 9%,transparent);white-space:nowrap;-webkit-user-select:none;user-select:none;pointer-events:none}

@media(max-width:900px){.one{grid-template-columns:1fr}.show{padding:22px 0;min-height:0}.side{border-left:0;border-top:1px solid var(--line);padding:22px 0 0}}
@media(max-width:880px){.links{position:static;transform:none;margin-left:auto}.links .more{display:none}}
@media(max-width:820px){.foot-panel{grid-template-columns:1fr}.foot-top{grid-template-columns:auto 1fr auto;gap:12px}.foot-word,.foot-btns,.foot-cols{grid-column:auto;grid-row:auto}.foot-cols{grid-template-columns:1fr 1fr;justify-content:start}.foot-btns .pill:not(.ink){display:none}}
@media(max-width:620px){.facts{grid-template-columns:1fr 1fr}.grid{grid-template-columns:1fr 1fr;gap:34px 14px}.cap i{font-size:15.5px}.chans{grid-template-columns:1fr;gap:22px}.prints{display:none}
.bar{flex-wrap:wrap}.step{margin-left:auto}.turn{grid-template-columns:1fr}}
/* Occasions: these are the pages people share, so they open on covers, set their big words in the upright serif, and mount every picture as a print. */
.hero{min-height:clamp(300px,34vw,440px);padding:clamp(24px,3.4vw,48px)}.hero::after{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(transparent 45%,rgba(6,8,10,.5));pointer-events:none}.hero>div{z-index:3}
.hero h1,.hero .by,.hero .by a{color:#fff}.hero h1{font:500 clamp(44px,6.4vw,96px)/.96 var(--display);letter-spacing:-.032em;text-shadow:0 2px 24px rgba(0,0,0,.2)}
.prints{top:6%;bottom:auto;height:76%}.prints img{width:48%;padding:7px;box-shadow:0 30px 60px -24px rgba(0,0,0,.6)}
.hero+.words{margin-top:26px}
.top h1{font-family:var(--display);letter-spacing:-.03em}.cover-card b{font:500 22px/1.12 var(--display);letter-spacing:-.02em}.cover-card:hover{transform:translateY(-5px) rotate(-.4deg)}
.grid .pic{aspect-ratio:4/3;padding:11px;border-radius:6px;background:var(--card);box-shadow:var(--sh-1);transition:box-shadow .3s var(--ease),transform .5s var(--soft)}.grid .pic img{position:static;max-width:100%;max-height:100%;margin:auto;border-radius:2px;box-shadow:0 0 0 1px var(--line)}.grid .pic{display:grid;place-items:center}.grid .pic .text{position:static;border:0;border-radius:4px;background:var(--raised)}
.blk .pic:hover{box-shadow:var(--sh-2);transform:translateY(-4px)}.blk .pic:hover img{box-shadow:0 0 0 1px var(--line)}.cap{text-align:left;padding-top:14px}
.stage{position:relative;isolation:isolate}.stage::before{content:"";position:absolute;inset:6% 4%;z-index:-1;background:radial-gradient(closest-side at 35% 45%,var(--ha,#3ddba4),transparent),radial-gradient(closest-side at 68% 60%,var(--hb,#c8f169),transparent);filter:blur(80px);opacity:.35}
.show img{padding:12px;border-radius:8px;background:var(--card);box-shadow:var(--sh-3)}.show .text{border:0;border-radius:22px;background:var(--card);box-shadow:var(--sh-3)}
.show .text.k-decision{background:var(--garden);color:#fff;font:500 clamp(30px,3.6vw,52px)/1.06 var(--display);letter-spacing:-.025em}.show .text.k-decision .label{color:#c8f169}
.side h1{font:500 30px/1.1 var(--display);letter-spacing:-.02em}
.pill.keep{background:var(--garden);color:#fff;box-shadow:0 12px 26px -12px rgba(12,122,87,.7),inset 0 1px 0 rgba(255,255,255,.3);font-weight:600}.pill.keep:hover{color:#fff;filter:brightness(1.06)}
.pf{position:relative;overflow:hidden;isolation:isolate;min-height:clamp(280px,30vw,380px);display:flex;align-items:flex-end;padding:clamp(24px,3.4vw,48px);border-radius:clamp(22px,2.4vw,32px);box-shadow:var(--sh-2);color:#fff}.pf::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(transparent 35%,rgba(6,8,10,.55))}
.pf .who{align-items:flex-end}.pf .avatar{box-shadow:0 0 0 5px rgba(255,255,255,.9),0 14px 30px -10px rgba(0,0,0,.4)!important;background:var(--paper);border-radius:50%}
.pf h1{font:500 clamp(44px,5.6vw,64px)/1 var(--display);letter-spacing:-.03em;color:#fff}.pf .handle{display:block;margin-bottom:10px;font:500 13px/1 var(--mono);color:#fff;opacity:.92}.pf .words{color:rgba(255,255,255,.94)}.pf .from,.pf .from a{color:rgba(255,255,255,.92)}
.pf .acts .pill{background:rgba(255,255,255,.88);color:#16171b}.pf .acts .pill.ink{background:#fff;color:#16171b}
.quietfacts{display:flex;flex-wrap:wrap;gap:6px 22px;margin-top:18px}.quietfacts>div{border:0;padding:0;display:flex;gap:8px;align-items:baseline}.quietfacts .label{margin:0}.quietfacts b{font:400 13px/1.3 var(--mono)}
.pf .prints{opacity:.95}
.none{background:none;box-shadow:none}.none .scene{display:none}.none p{font:500 clamp(24px,2.6vw,34px)/1.15 var(--display);letter-spacing:-.02em;color:var(--ink)}
.blanks{display:flex;justify-content:center;gap:16px;margin-bottom:26px;-webkit-mask-image:linear-gradient(90deg,#000 30%,transparent);mask-image:linear-gradient(90deg,#000 30%,transparent)}.blanks span{width:150px;aspect-ratio:4/3;border-radius:16px;box-shadow:var(--sh-2)}.blanks span:nth-child(2){opacity:.8;transform:translateY(10px)}.blanks span:nth-child(3){opacity:.5;transform:translateY(20px)}
@media(prefers-color-scheme:dark){.stage::before{opacity:.25}}
@media(max-width:620px){.hero{min-height:260px}.pf{min-height:300px}.pf .who{flex-direction:column;align-items:flex-start}}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
@media print{.nav,.foot-panel,.step,.turn{display:none}}
`;

export function page(s: Site, h: Head, inner: string): string {
  const abs = (p: string) => s.origin + p;
  const img = h.image ?? (s.card ? { src: '/og.png', w: 1200, h: 630, alt: 'Ghast. Keep the work. Remember why.' } : undefined);
  const title = cut(h.title, 110), desc = cut(h.desc, 200);
  const there = (p: string) => s.home + p;
  const cols = [
    `<ul><li><a href="/">Explore</a></li>${h.feed ? `<li><a href="${h.feed.base}.xml">RSS</a></li><li><a href="${h.feed.base}.json">JSON feed</a></li>` : ''}${h.foot ?? ''}</ul>`,
    ...(s.home ? [
      `<ul><li><a href="${there('/download/')}">Mac</a></li><li><a href="${there('/download/')}">Windows</a></li><li><a href="${there('/download/')}">Linux</a></li></ul>`,
      `<ul><li><a href="${there('/')}">About Ghast</a></li><li><a href="${there('/manifesto/')}">Manifesto</a></li><li><a href="${there('/changelog/')}">Changelog</a></li></ul>`,
      `<ul><li><a href="${there('/privacy/')}">Privacy</a></li><li><a href="${there('/terms/')}">Terms</a></li></ul>`,
    ] : []),
  ];
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${h.noindex || !h.path ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(abs(h.path))}">`}
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#fcfbf9" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#131418" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="${h.type ?? 'website'}">
<meta property="og:site_name" content="Ghast">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
${h.path ? `<meta property="og:url" content="${esc(abs(h.path))}">\n` : ''}${img ? `<meta property="og:image" content="${esc(abs(img.src))}">
${img.w && img.h ? `<meta property="og:image:width" content="${img.w}">\n<meta property="og:image:height" content="${img.h}">\n` : ''}<meta property="og:image:alt" content="${esc(cut(img.alt, 200))}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${esc(abs(img.src))}">
<meta name="twitter:image:alt" content="${esc(cut(img.alt, 200))}">` : '<meta name="twitter:card" content="summary">'}
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
${h.feed ? `<link rel="alternate" type="application/rss+xml" title="${esc(h.feed.title)}" href="${esc(abs(h.feed.base))}.xml">
<link rel="alternate" type="application/feed+json" title="${esc(h.feed.title)}" href="${esc(abs(h.feed.base))}.json">\n` : ''}${s.icon ? '<link rel="icon" href="/favicon.svg" type="image/svg+xml">\n' : ''}<style>${s.fonts ? FONTS : ''}${CSS}${h.css ?? ''}</style>
</head>
<body>
<a class="skip" href="#main">Skip to the page</a>
<header class="nav">
  <a class="brand" href="${s.home ? there('/') : '/'}" aria-label="Ghast, home">${mark(22)}<span>Ghast</span></a>
  <nav class="links" aria-label="Site">
    <a href="/"${h.here === 'explore' ? ' aria-current="page"' : ''}>Explore</a>${s.home ? `
    <a class="more" href="${there('/')}">About</a>
    <a class="more" href="${there('/manifesto/')}">Manifesto</a>
    <a class="more" href="${there('/changelog/')}">Changelog</a>` : ''}
  </nav>
  ${s.app ? `<a class="pill ink" href="/app/${h.open ? `#${esc(h.open)}` : ''}">Open in Ghast</a>` : s.home ? `<a class="pill ink" href="${there('/download/')}">Download</a>` : '<span></span>'}
</header>
<main id="main">
${inner}
</main>
<footer class="foot">
  <p class="foot-line">Kept with Ghast. <span>Words in italics are the designer’s own.</span></p>
  <div class="foot-panel">
    <div class="foot-top">
      <a class="foot-mark" href="${s.home ? there('/') : '/'}" aria-label="Ghast, home">${mark(30)}</a>
      <span class="foot-word">Ghast</span>
      ${s.home ? `<span class="foot-btns"><a class="pill ink" href="${there('/download/')}">Download</a></span>` : ''}
    </div>
    <div class="foot-cols">
      ${cols.join('\n      ')}
    </div>
    <p class="foot-legal"><span>&copy; Ghast ${new Date().getUTCFullYear()}</span><span>A designer’s process, kept.</span></p>
    <div class="foot-giant" aria-hidden="true">Ghast</div>
  </div>
</footer>
</body>
</html>`;
}

/** A block's picture, or for a block of words, the words on a ruled square. Captures keep square corners. */
export const thumb = (b: Pick<PublicBlock, 'file' | 'title' | 'kind' | 'body' | 'link' | 'w' | 'h'>, lazy = true, most = 400) => b.file
  ? `<img src="/files/${esc(b.file)}" alt="${esc(b.title)}"${b.w && b.h ? ` width="${b.w}" height="${b.h}"` : ''}${lazy ? ' loading="lazy" decoding="async"' : ''}>`
  : `<span class="text"><span class="label">${esc(b.kind)}</span>${esc((b.body || b.link || b.title).slice(0, most))}</span>`;
const host = (link: string) => link.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
const outside = (link: string) => /^https?:\/\//i.test(link);

/**
 * A room's cover, as the app draws it (src/core/cover.ts): a mesh in the theme its address falls to, so the same room
 * has the same colours in the app's People and here. `words` is where words start on it, as a fraction of its height.
 */
export const coverFor = (r: { handle: string; slug: string }, words = 1) => coverOf({ seed: `${r.handle}/${r.slug}`, words });
export const coverAttr = (c: ReturnType<typeof coverOf>) => `style="${esc(`background:${c.css};--on:${c.ink}`)}"`;
export const prints = (files: string[]) => files.slice(0, 3).map((f, i) => `<img class="p${i}" src="/files/${esc(f)}" alt="" loading="lazy" decoding="async">`).join('');
const chan = (r: PublicRoom, withOwner: boolean) => `<a class="cover-card" href="${roomPath(r)}"><span class="art n${Math.min(3, r.covers.length)}" ${coverAttr(coverFor(r))} aria-hidden="true">${prints(r.covers)}</span><span class="body"><b>${esc(r.title)}</b><span>${withOwner ? `${esc(r.name)} · ` : ''}${count(r.count, 'block')}</span></span></a>`;
export const empty = (text: string) => `<div class="none"><span class="blanks" aria-hidden="true">${['dusk', 'tide', 'citrus'].map(t => `<span style="background:${esc(coverOf({ seed: t, theme: t }).css)}"></span>`).join('')}</span><p>${text}</p></div>`;
// Lists come a page at a time; the link carries the marker for the next one.
const older = (next?: string) => next ? `<p class="older"><a class="pill" href="?cursor=${esc(enc(next))}">Older rooms</a></p>` : '';

export function explorePage(s: Site, rooms: PublicRoom[], next?: string, paged = false): string {
  return page(s, { title: 'Explore · Ghast', desc: 'Rooms designers have made public with Ghast: the work they kept, and why, in their own words.', path: '/', here: 'explore', noindex: paged, image: rooms[0]?.covers[0] ? { src: `/files/${rooms[0].covers[0]}`, alt: `${rooms[0].title}, a room by ${rooms[0].name}` } : undefined },
    `<div class="top"><span class="label">Public rooms</span><h1>Explore</h1><p class="plain">Rooms people have chosen to make public. Everything else they keep stays on their own computer.</p></div>
${rooms.length ? `<div class="chans">${rooms.map(r => chan(r, true)).join('\n')}</div>${older(next)}` : empty('No public rooms yet.')}`);
}

const month = (iso: string) => { const d = new Date(iso); return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en', { month: 'short', year: 'numeric', timeZone: 'UTC' }); };
/**
 * Someone's page: their ghost, their name and handle, a line in their own words, where they are from, and the plain
 * facts. Those are their archive's if they chose to show them, and otherwise only what the public rooms themselves
 * show. No count of followers is on it. Keepsakes are there only if their owner put them there.
 */
export function profilePage(s: Site, p: Profile, paged = false, kept?: KeptBlock[]): string {
  const path = `/${enc(p.handle)}`, cover = p.rooms.find(r => r.covers.length), f = p.facts;
  const fact = (k: string, v: string) => `<div><span class="label">${k}</span><b>${v}</b></div>`;
  // The archive's facts only if its owner chose to show them, and then as one quiet line. Otherwise the page keeps no score: its rooms say what there is.
  const facts = f ? [fact('Blocks kept', f.kept.toLocaleString('en')), fact('Whys written', f.whys.toLocaleString('en')), fact('Rooms open', f.rooms.toLocaleString('en')), fact('Since', esc(month(f.since) || month(p.joined)))] : [];
  const from = [p.place ? `<span>${esc(p.place)}</span>` : '', outside(p.link) ? `<a href="${esc(p.link)}" rel="nofollow noopener me">${esc(cut(host(p.link), 40))}</a>` : ''].filter(Boolean).join('');
  const shelf = p.keepsakes?.length ? `<section class="shelf" aria-label="Keepsakes"><span class="label">Keepsakes</span><ul>${p.keepsakes.map(k => {
    const what = KEEPSAKES[k.kind as KeepsakeKind];
    return what ? `<li>${keepsakeSVG(k.kind as KeepsakeKind)}<b>${esc(what.name)}</b>${k.title ? `<span>${esc(cut(k.title, 60))}</span>` : ''}<small>${esc(day(k.at))}</small></li>` : '';
  }).join('')}</ul></section>` : '';
  const blocks = (kept ?? []).map(b => {
    const to = blockPath({ handle: p.handle, slug: b.slug }, b.id);
    return `<figure class="blk"><a class="pic" href="${to}"${b.file ? '' : ` aria-label="${esc(b.title)}"`}>${thumb(b)}</a><figcaption class="cap"><b><a href="${to}">${esc(b.title)}</a></b><small>${b.via ? `from <a href="${blockPath(b.via, b.via.id)}">@${esc(b.via.handle)}</a> · ` : ''}in ${esc(cut(b.room, 40))}</small></figcaption></figure>`;
  }).join('\n');
  const tabs = `<nav class="tabs" aria-label="${esc(p.name)}"><a href="${path}"${kept ? '' : ' aria-current="page"'}>Rooms</a><a href="${path}?show=kept"${kept ? ' aria-current="page"' : ''} rel="nofollow">Kept</a></nav>`;
  return page(s, { title: `${p.name} (@${p.handle}) · Ghast`, desc: p.bio || `${count(p.roomCount, 'public room')} kept by ${p.name} with Ghast.`, path, type: 'profile', noindex: paged || !!kept, feed: { base: `${path}/feed`, title: `${p.name} on Ghast` },
    image: cover ? { src: `/files/${cover.covers[0]}`, alt: `${cover.title}, a room by ${p.name}` } : undefined, open: `person/${p.handle}`, ...(p.work?.length ? { css: WORK_CSS } : {}) },
    `<div class="top"><header class="pf" ${coverAttr(coverOf({ seed: `@${p.handle}`, words: .5 }))}>${cover ? `<span class="prints" aria-hidden="true">${prints(cover.covers)}</span>` : ''}<div class="who">${avatarSVG(p.handle, f ? f.kept : p.open.blocks, 112)}<div><span class="handle">@${esc(p.handle)}</span><h1>${esc(p.name)}</h1>${p.bio ? `<p class="words">${esc(p.bio)}</p>` : ''}${from ? `<p class="from">${from}</p>` : ''}${followForm(s, p, kept ? `${path}?show=kept` : path)}</div></div></header>
${facts.length ? `<div class="facts quietfacts">${facts.join('')}</div>` : ''}${shelf}</div>
${kept ? '' : workSection(p.handle, p.work ?? [])}
${tabs}
${kept ? (kept.length ? `<div class="grid">${blocks}</div>` : empty('Nothing kept from anyone else is public here.')) : p.rooms.length ? `<div class="chans">${p.rooms.map(r => chan(r, false)).join('\n')}</div>${older(p.next)}` : empty('No public rooms yet.')}`);
}

/** Follow, for someone signed in on the web who is looking at somebody else. One plain form: the page stays without scripts. */
const followForm = (s: Site, p: Profile, back: string) => !s.me || s.me.handle === p.handle ? '' : `<div class="acts"><form method="post" action="/web/follow"><input type="hidden" name="csrf" value="${esc(s.me.csrf)}"><input type="hidden" name="handle" value="${esc(p.handle)}"><input type="hidden" name="on" value="${p.followed ? '0' : '1'}"><input type="hidden" name="back" value="${esc(back)}"><button class="pill${p.followed ? '' : ' ink'}">${p.followed ? 'Following' : 'Follow'}</button></form></div>`;

/** The light behind a block on its own page: the two most vivid colours of its room's cover. */
const haloAttr = (r: { handle: string; slug: string }) => { const c = coverFor(r); return `style="${esc(`--ha:${c.glow};--hb:${c.blobs[2]?.c ?? c.glow}`)}"`; };

/** A room's cover across the top of its page, its name set large on it and its latest pictures laid to one side. */
export const hero = (r: { handle: string; slug: string }, words: string, files: string[]) => `<header class="hero" ${coverAttr(coverFor(r, .4))}>${files.length ? `<span class="prints" aria-hidden="true">${prints(files)}</span>` : ''}<div>${words}</div></header>`;

export function roomPage(s: Site, r: PublicRoom): string {
  const path = roomPath(r), list = r.blocks ?? [], cover = list.find(b => b.file);
  const blocks = list.map(b => {
    const to = blockPath(r, b.id), why = b.why.trim();
    const small = [esc(day(b.madeAt)), b.via ? `via <a href="${blockPath(b.via, b.via.id)}">@${esc(b.via.handle)}</a>` : '', b.connections ? `connected ${b.connections}×` : ''].filter(Boolean).join(' · ');
    return `<figure class="blk" id="${esc(b.id)}"><a class="pic" href="${to}"${b.file ? '' : ` aria-label="${esc(b.title)}"`}>${thumb(b)}</a><figcaption class="cap"><b><a href="${to}">${esc(b.title)}</a></b>${why ? `<i>${esc(why)}</i>` : ''}${small ? `<small>${small}</small>` : ''}</figcaption></figure>`;
  }).join('\n');
  return page(s, { title: `${r.title} · ${r.name} · Ghast`, desc: r.note || `${count(r.count, 'block')} kept by ${r.name}, with the reasons in their own words.`, path, feed: { base: `${path}/feed`, title: `${r.title} · ${r.name}` },
    image: cover ? { src: `/files/${cover.file}`, w: cover.w, h: cover.h, alt: cover.title || r.title } : undefined,
    foot: `<li><a href="/report${path}" rel="nofollow">Report this room</a></li>`, open: `room/${r.handle}/${r.slug}` },
    `<div class="top">${hero(r, `<span class="by"><a href="/${enc(r.handle)}">${esc(r.name)}</a> · room</span><h1>${esc(r.title)}</h1>`, list.filter(b => b.file).map(b => b.file))}${r.note ? `<p class="words">${esc(r.note)}</p>` : ''}
<div class="facts"><div><span class="label">By</span><b><a href="/${enc(r.handle)}">${esc(r.name)}</a> <small>@${esc(r.handle)}</small></b></div><div><span class="label">Blocks</span><b>${r.count}</b></div><div><span class="label">Updated</span><b>${esc(day(r.updatedAt))}</b></div><div><span class="label">Follow</span><b><a href="${path}/feed.xml">RSS</a> <small>or</small> <a href="${path}/feed.json">JSON</a></b></div></div></div>
${list.length ? `<div class="grid">${blocks}</div>` : empty('Nothing in this room yet.')}`);
}

/**
 * A room or project shared by a link: the same blocks, read-only, at an address nobody could guess. It is in no list
 * and no feed, tells search engines to stay away, and links to nothing that would give the address to another site.
 */
export function linkPage(s: Site, r: PublicRoom, token: string): string {
  const list = r.blocks ?? [];
  const blocks = list.map(b => {
    const why = b.why.trim(), text = (b.body || '').trim();
    const small = [esc(day(b.madeAt)), esc(b.project), outside(b.link) ? `<a href="${esc(b.link)}" rel="nofollow noopener noreferrer">${esc(cut(host(b.link), 34))}</a>` : ''].filter(Boolean).join(' · ');
    return `<figure class="blk" id="${esc(b.id)}">${b.file ? `<a class="pic" href="/files/${esc(b.file)}">${thumb(b)}</a>` : `<span class="pic">${thumb(b)}</span>`}<figcaption class="cap"><b>${esc(b.title)}</b>${why ? `<i>${esc(why)}</i>` : ''}${b.file && text ? `<span class="said">${esc(cut(text, 400))}</span>` : ''}${small ? `<small>${small}</small>` : ''}</figcaption></figure>`;
  }).join('\n');
  return page(s, { title: `${r.title} · ${r.name} · Ghast`, desc: `Shared with you by ${r.name}.`, noindex: true,
    foot: `<li><a href="/report/s/${esc(enc(token))}" rel="nofollow">Report this page</a></li>` },
    `<div class="top">${hero(r, `<span class="by">${esc(r.name)} · shared by link, not public</span><h1>${esc(r.title)}</h1>`, list.filter(b => b.file).map(b => b.file))}${r.note ? `<p class="words">${esc(r.note)}</p>` : ''}
<div class="facts"><div><span class="label">By</span><b>${esc(r.name)} <small>@${esc(r.handle)}</small></b></div><div><span class="label">Blocks</span><b>${r.count}</b></div><div><span class="label">Updated</span><b>${esc(day(r.updatedAt))}</b></div><div><span class="label">Who can see this</span><b>Anyone with the link</b></div></div></div>
${list.length ? `<div class="grid">${blocks}</div>` : empty(r.what === 'project' ? 'Nothing in this project yet.' : 'Nothing in this room yet.')}`);
}

/** One block on its own page: the thing large, its facts and the owner's why beside it, and the way on through the room. */
export function blockPage(s: Site, v: BlockView, kept = false): string {
  const { room: r, block: b } = v, path = blockPath(r, b.id), why = b.why.trim(), text = (b.body || '').trim();
  const row = (k: string, val: string) => val ? `<div><dt>${k}</dt><dd>${val}</dd></div>` : '';
  const step = (n: BlockView['prev'], d: 'l' | 'r') => n ? `<a class="pill round" href="${blockPath(r, n.id)}" rel="${d === 'l' ? 'prev' : 'next'}" aria-label="${d === 'l' ? 'Previous' : 'Next'}: ${esc(n.title)}">${ARROW(d)}</a>` : `<span class="pill round off">${ARROW(d)}</span>`;
  // Keep, for someone signed in on the web: a copy in their own archive, marked with where it came from. Not offered on one's own block.
  const keep = s.me && s.me.handle !== r.handle ? `<form method="post" action="/web/keep"><input type="hidden" name="csrf" value="${esc(s.me.csrf)}"><input type="hidden" name="handle" value="${esc(r.handle)}"><input type="hidden" name="slug" value="${esc(r.slug)}"><input type="hidden" name="block" value="${esc(b.id)}"><input type="hidden" name="back" value="${esc(path)}"><button class="pill keep">Keep</button></form>` : '';
  const turn = (n: BlockView['prev'], d: 'l' | 'r') => n ? `<a class="${d === 'l' ? 'prev' : 'next'}" href="${blockPath(r, n.id)}"><div class="pic">${thumb({ ...n, link: '' }, true, 60)}</div><div><span class="label">${d === 'l' ? 'Previous' : 'Next'}</span><b>${esc(n.title || 'Untitled')}</b></div></a>` : '<span></span>';
  return page(s, { title: `${b.title || 'A block'} · ${r.title} · ${r.name}`, desc: why || cut(text, 200) || `A block in ${r.title}, a room kept by ${r.name} with Ghast.`, path, type: 'article',
    image: b.file ? { src: `/files/${b.file}`, w: b.w, h: b.h, alt: b.title || r.title } : undefined,
    foot: `<li><a href="/report${roomPath(r)}" rel="nofollow">Report this room</a></li>`, open: `room/${r.handle}/${r.slug}` },
    `<div class="bar"><p class="crumb"><a href="/${enc(r.handle)}">${esc(r.name)}</a><span>/</span><a href="${roomPath(r)}#${esc(enc(b.id))}">${esc(r.title)}</a></p>
<div class="step"><span class="label">${v.index} of ${v.total}</span>${step(v.prev, 'l')}${step(v.next, 'r')}</div></div>
<article class="one"><div class="show stage" ${haloAttr(r)}>${b.file ? `<a href="/files/${esc(b.file)}">${thumb(b, false)}</a>` : `<div class="text k-${esc(b.kind)}"><span class="label">${esc(b.kind)}</span>${esc(text || b.link || b.title)}</div>`}</div>
<div class="side"><h1>${esc(b.title || 'Untitled')}</h1>${why ? `<p class="why">${esc(why)}</p>` : ''}${b.file && text ? `<p class="body">${esc(cut(text, 1200))}</p>` : ''}
<dl class="rows">${row('Added', esc(day(b.madeAt)))}${row('Kind', esc(b.kind.charAt(0).toUpperCase() + b.kind.slice(1)))}${row('Project', esc(b.project))}${row('Kept by', `<a href="/${enc(r.handle)}">${esc(r.name)}</a>`)}${b.via ? row('First kept by', `<a href="${blockPath(b.via, b.via.id)}">@${esc(b.via.handle)}</a>`) : ''}${outside(b.link) ? row('Source', `<a href="${esc(b.link)}" rel="nofollow noopener">${esc(cut(host(b.link), 34))}</a>`) : ''}</dl>
${outside(b.link) || b.file || keep ? `<div class="acts">${keep}${outside(b.link) ? `<a class="pill" href="${esc(b.link)}" rel="nofollow noopener">Open the real thing</a>` : ''}${b.file ? `<a class="pill" href="/files/${esc(b.file)}">Full size</a>` : ''}</div>` : ''}${kept && s.me ? '<p class="kept" role="status">Kept in your Inbox. It is in Ghast wherever you are signed in.</p>' : ''}
<h2>Connections <small>${v.rooms.length + 1}</small></h2>
<div class="conn"><a href="${roomPath(r)}"><span>${esc(r.title)}</span><small>${esc(r.name)}</small></a>${v.rooms.map(c => `<a href="${blockPath(c, c.id)}"><span>${esc(c.title)}</span><small>${esc(c.name)}</small></a>`).join('')}</div>
${v.rooms.length ? '' : '<p class="quiet">Nobody else has connected this to a room of their own yet.</p>'}</div></article>
<nav class="turn" aria-label="More in this room">${turn(v.prev, 'l')}${turn(v.next, 'r')}</nav>`);
}

const lost = (s: Site, title: string, head: string, text: string) => page(s, { title: `${title} · Ghast`, desc: text, noindex: true },
  `<section class="lost"><div>${SLEEPY}<h1>${head}</h1><p>${esc(text)}</p><div class="cta"><a class="pill ink big" href="/">Explore public rooms</a>${s.home ? `<a class="pill big" href="${s.home}/">About Ghast</a>` : ''}</div></div></section>`);
/** 404: nothing was ever here, as far as anyone may know. */
export const notFoundPage = (s: Site) => lost(s, 'Nothing here', 'Nothing kept here. <em>Yet.</em>', 'There is no public room at this address. It may be private, or it may never have existed.');
/** 410: something was public here and no longer is. It doesn't say whether its owner or Ghast took it down. */
export const gonePage = (s: Site) => lost(s, 'No longer public', 'This was public. <em>It isn’t now.</em>', 'What was at this address has been made private or removed, and it is not coming back here.');

const narrow = (s: Site, title: string, crumb: string, inner: string) => page(s, { title: `${title} · Ghast`, desc: title, noindex: true }, `<div class="top"><h1>${crumb}</h1></div><div class="say">${inner}</div>`);
/** A page that only says something: an address confirmed, a link expired, a report received. */
export const messagePage = (s: Site, title: string, text: string) => narrow(s, title, esc(title), `<p>${esc(text)}</p>`);

/** Where the link in a password email lands. The token rides in a hidden field; the page is never cached. */
export const resetPage = (s: Site, token: string, error = '') => narrow(s, 'New password', 'New password',
  `${error ? `<p class="bad">${esc(error)}</p>` : '<p>Choose a new password. Every device signed in to your account will be signed out.</p>'}
<form method="post" action="/reset"><input type="hidden" name="token" value="${esc(token)}">
<label>New password<input type="password" name="password" minlength="8" maxlength="200" autocomplete="new-password" required autofocus></label>
<button class="pill ink">Change password</button></form>`);

const REASON: Record<string, string> = { spam: 'Spam or advertising', harassment: 'Harassment or hate', copyright: 'Someone else’s work, used without permission', sexual: 'Sexual content', violence: 'Violence or threats', illegal: 'Something illegal', other: 'Something else' };
export const reportPage = (s: Site, r: PublicRoom, reasons: readonly string[], error = '', at = roomPath(r)) => narrow(s, `Report ${r.title}`, `<a href="${esc(at)}">${esc(r.title)}</a><span>/</span>Report`,
  `${error ? `<p class="bad">${esc(error)}</p>` : `<p>Tell us what is wrong with this room by @${esc(r.handle)}. Reports go to the people who run this service, not to the room’s owner, who isn’t told who sent it.</p>`}
<form method="post" action="/report${esc(at)}">
<label>What is wrong<select name="reason" required><option value="">Choose one</option>${reasons.map(k => `<option value="${esc(k)}">${esc(REASON[k] ?? k)}</option>`).join('')}</select></label>
<label>Anything that helps us find it (optional)<textarea name="details" maxlength="2000"></textarea></label>
<button class="pill ink">Send report</button></form>`);
