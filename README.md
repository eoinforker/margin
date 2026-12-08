# Ghast

Keep the work. Remember why.

Ghast is a desktop app that keeps a designer's process as it happens: the
frames, the pages, the builds, and the reasons, in the designer's own words.
Later you can see how something got to where it is, hand the context to a
coding agent, or tell the story to someone who wasn't there. For Mac,
Windows and Linux.

![A project in Ghast](ghast/docs/timeline.png)

| | |
|---|---|
| ![The library](ghast/docs/home.png) | ![A block](ghast/docs/block.png) |
| ![A room](ghast/docs/room.png) | ![The same room on the web](ghast/docs/web-room.png) |

## What it does

- **Capture with one gesture.** Double-tap ⌘ (Mac) or Ctrl (Windows, Linux).
  Ghast works out what you were looking at and keeps it as what it is: a
  Figma frame with its link, a page, some text, a picture, a file, or an
  area of the screen you drag over. A small card at the top of the screen,
  the island, asks for one line of why. Esc skips it. (An area dragged over
  a browser keeps the page's address on a Mac and on Windows; on Linux
  select the address first. See *What works where*, below.)
- **Capture without you.** In quiet mode, the default, Ghast keeps a picture
  when a design has visibly moved on, picks up the screenshots you already
  take, follows folders you name, and reads git history and Figma's named
  versions. It never interrupts unless you ask it to. Quiet mode has to
  know which app is in front; where a system won't say (Linux on Wayland),
  Ghast says so and leaves it off.
- **Blocks, in projects.** A project is every capture as a block in an even
  grid, a timeline that zooms from each step to the whole project, and a
  map where related blocks gather. Versions of the same thing line up by
  themselves so you can watch one detail change.
- **Rooms.** Collections that cut across projects: brand guidelines,
  references, the context you give an agent every time. A block can sit in
  as many as you like.
- **For your agent.** A handoff folder in one click, or a small MCP server
  that lets Claude Code, Cursor or Codex ask the archive directly: where the
  design stands, what was decided and why, what was tried and dropped.
- **Tell.** The same archive cut eight ways, from a stakeholder update to a
  shot list for a launch film.
- **Look back.** Once a week, if you want it, Ghast asks about what it kept,
  one question at a time.
- **Films, crops and a spoken why.** Cut a recording with an in and an out
  handle and export it as MP4, WebM or GIF; crop a picture and keep the
  original beside it; hold Alt on the island and say the why instead.
- **Everywhere you sign in.** With an account, a private copy of the
  archive is kept in it, so it is the same on every computer, and in a
  browser at the service's `/app`, phones included. A project can be kept
  on one computer only.
- **People.** A room or project can be shared by a link nobody could
  guess, or made public at its own address. Follow people, and keep one of
  their blocks in a room of yours, marked with where it came from.
- **A page of your own.** A ghost drawn from your handle that grows a
  little with the archive, keepsakes for the firsts, and a letter for each
  season made of your own whys. Nothing to keep up, nothing to lose.

## What works where

Most of Ghast is the same on every system. These three things are not.

| | macOS | Windows | Linux |
|---|---|---|---|
| Quiet mode and reminders (they need to know which app is in front) | Yes | Yes | On X11, with `xprop` (package `x11-utils`) or `xdotool` installed. Not on Wayland: Ghast says so in the first run and in Settings, and offers only Off |
| The page's address, when an area of a browser is captured | Safari, Chrome, Arc, Edge, Brave | Chrome, Edge, Firefox, Brave, Vivaldi, Opera: read from the address bar. Written against Windows' UI Automation and not yet run on a Windows machine | No. Select the address or a link first, and the capture is the link |
| Keys kept sealed (AI key, Figma token, sign-in) | Keychain | Windows' own protection (DPAPI) | The desktop's keyring (GNOME Keyring, KWallet). With none, they are kept as typed, and Settings says so |

Picking up the system's screenshots, followed folders, git and Figma
histories, the weekly look-back and everything inside the window are the
same everywhere.

## What it will not do

- **It does not send your work anywhere you didn't ask.** The archive is a
  folder of plain files on your computer, and without an account nothing
  leaves it. Signing in keeps a private copy in your account, and the
  sign-in sheet says so before anything is sent; it can be turned off in
  Settings, and a project can be kept on one computer only. The copy is
  private to the account, not end-to-end encrypted: whoever runs the
  service could read it ([the threat model](ghast/SECURITY.md)). Nobody
  else sees anything until you share it. Every request Ghast can make is
  listed, with when it happens, in
  [the architecture notes](ghast/docs/ARCHITECTURE.md#what-leaves-the-computer-and-when).
- **It does not write your reasons.** Ghast asks. A model, if you add a key,
  describes what is in a picture so it can be found. Neither ever writes a
  why. If it's in italics, a person wrote it.
- **No streaks, scores or guilt.** Nothing counts what you didn't do, no
  page shows a count of followers, and nothing pings you to come back.

## Get it

No version of Ghast has been released yet. When one is, its installers will
be attached to this repository's releases: a disk image for Mac (Apple
silicon and Intel), an installer for Windows, an AppImage and a .deb for
Linux. Until signing is set up the builds are unsigned, so macOS and
Windows will ask before opening them; `ghast/docs/RELEASING.md` says what is
needed to change that.

To run it from source:

```bash
cd ghast
npm install
npm start
```

## What is in this repository

| Where | What |
|---|---|
| [`ghast/`](ghast) | The app: Electron, TypeScript, React. [Developer notes](ghast/README.md). |
| [`ghast/service/`](ghast/service) | The hosted service: accounts, the private copy, shared and public rooms, profiles, and Ghast in a browser at `/app`. One dependency-free handler for Cloudflare Workers. [Its README](ghast/service/README.md). |
| [`site/`](site) | The website: static pages. [Its README](site/README.md). |
| `Sources/`, `Package.swift`, `Resources/`, `Tests/`, `scripts/` | Margin, the original Mac app in Swift. Kept as the reference; not changed. |

Further reading:

- [How it fits together](ghast/docs/ARCHITECTURE.md): the data model, where
  everything is on disk, and what leaves the computer.
- [The design language](ghast/docs/BRAND.md).
- [Security](SECURITY.md): how to report a problem, and where the lines are.
- [Changelog](ghast/CHANGELOG.md) and [how releases are made](ghast/docs/RELEASING.md).

## Where it came from

Ghast began as **Margin**, a Mac app, and was rebuilt around what the panel
of the competition it won said about it: that the input is worth more than
the case study, that nobody keeps capturing by hand, that an agent should be
given the context, and that the story should be cut for its reader. An
archive made with Margin opens in Ghast as it is (Settings → Bring in a
Margin archive).

## Margin, the original Mac app

Still here and not renamed. What follows describes Margin, not Ghast.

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

Margin is no longer released as a matter of course. Its workflow
(`.github/workflows/release.yml`) runs only when started by hand, and what
it builds on a Mac runner is attached, never as the latest release, to the
[releases page](https://github.com/luis-soma/margin/releases).

## Credits

Margin was designed and built by Luis Somasundaram, Edna Ho and Sarah
Kwakkelaar. Winner of the SVSD Design Competition 2026. Ghast is a rebuild of
their work for Mac, Windows and Linux.

Fonts: Geist, Geist Mono and Newsreader in Ghast; Mona Sans and Geist Mono in
Margin (`Resources/Fonts`). All under the SIL Open Font License.

## Licence

There is no licence file. The upstream repository, Margin, has none either,
and this one is a rebuild of it. That means no permission to copy, change or
redistribute the code has been given by anyone: it is published to be read.
If you want to use it for more than that, ask first. The fonts are the
exception; their licences are beside them.
