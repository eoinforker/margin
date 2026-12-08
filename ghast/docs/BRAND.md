# Ghast, the brand (v5)

**Sublime meets Luma meets Gamma.** Ghast is a place people keep their work
in because they love being there: a safe haven, a digital garden. It is
still the friendly ghost that owns its category, with Phantom's maturity
and Ramp's sophistication, and Duolingo's playfulness from time to time.
What v5 adds is what the earlier versions took away: colour, light and a
sense of occasion. Ghast should make a person's work look better than they
made it, and never louder than it is.

- **Sublime** gives the editorial warmth: big confident serif moments,
  pictures treated as precious objects, tactile cards, generous space,
  curation as an art.
- **Luma** gives the covers: everything has one, its colour comes from what
  is in it, cards are layered and glossy, and small moments delight (a card
  leans toward the pointer, light passes over a cover, the prints on it fan
  out).
- **Gamma** gives the confidence: rich mesh colour that feels premium,
  themes a person can choose, a type pairing with character, motion with a
  purpose.

Not childish, not noisy. One ghost, never a mascot with props. Colour comes
from the work or from a curated theme, never from decoration for its own
sake. Ink on paper is still where words are read.

## What changed from v4, and why

v4 was correct and bland: grey pills, centred sentences for empty pages,
flat paper and ink, one green used sparingly, no gradients, no shadows. Each
rule had a reason, and together they made a place nobody would screenshot.
These rules are gone:

| v4 said | v5 says | Why |
|---|---|---|
| No gradients | Covers are meshes; the add button and the garden are lit | A mesh drawn from a person's pictures is their work's colour, not decoration. It is what makes a library feel like theirs. |
| No drop-shadow cards | Cards are layered with soft light under them | Depth says what can be picked up. Shadows are soft and long, never hard or dark. |
| Green is the only colour | Green is the signature; the covers bring every other colour | One colour made every project look the same. |
| Green appears in four places only | Green is the garden: the add button, decisions, the library's cover, focus | Still never a whole surface of the interface; it is a cover or a card. |
| Captures keep square corners | Captures are mounted: a 6px corner and a soft shadow, never cropped or filtered in their grid or on their page | A print on a table, not a cell in a spreadsheet. On a cover a picture may be cut to a print's shape. |
| The export studio offers no gradients | It offers the covers: the picture's own colours, or any theme | Sharing is where the work should look its best. |
| Empty states are a small ghost and a sentence | Every empty page is a scene: a cover, panes of glass, the ghost | An empty page is the first impression of a place. |

## The everyday register

| | |
|---|---|
| Paper | `#fcfbf9` by day, `#131418` by night |
| Card | `#ffffff`, `#1b1c21` by night: everything that can be picked up stands on paper as a card |
| Ink | `#16171b`, with 70% for secondary text and 63% for quiet text (56% at night) |
| Ghost light | `#3ddba4`, deep `#0c7a57`: the signature, and the garden theme |
| Highlighter | `#ffe270`, only for "yours to write" and turning points |

- **Type.** Geist for the interface. **Newsreader upright** (500) for
  Ghast's big moments: a project's name on its cover, the library, an empty
  page's title, a question, a celebration, a decision card. Geist Mono for
  dates, counts and small capital labels. **Newsreader italic is still only
  ever a person's own words**: a why, a note they wrote, a question they
  asked. Placeholders are Ghast's words, so they are never in the italic,
  and words quoted from elsewhere (a text clipping) are set upright, with
  quotation marks.
- **Depth and light.** Three elevations (`--sh-1` resting, `--sh-2` lifted,
  `--sh-3` floating: the dock, menus, sheets), each a hairline, a contact
  shadow and a long soft one, with a 1px highlight along the top edge
  (`--rim`). Things that float over the page are glass: the dock, menus,
  the palette, the map's tools. Glass is used where something sits over
  the work and the work should still be felt under it; nowhere else.
- **Shape.** Cards 18 to 22px, covers 16px inside their card, bands 26px,
  pills fully round, captures 6px.

## The colour system

Every colour in Ghast either comes from the work or from the curated themes
(`src/core/cover.ts`, `THEMES`). Each theme is four colours: the top of the
wash, the deep foot, and two that bloom over it.

| Theme | | Theme | |
|---|---|---|---|
| Garden (Ghast's own) | `#0b3d2e` `#0c7a57` `#3ddba4` `#c8f169` | Rose | `#4c0519` `#be123c` `#fb7185` `#fecdd3` |
| Dusk | `#2a1b4d` `#6b3fa0` `#ff8a5b` `#f2c6de` | Sky | `#0c1e4a` `#4f46e5` `#60a5fa` `#e0e7ff` |
| Tide | `#082f49` `#1d4ed8` `#22d3ee` `#a5f3fc` | Clay | `#3a1d12` `#9a4a2a` `#e07a4f` `#f5d0b5` |
| Ember | `#3b0d0c` `#b3261e` `#ff5a36` `#ffc857` | Lagoon | `#003c3c` `#0f766e` `#2dd4bf` `#fde68a` |
| Orchid | `#2e1065` `#7e22ce` `#c084fc` `#fbcfe8` | Sage | `#1f3326` `#40513b` `#9dc08b` `#edf1d6` |
| Citrus | `#2f3a05` `#ea8f0c` `#facc15` `#bef264` | Night | `#0b0c10` `#1a1d29` `#3d4a6e` `#a3b1d6` |

The kinds of block have colours of their own, used on their cards only:
a note is a ruled page (warm, `#fffdf7`), a decision is the garden, a link
is sky, a commit is night with a green label, a quotation from elsewhere
has a violet label. The start page's doors each take a theme's colour.

## Covers

Every project and every room has a cover (`src/core/cover.ts`, drawn by
`src/renderer/cover.tsx`). A cover is a mesh: a wash from the theme's vivid
colour down to its deep one, with three soft ellipses over it, light from
above and weight at the foot.

- **Where its colours come from**, in order: a theme the person chose (the
  *Cover* button on a project's band); the project's own latest pictures,
  read small and counted on the computer, a small vivid accent weighed above
  a large expanse of white or black; or, with nothing vivid to draw from, a
  theme picked by the name. The same inputs always draw the same cover.
- **A framed picture** made the project's cover in the export studio fills
  the cover instead.
- **The pictures on it** are the latest three, laid like prints: fanned,
  each with its own soft shadow, spreading a little when the pointer comes.
- **Words on a cover always read at AA.** The cover is sampled exactly as
  the browser composites it, and words are set in white or ink, whichever
  needs less help; where neither reads at 4.5:1 (with a margin for the
  grain), a veil of the cover's own deep colour, or of white, is laid only
  where the words are. The unit tests sample every theme and hard palettes
  to hold this.
- **Where covers are.** The library's project and room cards; the band
  across the top of a project's pages (full on its front page, slimmer over
  the other views); an open room's head; a person's page; the export studio's
  backdrops; and the public pages the service serves, where a room's cover
  is the theme its address falls to, so the app's People and the web agree.
- **A block's page** lights the picture with a halo of its own most vivid
  colours, behind it on the stage.

## Motion

Purposeful, soft and quick to settle (`--spring-soft`), and always calmed
by reduced motion, where nothing tilts, lifts, fans, shimmers or drifts.

- A card leans toward the pointer a few degrees and lifts; the prints on
  its cover fan out; light passes over the cover once.
- The ghost blinks, bobs on an empty cover, peeks in on the first run.
- Being caught up throws paper in every theme's colour, once.
- Menus and popovers spring from where they were opened. Nothing loops for
  attention, and nothing moves to bring anyone back.

## Empty pages

An empty page is a scene, never a lone sentence: a small cover in a theme,
three panes of glass drifting on it, and the ghost (asleep where there is
nothing yet, smiling where something can start). Then the title in the
upright serif, one plain sentence, and what can be done. An empty project
says *Inbox, ready when you are.* and offers its doors as cards, each with
its own colour.

## Occasions

Fewer, bigger moments, each its own (see `src/renderer/occasion.css`):

- **A project's front page opens on its cover**, about 380px tall, the name
  in the serif at 72 to 96px low on the left, and its latest three prints
  hanging over the cover's foot onto the paper. Other views keep a 96px band
  with the title at 40px and a faded strip of the prints.
- **What is known about a project is one editorial line**: the person's own
  description as a serif deck (or the prompt, upright, at 70% ink), one quiet
  mono line of dates and counts, then chips: themes with their colour, a
  source, the directions.
- **The library is a shelf**: a serif greeting, covers with the name set on
  them, rooms as their own row, what keeps coming back as a pull-quote only
  when there is one. No boxes of figures.
- **A block's page** lights the print with its own colours; a decision or a
  note opens as its card made large. One lit action, the rest in one menu.
- **Caught up is a keepsake**: one card in the project's colours, the
  stretch's dates, its prints, the best why in the person's italic, and no
  numbers. It can be saved as a picture.
- **Empty pages differ**: a project waits for its first print; People shows
  rooms not there yet; an example's look-back is one line.
- **The web's front door** is a living cover beside the form, as the site is.

## How the interface is arranged

The shape is borrowed from three places, studied on their own sites.

- **Are.na** gives the model. A project is a channel: its cover band, what's
  known about it in three columns of cards, then every capture as a block in
  an even grid. Opening a block puts the thing on the left and its facts, a
  Connect button and its connections on the right. A column only lists what
  it has: with nothing connected, or no themes yet, it holds one plain
  sentence, never a list of dashes.
- **Sublime** gives the chrome. No sidebar. Views are a row of pills in a
  soft rail top left (the one in use raised as a card), search top right, a
  glass dock bottom left (library, project, look back, Ghast), and one round
  green button bottom right to add. Under an open block is a soft sheet of
  what's related. An empty project offers what it could bring in.
- **Raindrop** gives the menus. One view menu (grid, moodboard or list; sort;
  what to show) and a right-click menu on every block. Every menu is the
  app's own popover, glass over the page, in Settings and in the selection's
  bar too: nothing is a system menu.
- **Every capture is a print.** In every grid a picture is mounted on a
  card-coloured mat (11px, a 6px corner, `--sh-1` at rest, `--sh-2` and a
  lean of a degree or two toward the pointer on hover), every mat in a row
  is 4:3, and words, decisions and links take the same height, so captions
  share one top along the row. The moodboard is where ragged masonry
  belongs. No capture has a dark outline.
- **The dock steps aside.** It floats over the page; while the page is
  read downwards it slides away, and it is back on the way up, at either
  end, when the pointer comes for it or the keyboard is in it. Every page
  ends with room for it.

## The house

Ghast is meant to hold a designer's working life, not one project. The
ghost has a house, and the house has three kinds of place.

- **Projects** are where work happened: a channel of blocks in the order
  they were made, with a timeline, evolution, a themes map and the telling.
- **Rooms** are what you keep for good, whatever project it came from: brand
  guidelines, the context every agent should have, references, moves worth
  repeating. A block can sit in as many rooms as you like. Agents can read a
  room by name, and a room can be published as one page.
- **The library** is the whole house: every project, every room, everything
  in one grid, and the throughlines that keep coming back.

**What came with Ghast is not the person's.** The two example projects are
marked *Example* wherever they are met (their card, their page, the
switcher), sit under their own rule in the library with one button that
removes them (Undo brings them back), and are never counted: the library's
figures, *Keeps coming back*, throughlines and the look-back are built from
the person's own blocks only. A throughline is never a word that names
nothing (*should*, *said*, *asked*, *name*). And the library keeps no
score: no percentages, no weeks of dots.

The themes map is the original app's idea brought back: one surface you pan
and zoom, groups as framed piles, faint threads between groups that share
meaning, and lines to the three nearest captures when you rest on one.

The house is on your computer, and, when you sign in, privately in your
account too, so it is the same house on every computer you sign in on.
Private is how everything starts. Sharing is opt-in, by the room or the
project: by a link nobody could guess, or publicly, where it gets an
address, other people can follow you, and anyone can keep one of your
blocks in a room of their own, marked with where it came from. Nothing
you haven't shared is seen by anyone else. A project can be kept on one
computer only, and then it is nowhere else at all.

The map borrows its manner from canvas tools (Figma, Luma): a neutral
surface, each group a white frame with a small label above it, pictures at
their own proportions, and one floating bar for zoom.

## The ghost

Drawn in code (`src/renderer/ghost.tsx`): one silhouette, one flat colour,
two eyes. On a cover it is white. No arms, no props, no mouth. The eyes are the whole vocabulary.
The app's icon is the same mark, white on the rail's near-black, one flat
fill with no glow (`scripts/icons.cjs` draws every size).

| Eyes | When |
|---|---|
| open, blinking now and then | the wordmark |
| a wink | the island, the instant something is kept |
| looking sideways | beside a look-back question |
| closed, with a small z | empty states |
| smiling | when you're all caught up |

## Where it plays

1. **First run.** It comes up over the edge of the panel to have a look, then
   moves to one side and watches. It winks when the first block lands.
2. **Keeping something.** It hops into the island and winks.
3. **Asking.** It looks sideways at the question it just asked.
4. **Finishing.** A pleased face, two sparkles, a dozen bits of paper in
   the themes' colours. Once.
5. **The wordmark.** Hover it and it tilts.

Everything else is still. No streaks, no scores, no guilt. Ghast speaks in
the third person and never writes your reasons for you.

## The first run

![The first run, at the why](first-run.png)

The first run is not a tour. It is the product done once, slowly, in the
whole window (`src/renderer/views/onboarding.tsx`, rules in
`src/core/firstrun.ts`). The manner is borrowed from Dia's onboarding: one
thing on screen at a time, the person's own input set large, nothing that
is only a claim.

- **Words on the left, the project on the right.** The right-hand panel is
  a card, the garden cover while the ghost arrives, then the channel taking
  shape: its name appears as it is typed, blocks land in
  it, the why settles under its block. At the end the sequence lifts away
  and that project is what is underneath.
- **Five moves.** Arrive. Name what is being worked on. Put something in it
  (double-tap to capture, or a git history, a folder, files, a note). Write
  one why. Choose quiet, remind or off, drawn as the same working day three
  ways. Then a ruled summary and one button to open the project.
- **Permissions when they matter.** On a Mac, Screen Recording is explained
  on the capture step and again beside the quiet modes; Accessibility is
  explained at the end, next to the gesture it makes work everywhere.
- **The keyboard is enough.** Enter goes on, Escape goes back, arrows move
  between modes. Skip is always there. If macOS reopens Ghast after a
  permission, the run picks up on the step it was left on.
- **Motion** is a slow rise for the words, a spring for a block landing, one
  highlighter flash when the why lands, and the ghost. With reduced motion
  all of it is still and nothing waits on an animation.

Copy is third person and plain. It never says "you'll love" anything.

## The palette and Ask

![The palette](palette.png)

**The palette** (`src/renderer/views/palette.tsx`, matching in
`src/core/palette.ts`) is one field over everything, on Ctrl/⌘K or the pill
beside search. It reaches every project, room, block and view, and runs
every action: capture, record, a note, a new room, the theme, settings,
signing in. The manner is Raindrop's and Dia's: type a few letters, press
Enter.

- **Places before things.** Projects, rooms and views outrank blocks. Letters
  match in order, word starts first; what matched is underlined.
- **With nothing typed** it shows what was used lately, what was asked
  before, then where one can go and what one can do.
- **With nothing found** it says so plainly and offers the three things that
  can still be done with the words: ask them, or make a project or a room
  called that.
- **The keyboard is enough.** Arrows move, Enter chooses, Tab asks, Escape
  clears and then closes. The mouse works and is never needed.
- A block's row shows its picture square, its title, and its why in the
  serif, because the why is the person's.

![Ask](ask.png)

**Ask** (`src/renderer/views/ask.tsx`, rules in `src/core/ask.ts`) is the
original app's idea brought back: *not a chat, the archive is the answer*.
A question about a project, or the whole library, is answered with the
person's own blocks.

- **The page is a channel with a question for a title.** The question stays
  in the person's words, in the serif. Under it, one line of counts: how
  many blocks, out of how many, and how they were found.
- **The blocks light up one after another**, gathered as a temporary group,
  best first. Under each is the reason it is there: *Says nudge and pill*,
  *Filed under Research*, *Near "Nudge as a small pill"*. Blocks that only
  sit near an answer are drawn quieter and are never passed off as matches.
- **One bar at the bottom**, in the dark of the dock: step through, keep as
  a room, ask again, dismiss. Arrows step, Enter opens a block among the
  answers, Escape lets the group go. Going anywhere else lets it go too.
- **Kept as a room**, the group takes the question as its note.
- **It works with no key.** A question is read on the computer into words,
  kinds ("decisions", "notes"), marks ("turning points", "no why yet") and
  time ("last week", "in March"), and matched on titles, whys, themes and
  what sits near. The line under the answer says nothing was sent.
- **With a key**, a model may plan the search. It is sent the question and
  one line per block: date, kind, title, why. No pictures, no notes. It may
  only pick blocks from that list and suggest words; anything else it says
  is dropped. The row says so before asking and the line under the answer
  says exactly what was sent.
- Ask never writes a sentence about the work. No summary, no reply in
  prose, no reasons. Counts and the person's own words only.

## Under the hand

![A selection carried to another project](carry.png)

The grids behave like a desk, not a web page (`src/renderer/grid.tsx`,
rules in `src/core/select.ts` and `src/core/undo.ts`). The manner is the
original app's and the pinboards': Are.na, Raindrop, a file browser.

- **Ink is what's selected; green is where the keyboard is.** A selected
  block gets the ink outline. The block the arrows are on gets the green
  ring, the same green as every focus ring.
- **Selecting.** Drag over empty space for a band. Shift-click takes a
  range, Ctrl/⌘-click adds or removes one, Ctrl/⌘A takes everything in the
  view, drawn or not. A click on empty space, or Escape, lets go.
- **Carrying.** Drag a block, or a selection, and it follows the pointer
  as a small fanned stack with a count, as it did in Margin. Over the
  dock's project button a shelf opens: projects to move to, rooms to
  connect to. The label under the stack says what letting go will do.
  Project and room cards in the library take a drop too.
- **A room keeps the order it is given.** Inside a room, a carried block
  shows a line where it will land.
- **Nothing is asked, everything can be taken back.** Deleting, moving,
  connecting and rearranging happen at once. The toast says what happened
  and carries Undo; Ctrl/⌘Z does the same. A deleted capture's picture
  stays on disk until the delete can no longer be undone, or Ghast quits.
- **The keyboard is enough.** Arrows walk the blocks (Shift extends),
  Space is a quick look that the arrows keep walking under, Enter opens,
  Delete deletes.
- **One menu for a block**, wherever it is met: a grid, the timeline, the
  map, what's related. With several selected it speaks for all of them.
  *Move to…* and *Connect to room…* open a second list in the menu's
  place, with a way back; Right and Left do the same from the keyboard.
- **Search is the palette's matcher.** The field beside the palette finds
  what the palette would: letters in order, word starts first, the best
  match first. It has the whole page, so nothing is cut off.
- **On a block's page** the picture zooms about the pointer to eight
  times (pinch, or scroll with Ctrl/⌘), pans by dragging or scrolling,
  and comes back with Escape or 0. Ctrl/⌘S saves a copy, Ctrl/⌘C copies
  it, and at rest it can be dragged out of the window as a file.
- **Long views stay light.** Past a few hundred blocks a grid or list
  keeps every row the same height and draws only the rows near the
  screen; a moodboard and the timeline draw in runs as they come near.
  `scripts/big.cjs` writes a 5,000-entry archive to try it against.

![Quick look](quick-look.png)

## On the map

![An offer under a group](map-offer.png)

The themes map keeps the canvas manner (`src/renderer/views/map.tsx`, rules
in `src/core/map.ts`) and takes back four things the original app had.

- **An offer is only an offer.** Under a group, one quiet line: *2 might
  fit*. With the pointer on it the captures it means light up where they
  are, a small strip shows them, and Add and Dismiss appear. Click one in
  the strip to take only that. Nothing moves until it is taken, and an
  offer turned down is not made again. Offers come from the group's name
  and note set against titles and the person's own words; nothing is sent.
- **A box, and the selection goes together.** Shift-drag, or the Select
  tool (V), draws a box. Ink marks what is selected, as in the grids, and
  the same bar appears. Drag one selected capture and the rest come with
  it; the pill by the pointer says how many and where to.
- **A note where the group is.** *Add a note* beside a group's name, or
  click the note that is there. It is the person's, so it is in the serif;
  the pictures move down to make room for up to four lines.
- **Groups.** One button in the floating bar opens the whole map drawn
  small, and every group by name with its count and its note. Click a name
  and the map goes there, large enough to read. This is how a project of a
  hundred and fifty blocks is read; at Fit it is only a shape.

![Every group by name](map-groups.png)

## What a room is for

![What an agent receives](room-context.png)

A room says what it is (`src/core/rooms.ts`): guidelines, standing context,
references, or a plain collection. The choice sits under the room's note
and changes one thing: how the room is worded when it is handed to an
agent, by Copy as context or over MCP.

- **Guidelines** are rules in the room's order. The agent is told to follow
  them and to say so before breaking one.
- **Standing context** is to be read before building anything.
- **References** are mostly other people's. The agent is told to take the
  idea and never copy.
- **See what's sent** shows those words exactly, dressed only so far as to
  put the person's reasons in the serif. The order is the room's own, the
  one it is given by dragging.
- A block's menu can make it the room's **cover**; it then leads the room's
  card in the library.

## Other people

![A block from someone else's room](people-block.png)

- **A block has a page.** The thing itself, large. Its owner's why, in the
  serif, under a label that says whose words they are. The room it sits in
  and the public rooms other people connected it to. Arrows walk the room.
  Keep is one ink button; keeping into a room is a tick beside it.
- **Your own page** can be edited where it is: a name, a line in your own
  words, where you are from, a link. Who follows you, and who you follow,
  are tabs on it that only its owner is shown; no page carries a count of
  followers. See "Rewards, gently".
- **The page says where it stands.** Top right, one line: the account and
  its service, or *looking around without an account*, or *Offline*. With
  no connection, a session that ended, or a room that is no longer public,
  the ghost is asleep, the sentence says which it is, and it always says
  what still works: everything that is on this computer.
- **Looking after an account** is rows in Settings, not a place of its
  own: the address and whether it is confirmed, the password, signing out
  (here, or everywhere), deleting it. Each opens a small sheet with one
  thing to do. What the service can't do is said in a sentence and not
  offered: a service with no way to send email shows no *Send the link
  again* and answers *Forgot your password?* plainly. Deleting is asked
  for by typing the handle, in the delete red, and always says what stays:
  everything on this computer.
- **A process, verified.** A project shown with its process has a page of
  its own: the cover, four facts as cards, the directions as cards with a
  state chip (*Chosen* in the garden's green, *Dead end* in the delete red
  and struck through), and the trail as one line of steps, the first
  capture and what shipped marked in the highlighter. A mark is Ghast's, so
  it is the garden's green, upright, a small seal and *Verified by Ghast*
  with what was seen and when in mono; the person's words beside it stay in
  the serif italic. A mark never says more than it proves, and the page says
  so once, plainly. Under Work on a person's page, the same cover cards as
  rooms, with the seal and a count.
- **Memory, decisions and teams** are pages like Settings: a back button,
  a short list of sections on the left (a row of pills on a phone), and a
  cover card at the head in the garden (Memory) or the team's own colours,
  with the ghost white on it. What Ghast worked out is upright; every
  citation under it shows the date in mono and the person's words in the
  serif italic, so it is always plain which words are theirs. A principle
  struck out stays visible, struck through, with *Put back*.
- **The Decisions tab** puts directions as cards with a state chip
  (*Chosen* in the garden's green, *Let go* struck through) and the
  person's reason under a rule, then the log as one line of steps. Ghast's
  titles (*Chose X*, *Dead end: X*) are upright; nothing is italic that the
  person did not write, not even the word between two names.
- **A share with a team** is always asked first, in a sheet that says
  exactly what the team will see; nothing on a team's page counts people's
  activity against each other.
- **Reporting a room** is one quiet underlined word at the end of the
  room's line. The sheet is ruled rows of reasons with a dot for the one
  chosen, says who reads it and that the owner isn't told who sent it, and
  promises nothing more.

![The account's rows in Settings](account-settings.png)

## Everywhere

![The me menu, with how the private copy stands](everywhere.png)

Ghast is the same archive on every computer a person signs in on
(`src/main/sync.ts`, rules in `src/core/sync.ts`). The manner is a
notebook that is simply there when it is opened: Are.na, Notion, a synced
folder. It is the quietest feature in the app, on purpose.

- **It is said once, before it happens.** The sign-in sheet says that
  signing in keeps a private copy of the archive in the account, and that
  nothing is public unless it is shared. Nothing is sent before that.
- **One line, in the me menu.** *Private copy*, and how it stands in a few
  words: *Up to date*, *Sending 3*, *Bringing down 12*, *Offline, will
  catch up*. No spinner, no badge, no dot on the dock, no toast when it
  finishes. It is there to be glanced at, never to be answered.
- **Offline is not a fault.** Nothing goes red and nothing asks to be
  retried. Everything works; the line says it will catch up, and it does.
- **A full account is not a loss.** The words say so first: everything is
  still here. The limit exists to stop misuse and is never sold against.
- **Keep on this computer only** is a switch in a project's own sheet,
  under *Where it lives*, off by default. On, the sheet says plainly that
  nothing of the project is sent; switching it on for a project that
  already travelled asks first, because it leaves the other computers.
- **Three ways to be seen**, for a room or a project: private, anyone with
  the link, public. The line under a shared room says which in words
  (*Anyone with the link, and nobody else*) and carries the address, Copy
  link, and the way back to private. The link opens one read-only page.
- **No counts of devices, no last-seen, no activity.** Sync is not a place
  to visit.

![A room shared by link, as its page](shared-link.png)

## The export studio

![A picture framed for sharing](studio.png)

From a block's page, *Frame for sharing* (or E) opens one picture dressed
for showing to someone (`src/renderer/views/studio.tsx`, the arithmetic in
`src/core/frame.ts`). It is the original app's export studio brought back
for pictures. The manner is Figma's right panel crossed with Raindrop's
menus: small exact controls in ruled groups, not a settings form.

- **The preview has the room.** One raised surface, the framed picture in
  the middle at the largest size that fits. What is drawn there is what
  is exported, by the same code at a different size.
- **Backdrops.** Six quiet swatches (paper, linen, stone, sage, clay,
  sky), each with a night version under *Tone*. Then the covers: one in
  the picture's own colours and one in each theme, drawn on the canvas by
  the same arithmetic as everywhere else, with the caption in the cover's
  own ink. Then the picture itself out of focus, nothing at all (the PNG
  stays see-through), a colour of one's own, or a picture of one's own,
  chosen or dropped on the preview.
- **Three measures.** Padding, corners, shadow: a name, a hairline track
  with an ink thumb, and the number in mono. The arrows move them, the
  number can be typed, a double-click on the name puts it back.
- **Shape** is drawn, not described: auto, 16:9, 4:3, 1:1, 9:16 as small
  outlines. The picture is never scaled or cropped; the frame grows.
- **The caption is the person's why**, in the serif italic, exactly as
  written, and only if they switch it on. A block with no why says so
  and offers nothing in its place.
- **Four things to do with it**, at the foot of the panel: export a PNG at
  1x or 2x (Ctrl/⌘S), copy it (Ctrl/⌘C), keep it beside the original as a
  block of its own, or use it as the project's cover, which then leads
  the project's row in the library.
- What was set is remembered for the next picture. Nothing in the studio
  changes the block itself.

A recording's poster can be framed the same way (*Frame the poster*).

## Films, crops and a voice

The original app's film tools, the ones a designer reaches for most,
brought back (`src/renderer/views/film.tsx`, `views/crop.tsx`, `voice.tsx`;
the rules in `src/core/film.ts`, `crop.ts`, `voice.ts`). Nothing in them
changes what was kept: a cut and a crop are remembered beside the
original and can always be taken off.

- **A film is cut on its filmstrip.** A dozen frames under the film, an
  ink handle at each end; what is cut off is paper over the frames, what
  is kept has an ink edge. Drag a handle, or Tab to it and nudge it with
  the arrows (a tenth of a second; a second with Shift; Home and End go to
  the ends). The film plays round inside the cut. Times are in mono under
  the strip: where it starts, how long, where it ends.
- **Three ways out, as ruled rows**: MP4 (plays anywhere), WebM (smaller,
  for the web), GIF (loops where a film can't go). The window draws each
  frame and encodes it itself; the GIF encoder is Ghast's own. A row the
  computer can't make is said in a sentence, not offered. A hairline fills
  under the row while it works.
- **A crop is drawn on the picture.** The whole original, the kept part
  lit and the rest under paper, thirds as faint lines, eight square
  handles. Arrows move it (Shift for ten), Alt and the arrows change its
  size, Enter keeps it, Escape leaves it. The size is in mono. *Take the
  crop off* puts the whole picture back, and Undo puts the crop back.
- **A why can be said.** On the island's card, hold Alt (⌥ on a Mac), or
  the small microphone, and speak; let go to keep it. While it listens the
  card shows the recording dot, the voice as it comes, and the time. It is
  kept as the person's voice, a waveform on the block's page under the
  why. A tap does nothing; a minute is the most.
- **What a model heard is not the why.** Only with a key that can listen
  (Gemini) is a voice written out, and then it is shown under *Heard*, in
  the sans, as the model's. It is never put into the why, which stays what
  the person typed.

On the map, every change (a capture moved, a group added, renamed, moved
or removed, a note, an offer taken or dismissed) joins the same history
as the grids: Ctrl/⌘Z takes it back, Ctrl/⌘ Shift Z does it again. Delete
deletes the selected captures, or the one the keyboard is on. *Ask* in the
floating bar steers the map by a question with Ask's own matcher: what
answers stays lit, what only sits near it is half there, the rest steps
back. The question stays in the person's words, in the serif, over one
line of counts; *Gather as a group* puts the answers in a group named for
the question, carrying it as its note.

## Settings

![Settings](settings.png)

Settings is a page, not a dialog (`src/renderer/views/sheets.tsx`,
`settings.css`). The manner is Sublime's: calm, one column, nothing boxed.

- **Sections on the left, rows on the right.** Documenting, Capturing,
  Appearance, Intelligence, Archive, Account, About. The list follows the
  page as it scrolls, and a click goes there.
- **One thing to a row.** Its name and what it means on the left, its
  control on the right, a hairline under it. The three ways of documenting
  are rows with a mark on the one in use, as in the first run.
- **Kept as it is changed.** No Save, no Cancel. The top bar says so once.
- **It says where things stand.** Not signed in: *everything is on this
  computer, and nowhere else*. Signed in: that a private copy is kept in
  the account, that only the account can read it, how it stands, and a
  switch to stop. Where the archive is, and how much is in it. Which
  version.
- Signing in, and a project's sources, are still sheets: short, with an
  end. Signing in can open over Settings and close back onto it. A sheet
  leaves the way it came: it fades and settles for a moment, however it
  was closed.
- **Signing in asks for what a newcomer has**: a name, a handle, an email,
  a password. Which service it is sits under a quiet *Advanced*, and opens
  by itself only when there is no service, or the address is what failed.
- **What can't work here is said, not offered.** Where the app in front
  can't be known (Linux on Wayland, or with no `xprop` or `xdotool`), the
  first run and Settings say why in a sentence, show Quiet and Remind as
  unavailable, and say what still works. A key's row says how it is kept.

## The window's edge

Every page has one 64px bar across the top, and the window is dragged by
it (`src/renderer/chrome.css`, `src/main/main.ts`).

- **macOS** keeps its traffic lights, set into the left of the bar and
  centred in it. In full screen they are gone and the bar takes the space
  back. Settings is in the app menu on ⌘, and undo, redo and select all go
  through the Edit menu to the page, where they mean blocks outside a
  field and text inside one.
- **Windows and Linux** draw their caption buttons over the right of the
  bar, as tall as the bar. The page reads how wide they are and keeps
  clear by exactly that. They take the colour of the paper, and of the
  paper under a scrim when a sheet is up, so there is never a pale box in
  the corner.
- **A small window** keeps everything in the bar: the search gives way
  first, then the pill that opens the palette, then the pills tighten. The
  bars at the foot (selection, the map's tools, Ask) move clear of the
  dock rather than across it.

## What the keyboard and the eye are owed

- **One ring.** The deep green, on whatever the keyboard is on, following
  its shape. Nothing for the pointer. A block reached by Tab shows the
  same green ring the arrows leave, and Enter opens it.
- **A layer takes the keyboard and gives it back.** A sheet, a page over
  the window, a popover or a menu takes focus when it opens, keeps Tab
  inside, closes alone on Escape (the one on top, not everything), and
  hands focus back to what opened it (`src/renderer/dialog.ts`). In a
  menu or popover the arrows walk the rows.
- **Everything that can be clicked can be reached and has a name.** On the
  map that includes every capture: after the groups' names Tab walks them
  group by group, the map moves to the one it is on, Enter opens it,
  Space selects it.
- **Text meets WCAG AA** in both themes: 4.5:1, or 3:1 at display sizes.
  Quiet text is the lightest that still does. Red for deleting is a deeper
  red than the recording dot for the same reason.
- **Still when asked.** With reduced motion nothing animates, lifts or
  scrolls smoothly, and nothing waits on an animation to be seen. With
  more contrast asked for, hairlines and quiet text come up.
- `scripts/audit.cjs` walks the app and fails on any of these.

## When it is handled roughly

Found by using the app the way an impatient person would. Each is held
by a test (`test/hostile.test.ts`, and the "handled roughly" step in
`test/e2e.cjs`).

- **Any length of words stays in its place.** A title, a note, a room's
  name or a question of any length wraps inside its card, broken wherever
  it must be, or is cut to a few lines with the whole of it one click
  away. Nothing runs off the page or makes it scroll sideways.
- **A name is refused in words, where it is typed.** A project can't start
  with @ (that is where the rooms are kept) or be a word every object
  answers to. The first run, the switcher and the project's sheet say so
  beside the field or in the toast; the palette simply doesn't offer it.
  A name already taken is said to be taken.
- **Words that are no address are not kept as a link.** The field keeps
  what was typed and the toast says a note will take plain words.
- **What is on screen follows what happened to it.** A project renamed
  while open keeps its page; one deleted while open lands in the library;
  a sheet about a room goes with the room.
- **Capture mode opens once**, however often it is asked for. Backed out
  of from the window, the window comes back: it had only stepped aside.
- **A recording is not interrupted.** While one runs the island is its
  stop button: no card, toast or nudge takes its place, and asking for a
  capture ends the recording and keeps the film.
- **Words typed are kept.** A why half-written in the island when the next
  capture arrives stays with the capture it was about. Escape is how to
  say it isn't wanted.
- **Nothing public is left behind.** Closing a public room takes its page
  down first, and says so in the question; if that can't be done, the room
  stays.
- **If drawing the window fails, the window says so**: the sleeping ghost,
  one plain sentence, what went wrong in mono, and one button that opens
  it again. Never a blank window.

## Rewards, gently

![Your own page](profile.png)

Ghast is meant to be a place people come back to because they like being
there: a safe haven, a garden. So what it gives back is small, kept, and
can never be lost. The rules are in `src/core/rewards.ts` and
`src/core/avatar.ts`; the page is `src/renderer/views/profile.tsx`, and the
same profile is the web page at `/:handle` (`service/src/pages.ts`).

**What is never built here.** A streak that can break. A leaderboard, or
any figure set beside someone else's. A count of followers on a page. A row
of locked, greyed-out things still to earn. A notification, a badge on the
dock or a toast that exists to pull someone back. A sentence written for
the person: every word in italics is still theirs.

- **A page of one's own.** A ghost, a name and handle, a line in the
  person's own words (the serif italic, because they wrote it), where they
  are from and one link in mono, then the plain facts as a ruled row: blocks
  kept, whys written, rooms open, since when. Tabs under it: Rooms, Kept
  (what was kept from other people), and on one's own page Following and
  Followers, which nobody else is shown. It is reached from the me menu,
  the palette and People, and it is there with no account: the facts and
  the shelf are on this computer.
- **The ghost is the handle's.** Drawn from the handle and nothing else:
  one of twelve tints made only of the brand's colours (paper, ink, the
  rail, the two greens, the studio's quiet swatches), how the eyes are
  (open, to one side, smiling, a wink; never asleep), and one small mark
  cut out of the body like the eyes (a cheek dot, freckles, a star, a brow,
  a ring, a stitch), never where it would read as a mouth. The same handle
  draws the same ghost everywhere. Its colours are its own, so it is the
  same by day and by night.
- **It grows, quietly.** As the archive grows the ghost gets ground to
  stand on, then a seedling, a second, a taller stem, a flower, and a few
  lights in the air (at 1, 10, 50, 150, 400 and 1,000 blocks). Nothing says
  so and nothing is announced; it only ever grows.
- **What a page says about the archive is chosen.** Until its owner
  switches it on in *Edit profile*, a public page counts only what the
  public rooms themselves show, and says so in its labels (*Public blocks*,
  *With a why*). The facts and the keepsakes are two switches, both off, and
  each is for one account.
- **Keepsakes are firsts.** The first why, the first room opened, the first
  turning point, the first project told, the first room to hold blocks of
  two projects, the first year. Each is one small drawn object (ink
  hairlines on a 48 box and one touch of the highlighter:
  `src/core/keepsakeart.ts`) with its date and the block it came from; a
  click opens that block. A keepsake does not exist until it happens, and
  then it stays, whatever becomes of the block. With none there is no
  shelf. The shelf is the owner's alone unless they switch it on; shown, it
  carries the block's title and never its project.
- **A keepsake arrives without a sound.** No toast, no sparkle. The me
  menu's *Your page* row says *New on the shelf* until the page has been
  opened once.
- **Weeks tended** is how many weeks anything was kept in. It is a count,
  not a run: a month away changes nothing, it only ever goes up, and it is
  shown to nobody else.
- **Seasons.** When a month ends, and when a year does, the Library has a
  letter (Library, Seasons): the season's figures in one plain sentence,
  then the person's own whys, word for word in the serif, beside the
  pictures they were written on, turning points marked with the
  highlighter. Ghast's own words in it are counts and dates. No model is
  used and nothing is sent. *Frame for sharing* draws the letter as one page
  and opens it in the export studio, where it is exported or copied like
  any picture. The month still running has no letter, and none is ever sent
  to anyone.
- **A year ago today.** One card at the head of the look-back, for whoever
  comes to look: what was kept on this day a year ago (or two, or three),
  and a month ago while the archive is younger than a year. It has a way to
  put it away, and put away it stays away. It is not counted in the dock
  and is never a notification.
- **Connected, said once.** When someone connects one of your public
  blocks into a public room of their own, People says so the next time it
  is opened: who, which block, into which room, and a line in their words
  (the serif) if they wrote one on it. It is said once and there is no
  count, there or anywhere.

![A season's letter](letter.png)

## References

Patterns studied, not copied. No assets, text or code from these are used.

- Sublime: editorial warmth, the serif set large, pictures as objects,
  collectible cards, generous space.
- Luma: a cover for everything with its colour drawn from its pictures,
  glossy layered cards, small delights, an event card worth sharing.
- Gamma: mesh colour that feels premium, themes, a rich type pairing,
  motion with a purpose.

- Phantom (via Mobbin): the position, a ghost as the whole brand, restraint.
- Ramp (via Mobbin): warm neutrals, near-black, hairline rules, figures set
  plainly, one bright accent kept for the main action.
- Duolingo (via Mobbin): a character with moods, one question at a time, a
  small celebration at the end.
- Raindrop and Dia: a command palette as the fast way to everything. Worked
  from what is publicly known of them; their sites were not studied for this.
- Dia, The Browser Company: an onboarding that is unhurried, full-window and
  done by doing. Worked from what is publicly known of it; Mobbin had no
  flows for it when this was built.
- A trading app's profile page, shown by the owner: an avatar, a name and
  handle, a row of facts, tabs. Only that arrangement was taken. Its
  figures (followers, rank, returns) are exactly what this page leaves out.

Green rather than Phantom's lavender or Ramp's yellow: the garden is the
signature, and every other colour belongs to someone's work. A note on the name:
"Ghast" is also a creature in Minecraft. This ghost is its own drawing, but
check the name before shipping commercially.
