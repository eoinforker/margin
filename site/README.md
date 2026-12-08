# The Ghast website

Static HTML and CSS with one dependency-free script. No framework, no CDN,
no trackers. The look follows [the brand](../ghast/docs/BRAND.md).

```
src/layout.html     the shell every page shares: head, floating nav, footer
src/pages/*.html    one file per page: a few "key: value" lines, ---, the body
src/sprite.svg      the drawn "captures" used in the live scenes (symbols)
src/og.html         the Open Graph picture, as a page
build.mjs           puts the pages into the layout and writes public/
public/             what is deployed. assets/ (site.css, site.js), fonts/ and
                    shots/ live here; the .html files are written by build.mjs
```

Pages: home, `/download/`, `/manifesto/`, `/changelog/`, `/privacy/`,
`/terms/` and `404.html`. Privacy and terms are plain-language **drafts**,
marked as such on the page, with the gaps a lawyer must fill highlighted.

## How it is put together

The page is a house. Most of it is ink on paper; a few sections are *rooms*
(`.room.night`, `.room.green`, `.room.yellow`), one flat colour wall to wall.
A room redefines the same tokens (`--paper`, `--ink`, ...) so everything in it
follows. Two supporting colours, ember `#ff6a3d` and sky `#b9d4ff`, appear
only inside the drawn captures in `sprite.svg`, never in the interface.

The home page shows the product working rather than describing it:

- **Hero.** The ghost looks over the top of the app; its eyes follow the
  pointer and glance the way the page scrolls. Poke it. The things floating
  in the night can be picked up and moved.
- **Capturing** (`[data-steps]`). The words scroll, the stage stays, and the
  step nearest the middle of the window sets `data-step` on the stage.
- **The toy.** Type a why and it becomes a block. Nothing is sent.
- **Themes** (`[data-map]`). Groups can be dragged (or moved with arrow
  keys); the script redraws the threads between them.
- **Rooms** (`[data-scrub="pin"]`). A pinned scene; scrolling sets `--p`
  from 0 to 1 and the blocks' transforms are computed from it in CSS.
- **Sharing** (`[data-pub]`). One switch; on, the room has a page.

Everything reads without the script (scenes rest in their end state), and
with `prefers-reduced-motion` nothing animates, pins or drifts.

## What the words may claim

Ghast is to become a product you can reach and share from anywhere, with the
desktop app as the place you capture. That is not built yet, so the site
says: yours, private by default, shared only when you choose, exportable. It
does not lead with "stays on your computer" or "no account", and it does not
claim sync or a web app. Where storage must be described as it is today, it
is small print: captures are kept on your computer; a room you make public
lives at a web address.

## Change something

    node build.mjs                                # after editing src/
    cd public && python3 -m http.server 8765      # look at it

The built pages are committed, so `public/` can be deployed as it is.
In a page: `{{ghost:mood:size}}` and `{{mark:size}}` draw the ghost inline
(the same path as `ghast/src/renderer/ghost.tsx`; every eye is drawn in all
its states and the mood class picks one). `{{art:name}}` is one of the drawn
captures, `{{blk:name|Title|why}}` a whole block, `{{sprite}}` the symbols
they refer to (put it once on a page that uses them). `{{version}}` is read
from `ghast/package.json`; `{{repo}}` and `{{service}}` (where public rooms
live, for the footer's Explore link; `SERVICE_URL` overrides it) are set at
the top of `build.mjs`.

Screenshots in `public/shots/` are WebP copies of `ghast/docs/*.png`. When
the app's look changes, re-export them (any tool; they were made with Pillow
at quality 88) and keep the names. `public/og.png` is a 1200 x 630 screenshot
of `src/og.html` served from `public/`.

## Deploy to Cloudflare

It is a folder of static files. With Workers static assets:

    cd site
    SITE_URL=https://your.domain node build.mjs   # canonical + absolute og:image
    npx wrangler deploy                           # reads wrangler.jsonc

`wrangler.jsonc` serves `public/`, answers unknown addresses with
`404.html`, and has no Worker script. `public/_headers` sets caching and a
content security policy. On Cloudflare Pages instead: build command
`node build.mjs`, output directory `public`, root directory `site`.

Set `SITE_URL` before the real deploy: without it the Open Graph picture's
address is relative (`/og.png`), which most link previews will not follow.

## Downloads

The download page links to this repository's GitHub releases. Its script
asks the GitHub API for the recent releases, takes the newest one that carries Ghast files, and points each button at the
matching file, by the names electron-builder gives them
(`Ghast-<version>-mac-arm64.dmg`, `-mac-x64.dmg`, `-win-x64.exe`,
`-linux-x86_64.AppImage`, `-linux-amd64.deb`). Until a published release
carries those files, every button opens the releases page and the page says
that nothing has been released yet (drafts and pre-releases do not count). If the artifact names change,
change the `data-asset` patterns in `src/pages/download.html`.
