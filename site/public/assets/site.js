// Ghast, the website. Small and dependency-free. In order: which computer
// you are on, whether there is a release, the tabs, the ghost, the things in
// the night you can throw, the film, the scroll (one engine for every scene),
// the demo, the example project's timeline, the lens, the switch, the
// questions, the footer, and two small secrets.
// Everything here is decoration over a page that reads without it. Movement
// is switched on with html.motion, and never for people who ask for less.
(function () {
  var doc = document, root = doc.documentElement, win = window;
  var calm = win.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var still = calm.matches;
  var $ = function (sel, el) { return (el || doc).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(sel)); };
  var each = function (sel, fn, el) { $$(sel, el).forEach(fn); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lin = function (v, a, b) { return clamp((v - a) / (b - a), 0, 1); };
  var ss = function (v, a, b) { var t = lin(v, a, b); return t * t * (3 - 2 * t); };
  var now = function () { return win.performance && performance.now ? performance.now() : Date.now(); };
  var raf = win.requestAnimationFrame || function (f) { return setTimeout(function () { f(now()); }, 16); };
  var setMotion = function () { root.classList.toggle('motion', !still); };
  setMotion();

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

  // Tabs: the app's own pills, one view at a time. In the deck of a project's
  // views the others stay drawn behind the chosen one, out of reach of the
  // keyboard and of screen readers; elsewhere they are simply hidden.
  var tabsets = [];
  each('[role="tablist"]', function (list) {
    var tabs = $$('[role="tab"]', list);
    var panel = function (t) { return doc.getElementById(t.getAttribute('aria-controls')); };
    var deck = panel(tabs[0]).parentNode.classList.contains('deck');
    var show = function (tab, focus) {
      var at = tabs.indexOf(tab);
      tabs.forEach(function (t, i) {
        var on = t === tab, p = panel(t);
        t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
        if (deck) {
          p.classList.toggle('front', on);
          p.style.setProperty('--r', (i - at + tabs.length) % tabs.length);
          if (on) { p.removeAttribute('aria-hidden'); p.inert = false; } else { p.setAttribute('aria-hidden', 'true'); p.inert = true; }
        } else p.hidden = !on;
      });
      if (focus) tab.focus();
      measureSoon();
    };
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(t); });
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); show(tabs[e.key === 'Home' ? 0 : tabs.length - 1], true); }
        if (d) { e.preventDefault(); show(tabs[(i + d + tabs.length) % tabs.length], true); }
      });
      // A window at the back of the deck comes forward when it is clicked.
      if (deck) $('.frame', panel(t)).addEventListener('click', function () { if (!panel(t).classList.contains('front')) show(t); });
    });
    tabsets.push({ tabs: tabs, panel: panel, show: show });
    show(tabs[0]);
  });
  // An address that points inside a tab that is not showing shows that tab.
  var reveal = function () {
    var id = location.hash.slice(1), el = id && doc.getElementById(id);
    if (!el) return;
    tabsets.forEach(function (s) { s.tabs.forEach(function (t) { if (s.panel(t).contains(el) && s.panel(t) !== el) s.show(t); }); });
  };
  win.addEventListener('hashchange', reveal); reveal();

  // The ghost. Its eyes are its whole vocabulary: they follow the pointer, or
  // whatever it has been told to watch, glance the way the page is moving, and
  // change with its mood.
  var MOODS = ['happy', 'curious', 'proud', 'sleepy', 'wink'];
  var wear = function (g, m) { MOODS.forEach(function (x) { g.classList.toggle(x, x === m); }); };
  var mood = function (g, m, ms) {
    if (!g) return;
    if (!g.base) g.base = MOODS.filter(function (x) { return g.classList.contains(x); })[0] || 'happy';
    clearTimeout(g.moodT); wear(g, m);
    if (ms) g.moodT = setTimeout(function () { wear(g, g.base); look(); }, ms); else g.base = m;
  };
  var act = function (g, cls) { if (!g || still) return; g.classList.remove(cls); void g.getBoundingClientRect(); g.classList.add(cls); };
  var px = -1, py = -1, glance = 0, glanceT, held = null;
  var centre = function (el) { var r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  var look = function () {
    each('.ghost.happy, .ghost.curious', function (g) {
      var eyes = $('.g-look', g), r = g.getBoundingClientRect();
      if (!eyes || r.bottom < 0 || r.top > win.innerHeight || !r.width) return;
      var at = g.watch ? g.watch() : held ? centre(held.el) : px >= 0 ? [px, py] : null;
      var dx = 0, dy = glance * 4;
      if (at) {
        var x = at[0] - (r.left + r.width / 2), y = at[1] - (r.top + r.height * .44), d = Math.sqrt(x * x + y * y) || 1;
        var reach = Math.min(1, d / 160);
        dx = x / d * 7.5 * reach; dy = clamp(y / d * 5.5 * reach + glance * 3, -6, 6.5);
      }
      eyes.style.transform = 'translate(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px)';
    });
  };

  // Poke it. It hops and winks; the fifth time there is paper.
  var pokes = 0;
  var confetti = function (x, y) {
    var box = doc.createElement('div'), colours = ['#3ddba4', '#ffe270', '#ff8a5b', '#60a5fa', '#c084fc', '#fb7185'];
    box.className = 'confetti'; box.setAttribute('aria-hidden', 'true'); box.style.left = x + 'px'; box.style.top = y + 'px';
    for (var i = 0; i < 18; i++) {
      var p = doc.createElement('i');
      p.style.background = colours[i % colours.length];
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
    if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName) || !e.key || e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-3);
    if (typed === 'boo') boo();
  });
  var boo = function () {
    typed = '';
    each('.ghost.happy, .ghost.curious, .ghost.sleepy', function (g) { act(g, 'spooked'); mood(g, 'proud', 1800); });
    if (still || $('.boo')) return;
    var g = $('.ghost'); if (!g) return;
    var fly = g.cloneNode(true);
    fly.setAttribute('class', 'ghost wink boo'); fly.setAttribute('width', 170); fly.setAttribute('height', 170);
    doc.body.appendChild(fly);
    setTimeout(function () { fly.remove(); }, 2700);
  };

  // ---------------------------------------------------------------- The night
  // Things you can pick up and throw. They keep going a little when let go,
  // and come off the walls of the room. Each sits at its own depth, so the
  // pointer and the scroll move the near ones more than the far ones.
  var hero = $('[data-hero]'), peek = $('.peek'), peekG = peek && $('.ghost', peek);
  var objs = [], mx = 0, my = 0, tmx = 0, tmy = 0;
  each('[data-fl]', function (el) {
    var o = { el: el, k: parseFloat(el.getAttribute('data-depth')) || 1, x: 0, y: 0, vx: 0, vy: 0, rx: 0, ry: 0, hist: [] };
    objs.push(o);
    var sx, sy, ox, oy;
    el.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      e.preventDefault();
      held = o; o.vx = o.vy = 0;
      sx = e.clientX; sy = e.clientY; ox = o.x; oy = o.y; o.hist = [[now(), e.clientX, e.clientY]];
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      el.classList.add('held');
      mood(peekG, 'curious');
      wake();
    });
    el.addEventListener('pointermove', function (e) {
      if (held !== o) return;
      var b = bounds(o);
      // Past a wall it gives, like something held against it.
      var rub = function (v, a, z) { return v < a ? a - Math.sqrt(a - v) * 3 : v > z ? z + Math.sqrt(v - z) * 3 : v; };
      o.x = rub(ox + e.clientX - sx, b[0], b[1]); o.y = rub(oy + e.clientY - sy, b[2], b[3]);
      o.hist.push([now(), e.clientX, e.clientY]);
      while (o.hist.length > 2 && o.hist[0][0] < now() - 90) o.hist.shift();
      if (!still) { var h = o.hist, a = h[0], z = h[h.length - 1], dt = Math.max(16, z[0] - a[0]); o.ry = clamp((z[1] - a[1]) / dt * 14, -22, 22); o.rx = clamp(-(z[2] - a[2]) / dt * 14, -22, 22); }
      wake();
    });
    var up = function () {
      if (held !== o) return;
      held = null; el.classList.remove('held');
      var h = o.hist, a = h[0], z = h[h.length - 1], dt = z[0] - a[0];
      if (!still && dt > 0 && now() - z[0] < 80) { o.vx = (z[1] - a[1]) / dt; o.vy = (z[2] - a[2]) / dt; }
      var speed = Math.sqrt(o.vx * o.vx + o.vy * o.vy);
      if (speed > 1.6) { act(peekG, 'hop'); mood(peekG, 'proud', 900); } else mood(peekG, 'happy');
      wake();
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
  });
  // Where each can go: anywhere in the room, never out of it.
  var bounds = function (o) {
    var W = hero.clientWidth, H = hero.clientHeight, el = o.el, l = el.offsetLeft, t = el.offsetTop;
    return [6 - l, W - l - el.offsetWidth - 6, 6 - t, H - t - el.offsetHeight - 6];
  };
  var stepNight = function (dt) {
    var moving = false, f = Math.pow(.935, dt / 16.67);
    mx += (tmx - mx) * (1 - Math.pow(.88, dt / 16.67)); my += (tmy - my) * (1 - Math.pow(.88, dt / 16.67));
    if (Math.abs(tmx - mx) + Math.abs(tmy - my) > .05) moving = true;
    var sy = still ? 0 : Math.min(win.pageYOffset, win.innerHeight * 1.2) * .14;
    objs.forEach(function (o) {
      if (held !== o) {
        if (Math.abs(o.vx) + Math.abs(o.vy) > .005) {
          var b = bounds(o);
          o.x += o.vx * dt; o.y += o.vy * dt; o.vx *= f; o.vy *= f;
          if (o.x < b[0]) { o.x = b[0]; o.vx = Math.abs(o.vx) * .55; } else if (o.x > b[1]) { o.x = b[1]; o.vx = -Math.abs(o.vx) * .55; }
          if (o.y < b[2]) { o.y = b[2]; o.vy = Math.abs(o.vy) * .55; } else if (o.y > b[3]) { o.y = b[3]; o.vy = -Math.abs(o.vy) * .55; }
          o.ry = clamp(o.vx * 14, -22, 22); o.rx = clamp(-o.vy * 14, -22, 22);
          moving = true;
        } else {
          // Let go past a wall, it settles back inside.
          var c = bounds(o), nx = clamp(o.x, c[0], c[1]), ny = clamp(o.y, c[2], c[3]);
          if (nx !== o.x || ny !== o.y) { o.x += (nx - o.x) * .25; o.y += (ny - o.y) * .25; moving = Math.abs(nx - o.x) + Math.abs(ny - o.y) > .3; if (!moving) { o.x = nx; o.y = ny; } }
          o.vx = o.vy = 0;
          o.rx *= .85; o.ry *= .85; if (Math.abs(o.rx) + Math.abs(o.ry) > .05) moving = true; else o.rx = o.ry = 0;
        }
      } else moving = true;
      var tx = o.x + mx * o.k, ty = o.y + my * o.k - sy * o.k;
      o.el.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0) rotateX(' + o.rx.toFixed(1) + 'deg) rotateY(' + o.ry.toFixed(1) + 'deg)';
    });
    return moving;
  };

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

  // ---------------------------------------------------------------- The scroll
  // One engine. Each scene gets its progress as numbers between 0 and 1,
  // eased towards where the scroll is so it glides rather than steps:
  //   film     --p, from the film entering to it standing up
  //   pin      --p across the time the stage is held, and the capture's parts
  //   through  --p from entering to leaving, --in as it arrives
  //   enter    --in as it arrives
  // and every .lift gets --e as it comes up the screen. This works the same in
  // every browser; CSS scroll timelines would only do part of it, in some.
  var pinMQ = win.matchMedia ? matchMedia('(min-width: 900px) and (min-height: 600px)') : { matches: true };
  var scenes = [], lifts = [];
  var top = function (el) { var t = 0; while (el) { t += el.offsetTop; el = el.offsetParent; } return t; };
  var cap = $('#capture'), capSteps = cap ? $$('.step', cap) : [];
  each('[data-scene]', function (el) { scenes.push({ el: el, mode: el.getAttribute('data-scene'), v: {}, cur: {} }); });
  var liftable = function () {
    var list = $$('main .say, main .note, .cols > div, .tl, .smallprint, .faq-list, .toy-say, .toy-right').filter(function (el) { return !el.closest('.cap-pin') && !el.closest('.hero'); });
    if (!pinMQ.matches) list = list.concat($$('.step', cap || doc));
    each('.lift', function (el) { if (list.indexOf(el) < 0) el.classList.remove('lift'); });
    list.forEach(function (el) { el.classList.add('lift'); });
    lifts = list.map(function (el) { return { el: el, v: {}, cur: {} }; });
    // Measured at once, so nothing is ever eased toward a place that was not measured yet.
    if (typeof measure === 'function') measure();
  };
  var vh = win.innerHeight;
  var measure = function () {
    vh = win.innerHeight;
    scenes.forEach(function (s) { s.top = top(s.el); s.h = s.el.offsetHeight; });
    lifts.forEach(function (s) { s.top = top(s.el); });
  };
  var mT;
  function measureSoon() { clearTimeout(mT); mT = setTimeout(function () { measure(); wake(); }, 60); }
  var aim = function (y) {
    scenes.forEach(function (s) {
      var v = s.v;
      if (s.mode === 'film') v.p = lin(y, s.top - vh, s.top - vh * .2);
      else if (s.mode === 'pin') v.p = lin(y, s.top, s.top + s.h - vh);
      else if (s.mode === 'through') { v.p = lin(y + vh, s.top, s.top + s.h + vh); v['in'] = lin(y + vh, s.top + vh * .1, s.top + vh * .72); }
      else v['in'] = lin(y + vh, s.top + vh * .08, s.top + vh * .7);
    });
    lifts.forEach(function (s) { if (s.top !== undefined) s.v.e = lin(y + vh, s.top + 10, s.top + vh * .3); });
  };
  // Anything that only follows the eased numbers is drawn here.
  var draw = function (s) {
    var c = s.cur, el = s.el;
    var put = function (name, val) { var t = val.toFixed(4); if (el['_' + name] !== t) { el['_' + name] = t; el.style.setProperty('--' + name, t); } };
    for (var key in c) put(key, c[key]);
    if (el === cap && pinMQ.matches) {
      var P = c.p;
      put('a', ss(P, .02, .3)); put('b', ss(P, .3, .44)); put('t', lin(P, .45, .62)); put('d', ss(P, .66, .76)); put('c', ss(P, .72, .86));
      var o = [1 - ss(P, .25, .35), ss(P, .33, .43) * (1 - ss(P, .66, .74)), ss(P, .72, .82)];
      capSteps.forEach(function (li, i) { var t = o[i].toFixed(3); if (li._o !== t) { li._o = t; li.style.setProperty('--o', t); li.style.setProperty('--dir', P < [.3, .5, .77][i] ? 1 : -1); } });
    }
    if (el.classList.contains('hero-app') && peek) peek.style.setProperty('--duck', (clamp((win.pageYOffset - vh * .12) / (vh * .7), 0, 1) * 62).toFixed(1) + '%');
    if (el.id === 'umbrella') tlScroll(c.p);
    if (el.id === 'house') lensAt(c.p);
  };
  var last = now(), running = false, first = true;
  var frame = function () {
    var t = now(), dt = Math.min(64, t - last); last = t;
    var y = win.pageYOffset, moving = false;
    if (!still) {
      aim(y);
      var k = first ? 1 : 1 - Math.pow(1 - .14, dt / 16.67);
      scenes.concat(lifts).forEach(function (s) {
        for (var key in s.v) {
          var c = s.cur[key], v = s.v[key];
          if (c === undefined || c !== c) c = v;
          c += (v - c) * k;
          if (Math.abs(v - c) < .0004) c = v; else moving = true;
          s.cur[key] = c;
        }
        draw(s);
      });
      first = false;
    }
    if (hero && stepNight(dt)) moving = true;
    if (footStep(dt)) moving = true;
    look();
    if (moving) raf(frame); else running = false;
  };
  var wake = function () { if (!running) { running = true; last = now(); raf(frame); } };
  win.addEventListener('scroll', function () {
    var y = win.pageYOffset;
    if (!still) { glance = y > (win.lastY || 0) ? 1 : -1; clearTimeout(glanceT); glanceT = setTimeout(function () { glance = 0; look(); }, 260); }
    win.lastY = y;
    tlManual = false;
    wake();
  }, { passive: true });
  win.addEventListener('resize', function () { liftable(); measureSoon(); });
  if (pinMQ.addEventListener) pinMQ.addEventListener('change', function () { liftable(); measureSoon(); });
  win.addEventListener('load', measureSoon);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(measureSoon);
  if (win.ResizeObserver) new ResizeObserver(measureSoon).observe(doc.body);
  if (calm.addEventListener) calm.addEventListener('change', function () {
    still = calm.matches; setMotion();
    if (still) { scenes.concat(lifts).forEach(function (s) { s.cur = {}; s.el.removeAttribute('style'); }); capSteps.forEach(function (li) { li.removeAttribute('style'); }); }
    first = true; measureSoon();
  });
  win.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    px = e.clientX; py = e.clientY;
    if (!still && hero && win.pageYOffset < vh) { tmx = (px / win.innerWidth - .5) * -26; tmy = (py / win.innerHeight - .5) * -20; }
    footNear();
    wake();
  }, { passive: true });

  // ---------------------------------------------------------------- The demo
  // Draw round a picture from the example project, say why, and it lands as a
  // block cut to exactly what was drawn. Nothing is sent anywhere.
  var toy = $('[data-toy]');
  if (toy) {
    var grid = $('[data-toy-grid]'), input = toy.elements.why, note = $('[data-toy-note]'), tg = $('[data-toy-ghost] .ghost'), watcher = $('.toy-watch .ghost');
    var screen = $('[data-screen]'), img = $('[data-screen-img]'), selEl = $('[data-sel]'), selSize = $('[data-sel-size]'), thumb = $('[data-toy-thumb]'), island = $('[data-toy-island]');
    var moves = $$('.toy-moves li');
    var things = [['problem-slide', 'Problem', 640, 358], ['how-might-we', 'HMW', 640, 359], ['brand-hero', 'Hero', 640, 361], ['concept-info-bar', 'Info bar', 640, 331], ['deck-agenda', 'Agenda', 640, 358]], n = 0, sel = null;
    var says = ['Kept. That line is yours; Ghast would never have written it.', 'Kept, in the order you made it.', 'Kept. Six months from now you will be glad of that sentence.', 'Kept. No streak was counted.'];
    var src = function (name) { return '/shots/ex-' + name + '.webp'; };
    var move = function (m) { moves.forEach(function (li, i) { li.classList.toggle('now', i + 1 === m); li.classList.toggle('done', i + 1 < m); }); };
    // The picture cut to the box: drawn at the box's own shape, never stretched.
    var cut = function (el, s, url) {
      el.style.backgroundImage = 'url("' + url + '")';
      el.style.backgroundSize = (100 / s.w).toFixed(3) + '% ' + (100 / s.h).toFixed(3) + '%';
      el.style.backgroundPosition = (s.w < 1 ? s.x / (1 - s.w) * 100 : 0).toFixed(3) + '% ' + (s.h < 1 ? s.y / (1 - s.h) * 100 : 0).toFixed(3) + '%';
    };
    var thing = function () { return things[n % things.length]; };
    var show = function () {
      var t = thing(), s = sel || { x: 0, y: 0, w: 1, h: 1 }, ratio = (s.w * t[2]) / (s.h * t[3]);
      thumb.style.width = clamp(48 * ratio, 30, 120).toFixed(0) + 'px';
      cut(thumb, s, src(t[0]));
      $('[data-toy-title]').textContent = t[1];
      if (sel) {
        selEl.hidden = false;
        selEl.style.left = s.x * 100 + '%'; selEl.style.top = s.y * 100 + '%'; selEl.style.width = s.w * 100 + '%'; selEl.style.height = s.h * 100 + '%';
        cut(selEl, s, src(t[0]));
        selSize.textContent = Math.round(s.w * t[2] * 2.5) + ' × ' + Math.round(s.h * t[3] * 2.5);
        screen.classList.add('drawn');
      } else { selEl.hidden = true; screen.classList.remove('drawn'); }
    };
    var glows = {}; try { glows = JSON.parse(screen.getAttribute('data-glows')) || {}; } catch (err) {}
    var load = function () { var t = thing(); if (glows[t[0]]) screen.style.setProperty('--glow', glows[t[0]]); img.src = src(t[0]); img.width = t[2]; img.height = t[3]; sel = null; show(); move(1); };
    var ready = function (focus) { move(2); mood(tg, 'curious', 1200); mood(watcher, 'curious', 1500); if (focus) input.focus({ preventScroll: true }); };
    var start = null;
    var at = function (e) { var r = screen.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)]; };
    screen.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      e.preventDefault();
      start = at(e); try { screen.setPointerCapture(e.pointerId); } catch (err) {}
      screen.classList.add('drawing'); mood(watcher, 'curious');
    });
    screen.addEventListener('pointermove', function (e) {
      if (!start) return;
      var p = at(e);
      sel = { x: Math.min(p[0], start[0]), y: Math.min(p[1], start[1]), w: Math.max(.02, Math.abs(p[0] - start[0])), h: Math.max(.02, Math.abs(p[1] - start[1])) };
      show();
    });
    var done = function (e) {
      if (!start) return;
      start = null; screen.classList.remove('drawing');
      if (!sel || sel.w < .06 || sel.h < .06) sel = { x: 0, y: 0, w: 1, h: 1 };
      show(); ready(e.pointerType === 'mouse');
    };
    screen.addEventListener('pointerup', done); screen.addEventListener('pointercancel', done);
    $('[data-whole]').addEventListener('click', function () { sel = { x: 0, y: 0, w: 1, h: 1 }; show(); ready(true); });
    $('[data-next]').addEventListener('click', function () { n++; load(); note.textContent = 'Another picture from the example project. Draw round any part of it.'; });
    input.addEventListener('input', function () { if (input.value) { move(2); mood(tg, 'curious'); mood(watcher, 'curious'); } });
    input.addEventListener('blur', function () { mood(tg, 'happy'); mood(watcher, 'happy'); });
    if (watcher) watcher.watch = function () { return start || doc.activeElement === input ? (doc.activeElement === input ? centre(input) : [px, py]) : px >= 0 ? [px, py] : null; };
    toy.addEventListener('submit', function (e) {
      e.preventDefault();
      var why = input.value.trim().slice(0, 90), t = thing(), s = sel || { x: 0, y: 0, w: 1, h: 1 };
      if (!why) { note.textContent = 'In the app, esc keeps the capture without a line. Here, give it one.'; input.focus(); return; }
      if (/^boo!?$/i.test(why)) boo();
      var fig = doc.createElement('figure'), pic = doc.createElement('div'), cap = doc.createElement('figcaption'), b = doc.createElement('b'), i = doc.createElement('i');
      fig.className = 'blk mine'; pic.className = 'cut';
      pic.style.aspectRatio = ((s.w * t[2]) / (s.h * t[3])).toFixed(4);
      if (!win.CSS || !CSS.supports('aspect-ratio', '1')) pic.style.paddingTop = ((s.h * t[3]) / (s.w * t[2]) * 100).toFixed(2) + '%';
      cut(pic, s, src(t[0]));
      fig.appendChild(pic);
      b.textContent = t[1]; i.textContent = why; cap.appendChild(b); cap.appendChild(i); fig.appendChild(cap);
      var from = island.getBoundingClientRect();
      grid.insertBefore(fig, grid.firstChild);
      while (grid.children.length > 6) grid.removeChild(grid.lastChild);
      // It flies from the island to its place, the way it lands in the app.
      if (!still && fig.animate) {
        var to = fig.getBoundingClientRect();
        fig.animate([
          { transform: 'translate(' + (from.left - to.left) + 'px,' + (from.top - to.top) + 'px) scale(' + (from.width / to.width).toFixed(3) + ')', opacity: .2, transformOrigin: '0 0' },
          { transform: 'none', opacity: 1, transformOrigin: '0 0' }
        ], { duration: 700, easing: 'cubic-bezier(.3, 1.3, .5, 1)' });
      }
      note.textContent = says[n % says.length] + ' It stays on this page; nothing was sent.';
      move(3);
      n++; input.value = '';
      [tg, watcher].forEach(function (g) { mood(g, 'wink', 900); act(g, 'hop'); });
      setTimeout(load, 900);
      measureSoon();
    });
    load();
  }

  // ---------------------------------------------------------------- The timeline
  // A playhead moves through the example project as the page goes by; on a
  // narrow screen, as the timeline itself is swiped. It reads out what it
  // passes. Pointing at a block reads that one instead.
  var tl = $('[data-tl]'), tlManual = false, tlItems = [], tlOn = -1, tlH = 1;
  var tlTrack = tl && $('[data-tl-scroll]', tl), tlMap = tl && $('.tl-map', tl), tlHead = tl && $('[data-tl-head]', tl), tlGhost = tl && $('.tl-ghost .ghost', tl);
  var read = tl && { meta: $('[data-r-meta]', tl), title: $('[data-r-title]', tl), why: $('[data-r-why]', tl) };
  var tlSay = function (i) {
    if (i === tlOn || !tlItems[i]) return;
    tlOn = i;
    tlItems.forEach(function (it, j) { it.el.classList.toggle('on', j === i); });
    var el = tlItems[i].el;
    read.meta.textContent = el.getAttribute('data-meta'); read.title.textContent = el.getAttribute('data-title'); read.why.textContent = el.getAttribute('data-why');
  };
  var tlPlace = function (h) {
    tlH = h;
    tl.style.setProperty('--h', h.toFixed(4));
    var at = -1;
    tlItems.forEach(function (it, j) { var past = it.x <= h + .002; it.el.classList.toggle('past', past); if (past) at = j; });
    if (!tlManual) tlSay(Math.max(0, at));
  };
  var tlScroll = function (p) {
    if (!tl || tlManual) return;
    if (tlTrack.scrollWidth > tlTrack.clientWidth + 4) return;
    tlPlace(clamp((p - .3) / .4, 0, 1));
  };
  if (tl) {
    tlItems = $$('.tl-it', tl).map(function (el) { return { el: el, x: parseFloat(el.style.getPropertyValue('--x')) || 0 }; });
    var problem = tlItems.map(function (it) { return it.el.getAttribute('data-title'); }).indexOf('Problem');
    var swiped = function () {
      if (tlTrack.scrollWidth <= tlTrack.clientWidth + 4) return;
      var lw = parseFloat(getComputedStyle(tl).getPropertyValue('--lw')) || 128, rw = parseFloat(getComputedStyle(tl).getPropertyValue('--rw')) || 84;
      tlManual = false;
      tlPlace(clamp((tlTrack.scrollLeft + tlTrack.clientWidth * .5 - lw) / (tlMap.offsetWidth - lw - rw), 0, 1));
    };
    tlTrack.addEventListener('scroll', swiped, { passive: true });
    // Only a timeline that scrolls sideways needs to be reached with the keyboard.
    var reach = function () { if (tlTrack.scrollWidth > tlTrack.clientWidth + 4) tlTrack.setAttribute('tabindex', '0'); else tlTrack.removeAttribute('tabindex'); };
    reach(); win.addEventListener('resize', reach);
    tlItems.forEach(function (it, j) {
      it.el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'touch') return; tlManual = true; tlSay(j); });
    });
    tlMap.addEventListener('pointerleave', function () { if (still) return; tlManual = false; tlOn = -1; tlPlace(tlH); });
    if (tlGhost) tlGhost.watch = function () { var it = tlItems[tlOn]; return it ? centre(it.el.firstElementChild || it.el) : null; };
    if (still) { tlPlace(1); tlSay(problem); tl.style.setProperty('--h', tlItems[problem].x.toFixed(4)); }
    else { tlPlace(0); swiped(); }
    var hint = doc.createElement('p'); hint.className = 'label tl-swipe'; hint.setAttribute('aria-hidden', 'true'); hint.textContent = 'Swipe along the timeline';
    tl.insertBefore(hint, $('.tl-read', tl));
  }

  // The lens: it moves along the room and rests on each line the designer wrote, at twice the size.
  var lens = $('.lens');
  var lensAt = function (p) {
    if (!lens) return;
    var stops = [.153, .384, .614, .845], q = clamp((p - .28) / .44, 0, 1) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(q)), f = q - i;
    f = ss(f, .3, .7);
    lens.style.setProperty('--lx', (stops[i] + (stops[i + 1] - stops[i]) * f).toFixed(4));
  };

  // The switch: a room is public only while it is on.
  each('[data-pub]', function (pub) {
    var sw = $('[data-pub-switch]', pub), label = $('[data-pub-label]', pub), state = $('[data-pub-state]', pub.parentNode);
    sw.addEventListener('click', function () {
      var on = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', on); label.textContent = on ? 'Public' : 'Private';
      if (state) state.textContent = on ? 'Anyone with the address can read this room.' : 'Only you can see this room. Nothing is kept at the address.';
      if (on) pub.setAttribute('data-on', ''); else pub.removeAttribute('data-on');
    });
  });

  // Questions open and close with their height, not in one jump.
  each('.faq details', function (d) {
    var s = $('summary', d), a = $('.faq-a', d), busy = null;
    s.addEventListener('click', function (e) {
      if (still || !a.animate) return;
      e.preventDefault();
      if (busy) busy.cancel();
      var ease = { duration: 380, easing: 'cubic-bezier(.2, .8, .2, 1)' };
      if (d.open) {
        busy = a.animate([{ height: a.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], ease);
        busy.onfinish = function () { d.open = false; busy = null; measureSoon(); };
      } else {
        d.open = true;
        busy = a.animate([{ height: '0px', opacity: 0 }, { height: a.offsetHeight + 'px', opacity: 1 }], ease);
        busy.onfinish = function () { busy = null; measureSoon(); };
      }
    });
  });

  // ---------------------------------------------------------------- The footer
  // The ghost is asleep on the name. Come near and it wakes and watches; the
  // letters lift a little under the pointer. Leave and it goes back to sleep.
  var word = $('[data-word]'), letters = word ? $$(':scope > span', word) : [], fg = word && $('.foot-ghost .ghost', word), awakeT, lifted = false;
  var footNear = function () {
    if (!word) return;
    var r = word.getBoundingClientRect();
    if (r.top > win.innerHeight || r.bottom < 0) return;
    var g = centre(fg), d = Math.sqrt(Math.pow(px - g[0], 2) + Math.pow(py - g[1], 2));
    if (d < Math.max(260, r.width * .22)) {
      if (fg.classList.contains('sleepy')) { mood(fg, 'happy'); act(fg, 'hop'); }
      clearTimeout(awakeT); awakeT = setTimeout(function () { mood(fg, 'sleepy'); }, 2600);
    }
  };
  var footStep = function () {
    if (!word || still) return false;
    var r = word.getBoundingClientRect(), near = px >= 0 && py > r.top - 160 && py < r.bottom + 40 && r.top < win.innerHeight;
    if (!near && !lifted) return false;
    var size = parseFloat(getComputedStyle(word).fontSize) || 200;
    letters.forEach(function (el) {
      var c = centre(el), d = Math.abs(px - c[0]), lift = near ? Math.max(0, 1 - d / (size * .9)) : 0;
      el.style.setProperty('--ly', (-lift * size * .06).toFixed(1) + 'px');
    });
    lifted = near;
    return false;
  };
  if (word) {
    word.parentNode.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') { px = e.clientX; py = e.clientY; footNear(); } });
    if (fg) fg.watch = function () { return px >= 0 ? [px, py] : null; };
  }

  // On the page that is not there, the ghost is asleep until you wake it.
  each('[data-wake]', function (b) {
    b.addEventListener('click', function () {
      var g = $('.ghost', b), asleep = g.classList.contains('sleepy');
      mood(g, asleep ? 'happy' : 'sleepy'); if (asleep) act(g, 'hop');
      b.setAttribute('aria-label', asleep ? 'The ghost is awake. Let it sleep.' : 'The ghost is asleep. Wake it.');
      look();
    });
  });


  // ---------------------------------------------------------------- Covers
  // A card leans toward the pointer a little, as a print does when it is picked up,
  // and light passes over its cover once. Never for people who ask for less.
  var sheen = function (el) {
    if (still || !el) return;
    var s = $('.sheen', el);
    if (!s) { s = doc.createElement('i'); s.className = 'sheen'; s.setAttribute('aria-hidden', 'true'); el.appendChild(s); }
    s.classList.remove('go'); void s.offsetWidth; s.classList.add('go');
  };
  each('[data-tilt]', function (el) {
    var cover = el.matches('.band') ? el : $('.vow-cover, .get-cover', el);
    el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') sheen(cover); });
    el.addEventListener('pointermove', function (e) {
      if (still || e.pointerType !== 'mouse') return;
      var r = el.getBoundingClientRect();
      el.style.setProperty('--tx', (((e.clientX - r.left) / r.width - .5) * 2).toFixed(3));
      el.style.setProperty('--ty', (((e.clientY - r.top) / r.height - .5) * 2).toFixed(3));
    });
    el.addEventListener('pointerleave', function () { el.style.removeProperty('--tx'); el.style.removeProperty('--ty'); });
  });
  // The example's cover: its own pictures' colours, or any of the themes. The new one is laid over the old and fades in.
  var band = $('[data-band]'), sws = $$('[data-sw]'), swSay = $('[data-sw-say]');
  if (band && sws.length) {
    var paint = function (mesh) {
      var layer = doc.createElement('span'); layer.className = 'band-paint' + (still ? '' : ' out'); layer.setAttribute('aria-hidden', 'true');
      layer.style.setProperty('--mesh', mesh);
      band.insertBefore(layer, band.firstChild.nextSibling);
      var old = $$('.band-paint', band).filter(function (l) { return l !== layer; });
      if (still) { old.forEach(function (l) { l.remove(); }); return; }
      raf(function () { raf(function () { layer.classList.remove('out'); }); });
      setTimeout(function () { old.forEach(function (l) { l.remove(); }); }, 800);
    };
    var pick = function (sw, focus) {
      sws.forEach(function (x) { var on = x === sw; x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; });
      paint(sw.getAttribute('data-mesh'));
      band.style.setProperty('--cover-ink', sw.getAttribute('data-ink'));
      band.style.setProperty('--glow', sw.getAttribute('data-glow'));
      if (swSay) swSay.textContent = sw.getAttribute('aria-label');
      sheen(band);
      if (focus) sw.focus();
    };
    band.insertBefore((function () { var l = doc.createElement('span'); l.className = 'band-paint'; l.setAttribute('aria-hidden', 'true'); return l; })(), band.firstChild);
    sws.forEach(function (sw, i) {
      sw.tabIndex = i ? -1 : 0;
      sw.addEventListener('click', function () { pick(sw); });
      sw.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (d) { e.preventDefault(); pick(sws[(i + d + sws.length) % sws.length], true); }
      });
    });
  }

  liftable(); measure(); wake();
})();
