# Ghast

The Mac and Windows app. Electron, TypeScript, React. No server: the archive
is a folder on your computer.

| | |
|---|---|
| ![Hello](docs/hello.png) | ![A project](docs/timeline.png) |
| ![The library](docs/home.png) | ![A block](docs/block.png) |
| ![Related](docs/related.png) | ![Start](docs/start.png) |
| ![Evolution](docs/evolution.png) | ![Tell](docs/tell.png) |
| ![Look back](docs/lookback.png) | ![Dark](docs/dark.png) |

| ![The themes map](docs/map.png) | ![Nearest captures](docs/map-hover.png) |
| ![A room](docs/room.png) | ![A room, published](docs/published.png) |

| ![A public room](docs/public-room.png) | ![The same room on the web](docs/web-room.png) |
| ![Keeping someone else's block](docs/keep.png) | ![Account](docs/account.png) |

The service that makes rooms public is in [service/](service/README.md).

![Menus](docs/menus.png)

The look is described in [docs/BRAND.md](docs/BRAND.md).

## Capturing

- **Double-tap ⌘ (Mac) or Ctrl (Windows).** Ghast presses copy for you and
  keeps what was selected as what it is: a Figma frame with its link, a page,
  some text, a picture, files. Nothing selected: the screen freezes and you
  drag over an area to keep it or record it. A fallback shortcut
  (⌘⇧G / Ctrl+Shift+G) does the same.
- **The island** shows what was kept and asks for one line of why. Esc skips.
- **Without you.** In quiet mode Ghast keeps a picture when the screen of a
  work app has visibly changed, watches the system screenshot folder and any
  folder you follow, and reads git commits and Figma named versions for a
  project (Project → sources).

## Layout

```
src/core      Pure logic, no Electron: the archive, detection, the double tap,
              when to capture and when to stay quiet, threads, chapters,
              throughlines, the questions, the tellings, git log parsing.
src/main      Electron main: capture, the island, sources, platform specifics.
src/renderer  The windows: app, island, capture overlay.
src/mcp       The MCP server agents use to read the archive (stdio).
test          Unit tests (vitest) and an end-to-end run of the real app.
```

The archive lives in the app's data folder (`~/Library/Application
Support/Ghast/Archive` on a Mac, `%APPDATA%\Ghast\Archive` on Windows):
`entries.json`, `projects.json`, `themes.json`, `settings.json`, `images/`.
The format is Margin's with a few added fields, so a Margin archive opens as
it is.

## For agents

Tell → Agent context → *Show setup* gives the MCP config to paste into Claude
Code, Cursor or Codex. Tools: `list_projects`, `get_context`,
`recent_captures`, `search_captures`, `get_capture`, `how_it_evolved`,
`add_note`.

## AI is optional

Everything above works with no key. With your own Anthropic or Gemini key
(Settings), Ghast adds a one-line description of what it sees in a capture, to
make search better. It never writes your reasons.

## Permissions

- **Mac:** Screen Recording (to capture), Accessibility (to notice the double
  tap and press copy), Automation (to read a browser's address).
- **Windows:** none asked. Apps running as administrator can't be read by the
  double tap unless Ghast is too.

## Not carried over from Margin yet

The export studio (backgrounds, trims, zooms, GIF), the Figma plugin bridge,
coding-session hooks, the phone inbox, voice input, Ask, and the updater.

## Scripts

`npm run icons` redraws the icons from the mark. `npm run look` screenshots
every view into `shots/`.
