# Handoff: where Ghast stands

This file is for whoever picks Ghast up next, person or AI tool. It says what exists, how to run and ship it, what the owner has decided, and what is unfinished. Read it before changing anything.

All work is on the branch `claude/margin-rebuild-windows-mac-glast-c28781` of this repository. Nothing is released and there are no tags.

## What Ghast is

A free, open-source desktop (Mac, Windows, Linux) and web app for designers. You capture your work as it happens, with one line about why. It keeps projects, link-shared rooms, directions (branches) with a decision log, a design memory that AI agents read over MCP with revocable tokens, a signed record of a project's process, and teams (free preview). Individuals are free forever. It is a rebuild of the Swift app Margin, which is still in `Sources/`.

## Where things are

| Path | What |
|---|---|
| `ghast/` | The app: Electron + React + TypeScript, built with esbuild (`ghast/build.mjs`). Renderer in `src/renderer`, rules in `src/core`, main process in `src/main`, MCP server in `src/mcp`, web app in `src/web`. |
| `ghast/service/` | The hosted service: one Cloudflare Worker (`src/worker.ts`, `src/app.ts`), D1 + KV, numbered migrations applied by the Worker itself. |
| `site/` | The marketing site: hand-written HTML/CSS, built by `node site/build.mjs` into `site/public`. Read `site/README.md`, including "Decided by the owner". |
| `ghast/docs/` | `BRAND.md` (the current design rules), `ARCHITECTURE.md`, `RELEASING.md`, screenshots. |
| `reports/Arena Sublime and Figma teardown.md` | The research on Are.na, Sublime and Figma, what reads as AI-made, and ranked recommendations. Notes behind it in `research_notes/`. |

## Run and check

```
cd ghast
npm install
npx tsc --noEmit -p .          # types
npx vitest run                  # unit tests
node build.mjs                  # build
xvfb-run -a node test/e2e.cjs   # and every other test/e2e*.cjs (13 in all)
node scripts/look.cjs shots     # screenshots of every screen (LOOK_SCALE=2 for 2x)
node scripts/audit.cjs          # contrast and accessibility walk
npm start                       # run the app
```

The site: `node site/build.mjs`, then `npx vitest run test/site.test.ts` in `ghast/` and `node site/scripts/overflow.cjs`.

## The live service

- Running at https://ghast.eoinfr7.workers.dev (D1 database `ghast`, KV namespace for files; ids in `ghast/service/wrangler.toml`). The web app is at `/app`.
- **Deploying:** `cd ghast/service && npx wrangler deploy` with your own Cloudflare login. The `[assets]` block serves the built web app from `ghast/dist/web`, so run `node build.mjs` in `ghast/` first. (From the cloud sessions this was built in, the assets upload failed through a proxy, so the web app was embedded in the Worker as base64 from a scratch copy instead. With a normal login you should not need that.)
- **Not yet set:** the `ATTEST_KEY` secret. Until it is set, the verified process record signs nothing. Set it with: `cd ghast && node scripts/attest-key.mjs | (cd service && npx wrangler secret put ATTEST_KEY)`.
- Off until configured: email (Resend key and a domain), R2 storage (KV is used instead).

## Decided by the owner

- The design must not look AI-made. No mesh/aurora/radial gradients, glow, glass, gradient text, tilt-to-pointer, confetti, highlighter swipes, eyebrow labels over every section, three-icon-card rows; also the newer tells: cream backgrounds, italic serif display headlines, mono for a "tech" feel. The bar is figma.com, sublime.app and are.na.
- The website follows Sublime's site structure section by section, in Ghast's own code, words, pictures and styling. Do not copy their code, text, images or fonts.
- The hero line is "Keep why you designed it that way." There is a colophon at `/colophon/`.
- Italic serif is only ever the person's own words.
- Free for individuals forever; teams in free preview; owners told before any charge. No fake checkout.
- Gentle, never pushy: no streaks to break, leaderboards, scores or pull-back notifications. Private by default.
- Domain: not bought yet. Recommended: `ghast.so` as the main address, with `ghast.design` and `ghastle.com` redirecting. Check availability at a registrar. When bought, replace the workers.dev address in `ghast/service/wrangler.toml` (`PUBLIC_URL`), the app's default service URL and `site/build.mjs`.

## Unfinished, in priority order

1. The design pass ("Brand v6: made by people") and the website rebuild on Sublime's structure. See the latest commits and `ghast/docs/BRAND.md` for how far they got; screenshots of the work were taken but are not in the repo.
2. Design memory: principles come from the person's own sentences now; an optional "Read it again with AI" may be partly wired. Check `src/core/memory.ts` and `src/main/main.ts`.
3. From the research report: a "Ghast on Ghast" public room, honest compare pages, an agents quickstart, importers (Are.na, Pinterest/Cosmos, Eagle, Kosmik, Read.cv exports), a students page, an AI-tell lint in CI (Impeccable or pixelslop).
4. Nothing has been run on a real Mac or Windows machine; builds are unsigned; no release has been made.
5. Directions have no undo or rename; teams have no payment, SAML or SCIM; the process log has no key rotation or outside timestamping.

## Conventions

- Commit in small commits with plain descriptive messages. Never put a model name or the owner's personal details in code, docs or commits.
- Tests protect rules (brand, privacy, security). Change a test only to protect a new rule as strictly, never to get green.

## Positioning
The owner's framing, in `ghast/docs/POSITIONING.md`: a standards site for one person, not a company. It keeps their work consistent, documents their workflow as they work, publishes what they make, and gives their agents context. Next to build: a project opened as its own standards page (principles, palette and type, decisions, dead ends), generated from the person's captures, publishable and agent-readable.
