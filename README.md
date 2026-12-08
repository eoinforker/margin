# Glast

Document your design process while you work. For Mac and Windows.

Glast (formerly Margin) sits out of the way and keeps the steps of a design
as they happen: the frames, the pages, the builds and your reasons. Later you
can see how it got here, hand it to your coding agent, or tell the story.

![Timeline](glast/docs/timeline.png)

This repository holds two apps:

| | Where | Runs on | State |
|---|---|---|---|
| **Glast** | [`glast/`](glast) | macOS and Windows (Electron, TypeScript) | The rebuild. Start here. |
| **Margin** | `Sources/`, `Package.swift` | macOS 13+ (Swift) | The original, kept as the reference. Not renamed. |

Glast reads a Margin archive as it is (`entries.json` and `images/`), so
nothing captured in Margin is lost: Settings → Bring in a Margin archive.

## What changed, and why

Glast was rebuilt around the feedback from the competition panel.

| What the panel said | What Glast does |
|---|---|
| The input is worth more than the case study; give the agent the context. | The first telling is **Agent context**. One click writes a handoff folder (`AGENTS.md`, `CONTEXT.md`, `moments.json`, captures). A bundled **MCP server** lets Claude Code, Cursor or Codex ask the archive directly. Select captures → *Copy for agent*. |
| Live in the notch. | The **island**: a small pill at the top of the screen (the notch on a Mac, under the top edge on Windows) for the capture card, the why, recording and the weekly look-back. |
| Show how a detail evolved; point at an aspect. | **Evolution**: versions of the same frame, page or file line up by themselves. Wipe between two, or drag over one part and follow just that part through every version. |
| Nobody keeps capturing; prompts get dismissed; don't make me press save. | **Quiet mode** is the default: Glast keeps a picture when the design has visibly moved on, picks up the screenshots you already take, follows project folders, and reads **git history** and **Figma named versions**. Reminders are off unless you ask, back off (10, 20, 40 minutes), are capped per day and stop after three are ignored. |
| Decouple capture from telling; have the AI ask me questions. | **Look back** asks you about what was kept, afterwards, one question at a time. Glast only asks. It never writes your reasons. |
| A thousand screenshots over six months. | The **timeline** zooms from every step, to key moments, to chapters, to the whole project week by week. Automatic captures stay folded away. |
| Sense-making across projects, not only within one. | **All projects**: when the work happened, and the **throughlines**: themes and words that come back in more than one project. |
| Screenshots should connect back to the real thing. | Every capture keeps its way back: the Figma frame, the page, the file, the commit. *Open the real thing* is the first action on a capture. |
| Tailor the story to the audience; more than a case study. | **Tell** cuts the same archive eight ways: agent context, stakeholder update, startup (speed and craft), larger company (problem and judgement), visual design, range, a presentation, a launch film shot list. |
| Bring stakeholders along weekly. | The stakeholder update covers the last week, and a weekly look-back is offered on a day and hour you choose. |
| Don't use Inter. | Fraunces for your words and headlines, Mona Sans for the interface, Geist Mono for data. |

## Run it

```bash
cd glast
npm install
npm start            # build and open
npm test             # unit tests
npm run e2e          # the real app, end to end (needs a display; xvfb-run -a on Linux)
npm run dist         # Glast.dmg on a Mac, the installer on Windows
```

GitHub Actions (`.github/workflows/glast.yml`) tests on every push and builds
the Mac disk image and the Windows installer as run artifacts. The builds are
not signed or notarized yet.

More in [`glast/README.md`](glast/README.md).

## Margin, the original Mac app

### What it does

- **Capture.** One gesture for everything: double-tap ⌘. Margin works out what
  you're looking at and saves it with its source, like the frame's Figma link.
- **Add the why.** A small card asks for one line, typed or spoken. Esc keeps
  just the capture.
- **Documenting.** Reminder or Automatic: Margin asks after a quiet stretch,
  or keeps a capture whenever your design moves on.
- **Archive.** A timeline you zoom from each step to the whole project, and
  Themes, where Margin suggests groups and you decide what they mean.
- **Hand off.** The project as a folder your agent can read: the story by
  day, your decisions, the project's look and every capture. Everything, or
  only what's new since last time.
- **Ask.** Ask about a project in your own words. Margin finds the captures
  on the timeline or sorts the map around your question.
- **Export.** Dress a screenshot or recording for docs: a background, padding,
  rounded corners, a shadow and a size. Crop it. For recordings: trim, cut
  parts out, speed parts up or slow them down with eased ramps, frame
  moments closer, and zoom on clicks with a smooth cursor. Save as PNG, MP4
  or GIF.
- **Bring anything in.** Drop any file on a project. Pictures, videos, notes
  and links come in as themselves; an HTML file or site folder becomes a
  prototype you can click through. Check the kind and date before it's added.
- **Move captures.** Select captures on the timeline or the map and drag them
  onto another project in the sidebar.
- **Claude.** Connect Claude in Settings and it can document a chat or a
  project into Margin, including local files and HTML builds.

Your archive stays on your Mac, in `~/Library/Application Support/Margin`.
AI features are optional and use your own Gemini key.

### Build from source

Needs Xcode 16 or later.

```bash
scripts/build-app.sh --install     # build, copy to /Applications, open
swift test                         # tests
scripts/package-release.sh         # dist/Margin.dmg, as released
```

Releases are built by GitHub Actions (`.github/workflows/release.yml`) on a
Mac runner and attached to the [releases page](https://github.com/luis-soma/margin/releases).

## Credits

Margin was designed and built by Luis Somasundaram, Edna Ho and Sarah
Kwakkelaar. Winner of the SVSD Design Competition 2026. Glast is a rebuild of
their work for Mac and Windows.

Fonts: Fraunces, Mona Sans and Geist Mono, all under the SIL Open Font
License (see `glast/assets/fonts` and `Resources/Fonts`).
