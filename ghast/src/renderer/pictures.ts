// A picture while it loads (GAPS-APP gap 10, MOTION.md 3.12). Until its file arrives a picture is a grey mat at its
// own shape (the grid gives it the shape from the capture's width and height); once it has been seen here before, the
// mat carries a small soft version of it, so the work is recognisable before it is sharp, as on Are.na.
// The small version is made in this window from the picture itself, 12 pixels across drawn up to 48 (the drawing up is
// what softens it: no blur filter, nothing sent anywhere), and kept in this browser's storage under ghast., which signing
// out clears with everything else of the account. A picture that is already here (a file of this computer, a picture
// just added in this browser) is drawn at once and needs none.

const KEY = 'ghast.tiny.';
const most = 1200;

/** The address a small version is kept under: a file of the archive, never a picture held only in this tab. */
export function tinyKey(src: string): string | null {
  if (!src || /^(blob|data):/.test(src)) return null;
  try { const u = new URL(src, 'http://x/'); return KEY + (u.protocol === 'http:' && u.host === 'x' ? '' : u.protocol) + u.pathname; } catch { return null; }
}

function recall(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; } }
function keep(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Full: the oldest small versions go to make room. They are only ever a nicety.
    try { const old = Object.keys(localStorage).filter(k => k.startsWith(KEY)).slice(0, 200); old.forEach(k => localStorage.removeItem(k)); localStorage.setItem(key, value); } catch { /* none kept */ }
  }
}

/** Draws a loaded picture small and then up again, which leaves it soft. */
export function tinyOf(img: HTMLImageElement): string | null {
  const w = img.naturalWidth, h = img.naturalHeight;
  if (!w || !h || typeof document === 'undefined') return null;
  const small = document.createElement('canvas'), big = document.createElement('canvas');
  small.width = 12; small.height = Math.max(1, Math.round(12 * h / w));
  big.width = 48; big.height = Math.max(1, Math.round(48 * h / w));
  const a = small.getContext('2d'), b = big.getContext('2d');
  if (!a || !b) return null;
  try {
    a.imageSmoothingQuality = 'high'; a.drawImage(img, 0, 0, small.width, small.height);
    b.imageSmoothingQuality = 'high'; b.drawImage(small, 0, 0, big.width, big.height);
    return big.toDataURL('image/jpeg', 0.6);
  } catch { return null; }
}

function waiting(img: HTMLImageElement) {
  if (img.complete && img.naturalWidth) return;
  img.dataset.wait = '';
  const key = tinyKey(img.getAttribute('src') ?? ''), tiny = key && recall(key);
  if (tiny) img.style.backgroundImage = `url("${tiny}")`;
}
function arrived(img: HTMLImageElement) {
  if (!('wait' in img.dataset)) return;
  delete img.dataset.wait; img.style.backgroundImage = '';
  const key = tinyKey(img.getAttribute('src') ?? '');
  if (!key || recall(key) || !document.querySelector('.app')) return;
  if (Object.keys(localStorage).length > most + 50) return;
  const tiny = tinyOf(img);
  if (tiny) keep(key, tiny);
}

let installed = false;
export function installPictures() {
  if (installed || typeof document === 'undefined' || typeof MutationObserver !== 'function') return;
  installed = true;
  const look = (n: Node) => { if (n instanceof HTMLImageElement) waiting(n); else if (n instanceof Element) n.querySelectorAll('img').forEach(waiting); };
  new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'attributes' && m.target instanceof HTMLImageElement) waiting(m.target);
      else m.addedNodes.forEach(look);
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  document.addEventListener('load', e => { if (e.target instanceof HTMLImageElement) arrived(e.target); }, true);
  document.addEventListener('error', e => { if (e.target instanceof HTMLImageElement) { delete e.target.dataset.wait; e.target.style.backgroundImage = ''; } }, true);
  look(document.body);
}
