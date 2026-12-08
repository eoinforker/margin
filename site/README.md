# The Ghast website

Static HTML and CSS with one small script. No framework, no dependencies,
no trackers. The look follows [the brand](../ghast/docs/BRAND.md).

```
src/layout.html     the shell every page shares: head, floating nav, footer
src/pages/*.html    one file per page: a few "key: value" lines, ---, the body
src/og.html         the Open Graph picture, as a page
build.mjs           puts the pages into the layout and writes public/
public/             what is deployed. assets/, fonts/, shots/ live here;
                    the .html files in it are written by build.mjs
```

Pages: home, `/download/`, `/manifesto/`, `/changelog/`, `/privacy/`,
`/terms/` and `404.html`. Privacy and terms are plain-language **drafts**,
marked as such on the page, with the gaps a lawyer must fill highlighted.

## Change something

    node build.mjs                                # after editing src/
    cd public && python3 -m http.server 8765      # look at it

The built pages are committed, so `public/` can be deployed as it is.
`{{ghost:mood:size}}` and `{{mark:size}}` in a page draw the ghost inline
(the same path as `ghast/src/renderer/ghost.tsx`). `{{version}}` is read from
`ghast/package.json`; `{{repo}}` is set at the top of `build.mjs`.

Screenshots in `public/shots/` are WebP copies of `ghast/docs/*.png`. When
the app's look changes, re-export them (any tool; they were made with Pillow
at quality 88) and keep the names.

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
(`Ghast-<version>-mac-arm64.dmg`, `-mac-x64.dmg`, `-win-x64.exe`; for Linux
an `.AppImage`, `.deb` or `-linux-*.tar.gz`). Until a release carries those
files, every button opens the releases page. If the artifact names change,
change the `data-asset` patterns in `src/pages/download.html`.
