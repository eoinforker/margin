// Ghast, the website. Small and dependency-free. In order: which computer
// you are on, whether there is a release, the tabs, the ghost's eyes, the
// things you can pick up, the film, the
// toy, the switch, and two small secrets. Everything here is decoration over a page that reads
// without it, and all of the movement stops for people who ask for less.
(function () {
  var doc = document, root = doc.documentElement, win = window;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (sel, el) { return (el || doc).querySelector(sel); };
  var each = function (sel, fn, el) { Array.prototype.forEach.call((el || doc).querySelectorAll(sel), fn); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  // Which computer. Phones get told Ghast is a desktop app, not a dead button.
  var ua = navigator.userAgent, plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  var os = /iPhone|iPad|iPod|Android/i.test(ua) || (/Mac/i.test(plat) && navigator.maxTouchPoints > 1) ? 'phone'
    : /Win/i.test(plat) ? 'win' : /Mac/i.test(plat) ? 'mac' : /Linux|X11|CrOS/i.test(plat + ua) ? 'linux' : '';
  if (os) root.setAttribute('data-os', os);
  var names = { mac: 'Mac', win: 'Windows', linux: 'Linux' };
  each('.get[data-os="' + os + '"]', function (el) { el.classList.add('on'); });
  // "Download" is only said once there is something to download: the page was built knowing of a release, or has found one.
  var released = function () {
    root.setAttribute('data-released', '');
    each('[data-unreleased]', function (el) { el.hidden = true; });
    each('[data-when-released]', function (el) { el.hidden = false; });
    each('[data-get]', function (el) { el.textContent = names[os] ? 'Download for ' + names[os] : 'Download Ghast'; });
  };
  if (root.hasAttribute('data-released')) released();
  // The double tap is Ctrl away from a Mac.
  if (os === 'win' || os === 'linux') {
    each('[data-key]', function (el) { el.textContent = 'Ctrl'; el.classList.add('word'); });
    each('[data-key-name]', function (el) { el.textContent = 'Ctrl'; });
  }
  // Where you are, in the nav.
  each('.links a', function (a) { if (a.getAttribute('href') === location.pathname) a.setAttribute('aria-current', 'page'); });

  // The newest release: each file's name becomes a button that fetches it.
  // Until a published release carries Ghast's files, the page goes on saying
  // that nothing has been released, which is how it was written.
  // (The list is asked for, not "latest", which answers 404 while there is none.)
  var rel = $('[data-release]'), KEY = 'ghast-release', kept = null;
  var mine = function (x) { return /^Ghast[-_.]/i.test(x.name); };
  var point = function (r) {
    if (!r) return;
    released();
    each('[data-asset]', function (el) {
      var want = new RegExp(el.getAttribute('data-asset'), 'i');
      var hit = r.assets.filter(function (x) { return mine(x) && want.test(x.name); })[0];
      if (!hit) return;
      var a = el;
      if (el.tagName !== 'A') { a = doc.createElement('a'); a.className = 'pill big'; a.textContent = el.textContent; a.setAttribute('data-asset', el.getAttribute('data-asset')); el.parentNode.replaceChild(a, el); }
      a.href = hit.url;
    });
    if (rel) rel.textContent = 'Version ' + String(r.tag).replace(/^v/, '') + ' · ' + new Date(r.at).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' });
  };
  // Asked on the download page only, once an hour at most, and remembered for the visit, so the other pages can say it too.
  try { kept = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) {}
  if (kept && Date.now() - kept.t < 36e5) point(kept.r);
  else if (rel && win.fetch) fetch('https://api.github.com/repos/' + rel.getAttribute('data-release') + '/releases?per_page=10', { headers: { Accept: 'application/vnd.github+json' } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (list) {
      if (!list) return;
      var r = list.filter(function (x) { return !x.draft && !x.prerelease && (x.assets || []).some(mine); })[0];
      r = r ? { tag: r.tag_name, at: r.published_at, assets: r.assets.map(function (x) { return { name: x.name, url: x.browser_download_url }; }) } : null;
      try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), r: r })); } catch (e) {}
      point(r);
    })
    .catch(function () {});

  // Tabs: the app's own pills, one view at a time.
  each('[role="tablist"]', function (list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    var show = function (tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
        doc.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) tab.focus();
    };
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(t); });
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { e.preventDefault(); show(tabs[(i + d + tabs.length) % tabs.length], true); }
      });
    });
    show(tabs[0]);
  });

  // The ghost. Its eyes are its whole vocabulary: they follow the pointer,
  // glance the way the page is moving, and change with its mood.
  var MOODS = ['happy', 'curious', 'proud', 'sleepy', 'wink'];
  var wear = function (g, m) { MOODS.forEach(function (x) { g.classList.toggle(x, x === m); }); };
  var mood = function (g, m, ms) {
    if (!g) return;
    if (!g.base) g.base = MOODS.filter(function (x) { return g.classList.contains(x); })[0] || 'happy';
    clearTimeout(g.moodT); wear(g, m);
    if (ms) g.moodT = setTimeout(function () { wear(g, g.base); look(); }, ms); else g.base = m;
  };
  var act = function (g, cls) { g.classList.remove(cls); void g.getBoundingClientRect(); g.classList.add(cls); };
  var px = -1, py = -1, glance = 0, glanceT;
  var look = function () {
    each('.ghost.happy, .ghost.curious', function (g) {
      var eyes = $('.g-look', g), r = g.getBoundingClientRect();
      if (!eyes || r.bottom < 0 || r.top > win.innerHeight || !r.width) return;
      var dx = 0, dy = glance * 4;
      if (px >= 0) {
        var x = px - (r.left + r.width / 2), y = py - (r.top + r.height * .44), d = Math.sqrt(x * x + y * y) || 1;
        var reach = Math.min(1, d / 160);
        dx = x / d * 7.5 * reach; dy = clamp(y / d * 5.5 * reach + glance * 3, -6, 6.5);
      }
      eyes.style.transform = 'translate(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px)';
    });
  };

  // Poke it. It hops and winks; the fifth time there is paper.
  var pokes = 0;
  var confetti = function (x, y) {
    var box = doc.createElement('div'), colours = ['#3ddba4', '#ffe270', 'var(--ink)'];
    box.className = 'confetti'; box.setAttribute('aria-hidden', 'true'); box.style.left = x + 'px'; box.style.top = y + 'px';
    for (var i = 0; i < 18; i++) {
      var p = doc.createElement('i');
      p.style.background = colours[i % 3];
      p.style.animationDelay = (i % 5) * .04 + 's';
      p.style.setProperty('--x', ((i * 53) % 320) - 160 + 'px');
      p.style.setProperty('--y', -70 - ((i * 37) % 150) + 'px');
      p.style.setProperty('--r', (i * 97) % 360 + 'deg');
      box.appendChild(p);
    }
    doc.body.appendChild(box);
    setTimeout(function () { box.remove(); }, 1500);
  };
  each('[data-poke]', function (el) {
    el.addEventListener('click', function (e) {
      var g = $('.ghost', el), r = g.getBoundingClientRect();
      if (el.tagName !== 'BUTTON') e.preventDefault();
      pokes++;
      if (still) { mood(g, 'wink', 700); return; }
      act(g, 'hop');
      if (pokes % 5 === 0) { mood(g, 'proud', 1600); confetti(r.left + r.width / 2, r.top + r.height * .3); }
      else mood(g, 'wink', 650);
    });
  });

  // Say boo. (Type it anywhere that is not a text box.)
  var typed = '';
  doc.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName) || e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-3);
    if (typed === 'boo') boo();
  });
  var boo = function () {
    typed = '';
    each('.ghost.happy, .ghost.curious', function (g) { if (!still) act(g, 'spooked'); mood(g, 'proud', 1800); });
    if (still || $('.boo')) return;
    var g = $('.ghost'); if (!g) return;
    var fly = g.cloneNode(true);
    fly.setAttribute('class', 'ghost wink boo'); fly.setAttribute('width', 170); fly.setAttribute('height', 170);
    doc.body.appendChild(fly);
    setTimeout(function () { fly.remove(); }, 2700);
  };

  // Things in the night you can pick up and put somewhere else.
  var sky = $('.sky');
  var drag = function (el, done) {
    var sx, sy, ox, oy;
    el.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      sx = e.clientX; sy = e.clientY;
      ox = parseFloat(el.style.getPropertyValue('--tx')) || 0; oy = parseFloat(el.style.getPropertyValue('--ty')) || 0;
      el.setPointerCapture(e.pointerId); el.classList.add('held');
    });
    el.addEventListener('pointermove', function (e) {
      if (!el.classList.contains('held')) return;
      el.style.setProperty('--tx', ox + e.clientX - sx + 'px'); el.style.setProperty('--ty', oy + e.clientY - sy + 'px');
      if (done) done();
    });
    var up = function () { el.classList.remove('held'); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  };
  each('.fl', function (el) { el.style.setProperty('--k', el.getAttribute('data-depth') || 1); drag(el); });

  // The film. Without this script it is a still with the browser's own controls.
  // With it, it plays while it is on screen and stops when it is not; one button
  // pauses it. For people who ask for less motion it waits to be asked.
  each('[data-film]', function (film) {
    var btn = $('[data-film-btn]', film), want = !still, seen = false;
    var vid = function () { var v = film.querySelectorAll('video'); return v[1] && getComputedStyle(v[0]).display === 'none' ? v[1] : v[0]; };
    var label = function () { btn.textContent = vid().paused ? (still && !vid().currentTime ? 'Play the film' : 'Play') : 'Pause'; };
    var sync = function () {
      each('video', function (v) { if (v !== vid() && !v.paused) v.pause(); }, film);
      var v = vid();
      if (want && seen) { var p = v.play(); if (p && p.catch) p.catch(function () { want = false; label(); }); } else v.pause();
    };
    each('video', function (v) { v.removeAttribute('controls'); v.addEventListener('play', label); v.addEventListener('pause', label); }, film);
    btn.hidden = false; label();
    btn.addEventListener('click', function () { want = vid().paused; seen = seen || want; sync(); });
    if ('IntersectionObserver' in win) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; sync(); }, { threshold: .35 }).observe(film);
    else { seen = true; sync(); }
    var dark = matchMedia('(prefers-color-scheme: dark)');
    if (dark.addEventListener) dark.addEventListener('change', function () { sync(); label(); });
  });

  // Scroll. One pass per frame: the ghost ducks behind the film as the hero leaves, and glances the way the page moves.
  var peek = $('.peek'), hero = $('[data-hero]'), lastY = win.scrollY, ticking = false;
  var frame = function () {
    ticking = false;
    var vh = win.innerHeight, y = win.scrollY;
    if (hero && !still) {
      var hr = hero.getBoundingClientRect();
      if (hr.bottom > 0) {
        if (sky) sky.style.setProperty('--sy', (y * .16).toFixed(1) + 'px');
        if (peek) peek.style.setProperty('--duck', clamp((y - vh * .12) / (vh * .7), 0, 1) * 62 + '%');
      }
    }
    if (y !== lastY && !still) {
      glance = y > lastY ? 1 : -1; lastY = y;
      clearTimeout(glanceT); glanceT = setTimeout(function () { glance = 0; look(); }, 260);
    }
    look();
  };
  var tick = function () { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  win.addEventListener('scroll', tick, { passive: true });
  win.addEventListener('resize', tick);
  if (!still) win.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    px = e.clientX; py = e.clientY;
    if (sky && win.scrollY < win.innerHeight) {
      sky.style.setProperty('--mx', ((px / win.innerWidth - .5) * -26).toFixed(1) + 'px');
      sky.style.setProperty('--my', ((py / win.innerHeight - .5) * -20).toFixed(1) + 'px');
    }
    tick();
  }, { passive: true });
  frame();

  // The toy: type a why, press return, and it is a block. Nothing is sent.
  // The pictures are the example project's own.
  var toy = $('[data-toy]');
  if (toy) {
    var grid = $('[data-toy-grid]'), input = toy.elements.why, note = $('[data-toy-note]'), tg = $('[data-toy-ghost] .ghost'), art = $('[data-toy-art]');
    var things = [['deck-title', 'Title'], ['problem-slide', 'Problem'], ['ref-type', 'Reference'], ['how-might-we', 'How might we'], ['deck-agenda', 'Agenda'], ['brand-hero', 'Hero']], n = 0;
    var src = function (name) { return '/shots/ex-' + name + '.webp'; };
    var says = ['Kept. That line is yours; Ghast would never have written it.', 'Kept, in the order you made it.', 'Kept. Six months from now you will be glad of that sentence.', 'Kept. No streak was counted.'];
    toy.addEventListener('submit', function (e) {
      e.preventDefault();
      var why = input.value.trim().slice(0, 90), thing = things[n % things.length];
      if (!why) { note.textContent = 'In the app, esc keeps the capture without a line. Here, give it one.'; input.focus(); return; }
      if (/^boo!?$/i.test(why)) boo();
      var fig = doc.createElement('figure'), img = doc.createElement('img'), cap = doc.createElement('figcaption'), b = doc.createElement('b'), i = doc.createElement('i');
      fig.className = 'blk mine fresh'; img.src = src(thing[0]); img.alt = ''; fig.appendChild(img);
      b.textContent = thing[1]; i.textContent = why; cap.appendChild(b); cap.appendChild(i); fig.appendChild(cap);
      grid.insertBefore(fig, grid.firstChild);
      while (grid.children.length > 6) grid.removeChild(grid.lastChild);
      note.textContent = says[n % says.length] + ' It stays on this page; nothing was sent.';
      n++; input.value = '';
      var next = things[n % things.length];
      art.src = src(next[0]); $('[data-toy-title]').textContent = next[1];
      [tg, $('.toy-watch .ghost')].forEach(function (g) { mood(g, 'wink', 900); if (!still) act(g, 'hop'); });
    });
  }

  // The switch: a room is public only while it is on.
  each('[data-pub]', function (pub) {
    var sw = $('[data-pub-switch]', pub), label = $('[data-pub-label]', pub), state = $('[data-pub-state]', pub);
    sw.addEventListener('click', function () {
      var on = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', on); label.textContent = on ? 'Public' : 'Private';
      state.textContent = on ? 'Anyone with the address can read this room.' : 'Only you can see this room. Nothing is kept at the address.';
      if (on) pub.setAttribute('data-on', ''); else pub.removeAttribute('data-on');
    });
  });

  // On the page that is not there, the ghost is asleep until you wake it.
  each('[data-wake]', function (b) {
    b.addEventListener('click', function () {
      var g = $('.ghost', b), asleep = g.classList.contains('sleepy');
      mood(g, asleep ? 'happy' : 'sleepy'); if (asleep && !still) act(g, 'hop');
      b.setAttribute('aria-label', asleep ? 'The ghost is awake. Let it sleep.' : 'The ghost is asleep. Wake it.');
      look();
    });
  });

  // Things arrive once, as they come into view.
  var seen = function (el) { el.classList.add('in'); };
  each('main .say', function (h) { h.classList.add('rise'); });
  if ('IntersectionObserver' in win) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { seen(e.target); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    each('.rise', function (el) { io.observe(el); });
  } else each('.rise', seen);
})();
