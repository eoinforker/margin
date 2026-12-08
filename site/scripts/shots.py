"""Crops and exports what shots.cjs and film.cjs captured into public/shots.
Nothing is redrawn: whole windows are scaled, crops are cut out of them.

    python3 scripts/shots.py <shots dir> <film dir light> <film dir dark>     (from site/)

Needs Pillow."""
import sys
from pathlib import Path
from PIL import Image

shots, films = Path(sys.argv[1]), {'light': Path(sys.argv[2]), 'dark': Path(sys.argv[3])}
site = Path(__file__).resolve().parent.parent
out = site / 'public' / 'shots'; out.mkdir(parents=True, exist_ok=True)
demo = site.parent / 'Resources' / 'Demo' / 'images'

def save(im, name, width=None, q=82):
    if width and im.width > width: im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(out / f'{name}.webp', quality=q, method=6); print(name, im.size, (out / f'{name}.webp').stat().st_size)

for scheme in ('light', 'dark'):
    # Whole windows, a little over life size so they stay sharp on a dense screen.
    for name in ('evolution', 'themes', 'lookback', 'block', 'room', 'library', 'web-room', 'web-gone'):
        save(Image.open(shots / f'{name}-{scheme}.png').convert('RGB'), f'{name}-{scheme}', 2040)
    f = films[scheme]
    # Capture mode with the selection drawn, whole; and where the block landed, cut to the same shape (16:10).
    save(Image.open(f / 'overlay.png').convert('RGB'), f'select-{scheme}', 1280)
    save(Image.open(f / 'landed.png').convert('RGB').crop((2 * 36, 2 * 296, 2 * 676, 2 * 696)), f'landed-{scheme}', 1280)
# Tell, cut to what it says about agents. That part of the page is night in both themes, so only the night one.
save(Image.open(shots / 'tell-dark.png').convert('RGB').crop((2 * 292, 2 * 112, 2 * 1348, 2 * 640)), 'agent', 1800)
# The island is dark in both themes, and see-through round its edge.
save(Image.open(films['light'] / 'island.png'), 'island', q=90)
# The example project's own pictures, small, for the blocks the page can move about.
for name in ('brand-hero', 'deck-agenda', 'deck-title', 'problem-slide', 'ref-type', 'how-might-we'):
    save(Image.open(demo / f'{name}.jpg').convert('RGB'), f'ex-{name}', 640, 80)
