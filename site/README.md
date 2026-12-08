# The Ghast website

Static HTML and CSS with one dependency-free script. No framework, no CDN,
no trackers. The look follows [the brand](../ghast/docs/BRAND.md).

```
src/layout.html     the shell every page shares: head, floating nav, footer
src/pages/*.html    one file per page: a few "key: value" lines, ---, the body
src/og.html         the Open Graph picture, as a page
build.mjs           puts the pages into the layout and writes public/
scripts/            retakes the stills and the film from the app (see below)
public/             what is deployed. assets/ (site.css, site.js), fonts/,
                    shots/ and film/ live here; the .html files are written
                    by build.mjs
```

Pages: home, `/download/`, `/manifesto/`, `/changelog/`, `/privacy/`,
`/terms/` and `404.html`. Privacy and terms are plain-language **drafts**,
marked as such on the page, with the gaps a lawyer must fill highlighted.

## How it is put together

Ink on paper. A few sections are *rooms* (`.room.night`): the night the
ghost lives in, wall to wall. There is one green and it is small: the dot
beside a label, the island's label, the ring the keyboard leaves. The
highlighter is for "yours to write" and the one turning word in the
headline. Nothing is filled with either. No dot grids, no gradients, no
shadows. Primary buttons are ink (paper, in the night).

Every picture of the app is the app. Nothing on the home page is drawn to
look like it:

- **Hero.** The ghost looks over the top of a film; its eyes follow the
  pointer and glance the way the page scrolls. Poke it. The things floating
  in the night (real blocks, the real island) can be picked up and moved.
- **The film** (`[data-film]`). One capture, start to finish, recorded from
  the app: fourteen seconds, no sound, a day and a night version. Without the
  script it is a still with the browser's controls. With it, it plays while
  it is on screen and has a Pause button. With `prefers-reduced-motion` it
  waits to be asked.
- **Capturing.** Three stills from that same capture.
- **The toy.** Type a why and it becomes a block. Nothing is sent.
- **A project.** The app's views behind the app's own pills, the themes map
  among them.
- **Rooms, agents.** A room and the library; Tell's page for agents.
- **Sharing** (`[data-pub]`). One switch between a public room as the
  service serves it and what the same address says when the room is private.

Everything reads without the script, and with `prefers-reduced-motion`
nothing animates or drifts. The serif italic is only a person's own words,
and the second half of a headline.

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
its states and the mood class picks one). `{{shot:name|alt}}` is a still
from `public/shots/` in both themes, `{{blk:name|Title|why}}` a block made
of one of the example project's pictures, `{{asset:Label|pattern}}` a file a
release carries, and `[[released: this || that]]` chooses words by whether
there is a release. `{{version}}` is read from `ghast/package.json`.

Options, from the environment:

| | |
|---|---|
| `SITE_URL` | Where the site lives: canonical links and the Open Graph picture's address. |
| `SERVICE_URL` | Where public rooms live (a deployed `ghast/service`). Unset, the footer has no Explore link and the public-room demo shows `ghast.example`. No address is written into the source. |
| `RELEASED=1` | A release with Ghast's files is published. Unset, every page says there is nothing to download yet. |
| `REPO` | `owner/name` on GitHub, for the source and releases links. |
| `OUT` | Write the pages somewhere other than `public/` (the test uses it). |

## Retaking the pictures and the film

When the app's look changes, retake them; nothing here is drawn by hand.
It needs a display (xvfb will do), Playwright with its ffmpeg, ffmpeg and
Pillow. From `site/`, after `node build.mjs` in `ghast/`:

    xvfb-run -a -s "-screen 0 2720x1720x24" node scripts/shots.cjs /tmp/shots
    xvfb-run -a -s "-screen 0 2560x1600x24" node scripts/film.cjs /tmp/film-light
    xvfb-run -a -s "-screen 0 2560x1600x24" node scripts/film.cjs /tmp/film-dark dark
    python3 scripts/shots.py /tmp/shots /tmp/film-light /tmp/film-dark
    python3 scripts/film.py /tmp/film-light light
    python3 scripts/film.py /tmp/film-dark dark
    node build.mjs

`shots.cjs` drives the app at twice its size through the example project, a
room, and a public room on the service run on this machine. `film.cjs` puts
one of the example project's slides on the screen, captures it with capture
mode, types the line the example carries for it into the island, and opens
the project; Playwright records each Ghast window. `film.py` cuts those
recordings together over the still of the slide and moves in on what
matters; it draws nothing. `public/og.png` is a 1200 x 630 screenshot of
`src/og.html` served from `public/`.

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

Nothing has been released yet, and the site says so: as built, the home page
and `/download/` say the version is not released and that Ghast runs from
source, and the files a release will carry are listed as names, not links.

On the download page the script asks the GitHub API for the recent releases
and takes the newest published one that carries Ghast files (drafts and
pre-releases do not count). Only then do the names become buttons, each
pointed at its file by the names electron-builder gives them
(`Ghast-<version>-mac-arm64.dmg`, `-mac-x64.dmg`, `-win-x64.exe`,
`-linux-x86_64.AppImage`, `-linux-amd64.deb`), and only then does anything
say "Download". When the first release is out, build with `RELEASED=1` so
the pages say so without the script too. If the artifact names change,
change the patterns in `src/pages/download.html`.
