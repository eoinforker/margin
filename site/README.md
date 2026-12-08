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

Pages: home, `/download/`, `/manifesto/`, `/pricing/`, `/changelog/`,
`/privacy/`, `/terms/` and `404.html`. `/pricing/` is reached from the two
cards beside the home page's questions; the footer has no link to it yet. Privacy and terms are plain-language **drafts**,
marked as such on the page, with the gaps a lawyer must fill highlighted.

## How it is put together

Brand v5: Sublime meets Luma meets Gamma (see the brand). Ink on warm paper
is still where words are read; around it there is colour, light and a sense
of occasion.

- **Covers.** The example project, its room and Ghast's twelve curated
  themes each have a cover, drawn by the app's own rules
  (`ghast/src/core/cover.ts`) from the pictures themselves.
  `scripts/covers.cjs` reads each of the example project's pictures the way
  the app does (drawn at 40 x 40 in Chromium and counted) and writes
  `src/covers.json`; `build.mjs` only reads that file, so building needs
  nothing but Node. In a page, `{{cover:name}}` sets an element's `--mesh`,
  `--cover-ink`, `--glow`, `--top` and `--foot`. Words on a cover are set in
  the colour `cover.ts` chose, over the veil it chose, so they read at AA.
  Run `node scripts/covers.cjs` after the example's pictures or `cover.ts`
  change; the site's test fails if `covers.json` is not what `cover.ts` draws.
- **Gradients** are only ever a cover, the light a cover or a picture gives
  off (the hero's aurora, the halo under the film), the lit green button, or
  the garden in the footer's name. Never a pattern, never a dot grid.
- **Depth and light.** Cards stand on paper with soft light under them
  (`--sh-1` to `--sh-3`, as in the app), captures are mounted like prints
  (6px corners, a soft shadow, never cropped or filtered), and a picture
  glows with its own most vivid colour (`--glow`, from `covers.json`).
- **Type.** Geist for the interface; Newsreader upright (`--display`) for
  Ghast's big moments: the turn of every headline, a project's name on its
  cover, the questions, the manifesto's creed; Newsreader italic only for a
  person's own words (a why, the line typed into the demo). A placeholder is
  Ghast's, so it is never italic.
- **Green** is the signature: the dot beside a label, the lit "Get Ghast",
  the garden at the end of the page, the caret and the focus ring. The
  highlighter is for "yours to write", the one turning word in the
  headline, and the decisions on the timeline.

Every picture of the app is the app, and every other picture is one of the
example project's own (`Resources/Demo`, the archive Ghast ships with).
Nothing on the home page is drawn to look like either.

- **Hero.** The night, lit from below by the example project's own cover,
  and six real things from that project floating in it at different depths: pick one up and throw it, by mouse or by touch.
  It keeps going a little, comes off the walls, and the ghost watches it.
  All six are there on a phone too. Only the things themselves take the
  touch (`touch-action: none`), so a swipe anywhere else scrolls the page.
- **The film** (`[data-film]`). One capture, start to finish, recorded from
  the app: sixteen seconds, no sound, a day and a night version. It lies
  tilted back under the hero and stands up as it comes into view. Without
  the script it is a still with the browser's controls. With it, it plays
  while it is on screen and has a Pause button. With
  `prefers-reduced-motion` it waits to be asked.
- **Capturing, in three moves** (`.cap`). Three stills from that same
  capture. On a screen big enough, the stage is held while you scroll: the
  picture is zoomed into, the island drops in and its line is typed, and the
  block lands.
- **The demo** (`#try`). Draw a box on one of the example's pictures, type a
  why, press return: it lands as a block cut to exactly what was drawn.
  Nothing is sent.
- **The example project's timeline** (`{{timeline}}`, drawn by `build.mjs`
  from `Resources/Demo/entries.json`). Umbrella, all 27 things kept, one lane
  per thread of work, decisions as highlighter lines across every lane. A
  playhead with the ghost on it moves through as the page goes by (on a
  narrow screen, as the timeline is swiped) and reads out each line, word
  for word.
- **A project.** Umbrella's cover band, as the app draws it across the top
  of a project: its colours from its latest pictures, its name set large,
  the pictures laid on it like prints that fan out under the pointer. Under
  it, a row of covers to choose from (its own pictures, then every theme);
  the new one fades in over the old and light passes over it. Then four of
  the app's views stacked like windows on a desk, behind the app's own tabs
  in their rail; the stack fans out as it comes into view.
- **Who it is for.** Four compositions behind tabs: the library and the
  look-back; a room, with a lens that rests on each of the designer's lines;
  a public room and its switch; what an agent is handed, and its tools.
- **The promise, questions, the ask.** The four figures as cards, each on a
  theme's cover that leans toward the pointer; the questions in the upright
  serif; then the name with the ghost standing in it, in the garden.
- **The footer.** The name in the garden's greens, so large it runs off the
  panel, and the ghost asleep on it until the pointer comes near.
- **The other pages** open on a cover in a theme of their own (the download
  page's cards each have one too).

Motion is mapped to the scroll by one small engine in `site.js`: each scene
gets its progress as numbers between 0 and 1 (`--p`, `--in`, `--e`), eased so
it glides, and the CSS turns those into transforms. It is switched on only
under `html.motion`, which the script sets when nobody has asked for reduced
motion. Without the script, or with less motion asked for, every scene is
drawn at rest and everything reads. It needs nothing Chromium-only: no CSS
scroll timelines, no `:has()`; `color-mix()` has written-out fallbacks.
The serif italic is only a person's own words.

## What the words may claim

Ghast is to become a product you can reach and share from anywhere, with the
desktop app as the place you capture. That is not built yet, so the site
says: yours, private by default, shared only when you choose, exportable. It
does not lead with "stays on your computer" or "no account", and it does not
claim sync or a web app. Where storage must be described as it is today, it
is small print: captures are kept on your computer; a room you make public
lives at a web address.

On price, the site may say only what `ghast/src/core/plans.ts` says:
every individual keeps everything, free, forever; Ghast for teams is in
free preview, with no price set, nothing charged and no card asked for.
It names what teams do not have yet (payment, SAML, SCIM) rather than
implying it.

## Change something

    node build.mjs                                # after editing src/
    cd public && python3 -m http.server 8765      # look at it

The built pages are committed, so `public/` can be deployed as it is.

    node scripts/overflow.cjs     # every page at 1440 to 320 wide: nothing past the edge

`overflow.cjs` opens every page in Chromium at 1440, 1280, 1024, 768, 430,
390, 360 and 320 wide, light and dark, moving and still, scrolls through it,
and fails if the page scrolls sideways or anything crosses the edge without
something clipping it. The site's test (`ghast/test/site.test.ts`) runs it
too wherever a Chromium is installed, and holds the home page under
10,000px at 1440.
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
The example project's own pictures alone are exported with
`python3 scripts/shots.py --examples`.
It needs a display (xvfb will do), Playwright with its ffmpeg, ffmpeg and
Pillow. From `site/`, after `node build.mjs` in `ghast/`:

    xvfb-run -a -s "-screen 0 2720x1720x24" node scripts/shots.cjs /tmp/shots
    xvfb-run -a -s "-screen 0 2560x1600x24" node scripts/film.cjs /tmp/film-light
    xvfb-run -a -s "-screen 0 2560x1600x24" node scripts/film.cjs /tmp/film-dark dark
    python3 scripts/shots.py /tmp/shots /tmp/film-light /tmp/film-dark
    python3 scripts/film.py /tmp/film-light light
    python3 scripts/film.py /tmp/film-dark dark
    node scripts/covers.cjs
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

## Decided by the owner (December 2026)

Read `reports/Arena Sublime and Figma teardown.md` before changing the site. These are settled:

- **The hero line is "Keep why you designed it that way."** in upright sans, no italic, no highlighter. The lede: "Capture your work as it happens, with one line about why. Later, you, your team and your AI tools can see what you chose, what you dropped, and the reasons." Keep them unless the owner changes them.
- **The colophon** (`/colophon/`) names the type and why, how the pictures are made, the tools, how AI was and was not used, and the money. Link it from the footer. Keep every claim on it true and checkable.
- **No AI tells.** No mesh or aurora gradients, glow, glass, gradient text, floating tilted objects, confetti, highlighter swipes, eyebrow labels over every section, or rows of three icon cards. Newer tells too: cream "paper" backgrounds, italic serif display headlines, and mono used for a technical feel rather than for machine data.
- **Specific over clever.** Every line must fail the competitor-swap test (a competitor could not say it). Prefer dated, checkable facts. Admit what is not built.
- **Still to do from the report:** a "Ghast on Ghast" public room with the redesign's signed decisions; honest compare pages (Are.na, Sublime, Figma's version history) that say where each is better; an agents quickstart (Claude Code, Cursor, any MCP client); importers listed once built; a students page; open numbers only when they are real.

### The structure to follow (from the owner's recording of sublime.app, December 2026)

Frames from the recording are in the session scratchpad at `ref-video/` (not in the repo). Follow this order and rhythm, in Ghast's own words, pictures, type and colour:

1. **Bar:** tiny wordmark left; two small buttons right (sign in, a filled "get" button). Nothing else.
2. **Hero:** one huge, tightly set headline, very tight tracking, sitting over one big photographic object made from Ghast's own world (not a 3D render or a stock picture), with a tiny caption under it in small grey type. One small living detail (Sublime uses a butterfly; ours must be our own and drawn by hand, for example the ghost mark).
3. **Manifesto scroll:** centred, narrow column, short paragraphs in a book serif, broken by large serif statements on their own (one idea each). It argues what is wrong today and what Ghast believes. It ends on a warm line ("If you made it this far…"-style, in our words) and a large soft button.
4. **A second picture statement:** another big headline over another photographic object, with a few lines of origin story under it.
5. **A plain-talk turn:** one large grey sans line that speaks directly to designers, then the features begin.
6. **Features, one per screen:** a small centred grey heading (one plain sentence), two lines of small text, a small "try" link; real content scattered around it (real blocks from the example project at true aspect ratio, labelled by kind). Ghast's set: capture with a why; directions and the decision log; find anything however you remember it; design memory for your agents; the verified process; rooms you share.
7. **Video:** the maker on camera explaining why, then a screen recording of the product.
8. **People:** a short video testimonial from a real user, when there is one (never invented).
9. **Last call:** a large soft button and one line under it (our version of "free until…": Ghast is free for one person, forever).
10. **Footer:** a small rounded bar with the wordmark, sign in, get, and a short row of links (app, pricing, manifesto, colophon, source).
11. A small sound toggle in the corner is optional; if used, sound is off by default.

Type: the hero and feature headings in a tight grotesque (Geist), statements in a book serif (Newsreader upright, never italic for headlines). Lots of white space; content sits in a narrow centre column. Colour comes only from the pictures and one flat green button.
