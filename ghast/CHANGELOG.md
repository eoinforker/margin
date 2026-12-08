# Changelog

What changed in Ghast, version by version. The newest is at the top.

Each release is cut from this file: the section under a version's heading
becomes that release's notes, and a release cannot be made for a version
that has no section here. Write for the person using Ghast, not for the
people building it. See `docs/RELEASING.md`.

## 0.7.0

The first Ghast. The app that began as Margin, a Mac app, has been rebuilt
to run on Mac, Windows and Linux, and renamed for the ghost that now lives
in it. An archive made with Margin opens as it is.

### Arranged around blocks

- A project is a channel: what is known about it in ruled columns, then
  every capture as a block in an even grid.
- No sidebar. Views are pills top left, search top right, a dock bottom
  left and one round button to add.
- Open a block to see the thing itself beside its facts, its connections
  and what is related.
- One view menu (grid, moodboard or list) and a right-click menu on every
  block.

### The house

- Rooms: collections that cut across projects, for guidelines, references
  and standing context. A block can sit in many.
- The library: every project, every room, and the throughlines that keep
  coming back.
- The themes map is back: one surface to pan and zoom, groups as framed
  piles, threads between groups that share meaning.

### People

- A service for sharing: sign in, and a room can be made public at its own
  address. Everything else stays on the computer.
- Follow people, and keep one of their blocks in a room of your own, marked
  with where it came from.
- A `ghast://` link opens a public room or a person straight in the app:
  `ghast://room/<handle>/<room>` and `ghast://person/<handle>`.

### For agents

- The MCP server gains `list_rooms` and `get_room`, so an agent can read
  your guidelines before it builds.

### Installing and staying current

- Installers for Mac (Apple silicon and Intel), Windows and Linux (AppImage
  and .deb).
- Ghast keeps itself current. It looks for a newer version now and then,
  fetches it in the background, and puts one row in its menu when it is
  ready. It never restarts without being asked; an update left alone goes
  in the next time Ghast is quit. Settings has a switch to stop it looking.
  A copy that cannot replace itself (an unsigned build, or the .deb) only
  says a newer one is out and where to get it.

### Not carried over from Margin yet

The export studio (backgrounds, trims, zooms, GIF), the Figma plugin
bridge, coding-session hooks, the phone inbox and voice input.
