# Ghast, the brand

**Ghast is to design what Phantom is to finance:** the friendly, trusted
companion in a field whose tools feel like work. It looks after something
valuable (your process), stays out of the way, and never makes you feel
you're doing it wrong.

What that means in practice:

- **Calm before cute.** One ghost, one accent, lots of quiet space. The
  product is a serious tool with a friendly face, not a game.
- **Plain, confident headlines.** "Your design process, kept for you."
  The second half of a headline is the quieter half.
- **Trust.** Everything stays on your computer. Ghast asks; it never writes
  your reasons. No streaks, no scores, no guilt.

## The ghost

One shape and two eyes, drawn in code (`Ghost` in `src/renderer/parts.tsx`),
so it is identical in the icon, tray, sidebar, island and empty states. It
can sit inside a headline in place of a word space.

| Eyes | Meaning |
|---|---|
| open | hello, at rest |
| looking aside | asking you something |
| arcs | all caught up |
| closed | nothing here yet, quiet |
| wide | reserved for big moments |

## Colour

One accent, set by two tokens in `src/renderer/styles.css`: `--ghost` and
`--on-ghost` (the text that sits on it). Change those and the brand follows.

| | Light | Dark |
|---|---|---|
| Paper | `#fbfaf6` | `#0e0e0f` |
| Raised | `#f0eee7` | `#1a1a1c` |
| Ink | `#1c1c1e` | `#f4f4f1` |
| Ghost (accent) | `#cdf264` | `#d2f56b` |
| On ghost | `#1a2200` | `#1a2200` |

The accent is for the ghost, the one primary action on a screen, and what is
marked. Everything else is paper and ink, because your captures bring the
colour. The island and capture mode are near-black in both themes.

**Why lime and not purple.** Phantom is a purple ghost. A purple ghost for
Ghast would read as Phantom's, so the position is borrowed and the identity
is not: a different colour, an upright ghost with a scalloped hem, and
different typefaces.

## Shape and type

- **Bricolage Grotesque** for headlines, **Figtree** for everything else;
  your own words in Figtree italic.
- **Pills.** Buttons, tabs, chips and search are fully rounded and flat.
- **Filled, not outlined.** Surfaces are soft fills with 18–28px corners.
- **Captures stay square.** Anything you made keeps its corners and is never
  restyled.

## References

Patterns studied, not copied. No assets from these are used.

- Phantom (iOS and site, via Mobbin): the register. A near-black app with one
  soft accent, pill buttons with dark text on the accent, filled cards,
  large medium-weight headlines with one quieter phrase, the mascot set
  inside a headline, a glow of the accent rising from the edge of the page.
- Duolingo (via Mobbin): the mascot asking one question at a time from a
  speech bubble, and a thin progress bar while you answer.
- Gamma (via Mobbin): floating rounded tool panels over the work.

A note on the name: "Ghast" is also a creature in Minecraft. This ghost is
its own drawing, but check the name before shipping commercially.
