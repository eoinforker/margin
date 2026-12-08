// Ghast, the website. Small and dependency-free. In order: which computer
// you are on, the newest release, the tabs, the ghost's eyes, the things you
// can pick up, the scroll-driven scenes, the toy, the map, the switch, and
// two small secrets. Everything here is decoration over a page that reads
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
  if (names[os]) {
    each('[data-for-os]', function (el) { el.textContent = 'Download for ' + names[os]; });
    each('.get[data-os="' + os + '"]', function (el) { el.classList.add('on'); });
  }
  // The double tap is Ctrl away from a Mac.
  if (os === 'win' || os === 'linux') {
    each('[data-key]', function (el) { el.textContent = 'Ctrl'; el.classList.add('word'); });
    each('[data-key-name]', function (el) { el.textContent = 'Ctrl'; });
  }
  // Where you are, in the nav.
  each('.links a', function (a) { if (a.getAttribute('href') === location.pathname) a.setAttribute('aria-current', 'page'); });

  // The newest release: point each button at its own file. Until a release
  // with Ghast's files exists, the buttons keep pointing at the releases page
  // and the page says that nothing has been released.
  // (The list is asked for, not "latest", which answers 404 while there is none.)
  var rel = $('[data-release]');
  if (rel && win.fetch) {
    var mine = function (x) { return /^Ghast[-_.]/i.test(x.name); };
    var point = function (r) {
      // The list came back and no release in it carries Ghast: say so, rather than leave buttons that look like downloads.
      if (!r) { each('[data-unreleased]', function (el) { el.hidden = false; }); return; }
      each('[data-asset]', function (a) {
        var want = new RegExp(a.getAttribute('data-asset'), 'i');
        var hit = r.assets.filter(function (x) { return mine(x) && want.test(x.name); })[0];
        if (hit) a.href = hit.url;
      });
      rel.textContent = 'Version ' + String(r.tag).replace(/^v/, '') + ' · ' + new Date(r.at).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' });
    };
    // Asked once an hour at most, and remembered for the visit in between.
    var kept = null, KEY = 'ghast-release';
    try { kept = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) {}
    if (kept && Date.now() - kept.t < 36e5) point(kept.r);
    else fetch('https://api.github.com/repos/' + rel.getAttribute('data-release') + '/releases?per_page=10', { headers: { Accept: 'application/vnd.github+json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (list) {
        if (!list) return;
        var r = list.filter(function (x) { return !x.draft && !x.prerelease && (x.assets || []).some(mine); })[0];
        r = r ? { tag: r.tag_name, at: r.published_at, assets: r.assets.map(function (x) { return { name: x.name, url: x.browser_download_url }; }) } : null;
        try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), r: r })); } catch (e) {}
        point(r);
      })
      .catch(function () {});
  }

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

  // The film paragraph: each word is a span, so ink can run through it.
  each('[data-words]', function (p) {
    var i = 0;
    var wrap = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var frag = doc.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach(function (w) {
            if (!w.trim()) { frag.appendChild(doc.createTextNode(w)); return; }
            var s = doc.createElement('span'); s.className = 'w'; s.textContent = w; s.style.setProperty('--i', i++); frag.appendChild(s);
          });
          node.replaceChild(frag, c);
        } else wrap(c);
      });
    };
    wrap(p); p.style.setProperty('--n', i);
  });

  // The island's one line, typed once when its step arrives.
  var typing;
  var type = function (why) {
    var text = why.getAttribute('data-type'), span = why.firstChild, i = 0;
    clearTimeout(typing);
    if (still) { span.textContent = text; return; }
    span.textContent = '';
    (function next() { span.textContent = text.slice(0, ++i); if (i < text.length) typing = setTimeout(next, 30 + (text[i - 1] === '.' ? 260 : 0)); })();
  };

  // Scroll. One pass per frame: scenes that scrub get --p from 0 to 1, and
  // scenes in steps learn which step is nearest the middle of the window.
  var scrubs = [], scenes = [], stacked = matchMedia('(max-width: 860px)');
  each('[data-scrub]', function (el) { scrubs.push({ el: el, pin: el.getAttribute('data-scrub') === 'pin', p: -1 }); });
  each('[data-steps]', function (el) {
    var stage = $('[data-stage]', el);
    scenes.push({ el: el, stage: stage, steps: Array.prototype.slice.call(el.querySelectorAll('.step')), at: -1, ghost: $('.island .ghost', stage), why: $('[data-type]', stage) });
  });
  var peek = $('.peek'), hero = $('[data-hero]'), count = $('[data-count]'), lastY = win.scrollY, ticking = false;
  var frame = function () {
    ticking = false;
    var vh = win.innerHeight, y = win.scrollY;
    scrubs.forEach(function (s) {
      var r = s.el.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) return;
      var p = still ? 1 : s.pin ? clamp(-r.top / Math.max(1, r.height - vh), 0, 1) : clamp((vh - r.top) / (vh + r.height), 0, 1);
      p = Math.round(p * 1000) / 1000;
      if (p === s.p) return;
      s.p = p; s.el.style.setProperty('--p', p);
      if (s.pin && count) count.textContent = [0, .12, .24, .36, .48].filter(function (d) { return (p - .08 - d * .62) * 3.4 >= .98; }).length;
    });
    scenes.forEach(function (s) {
      var best = 0, dist = 1e9;
      s.steps.forEach(function (st, i) {
        var r = (st.querySelector('h3') || st).getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - vh * (stacked.matches ? .74 : .5));
        if (d < dist) { dist = d; best = i; }
      });
      if (best === s.at) return;
      s.at = best; s.stage.setAttribute('data-step', best);
      s.steps.forEach(function (st, i) { st.classList.toggle('on', i === best); });
      if (best === 2 && s.why) type(s.why);
      if (s.ghost) mood(s.ghost, best === 3 ? 'proud' : 'wink');
    });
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
  var toy = $('[data-toy]');
  if (toy) {
    var grid = $('[data-toy-grid]'), input = toy.elements.why, note = $('[data-toy-note]'), tg = $('[data-toy-ghost] .ghost');
    var things = [['page', 'Landing v3'], ['poster', 'Hero'], ['chart', 'Week 6'], ['wire', 'Agenda'], ['photo', 'Reference'], ['mark', 'The mark'], ['code', 'Commit 4f2a'], ['grid', 'Options']], n = 0;
    var svg = function (name) { return '<svg class="art" viewBox="0 0 160 100" aria-hidden="true" focusable="false"><use href="#a-' + name + '"/></svg>'; };
    var says = ['Kept. That line is yours; Ghast would never have written it.', 'Kept, in the order you made it.', 'Kept. Six months from now you will be glad of that sentence.', 'Kept. No streak was counted.'];
    toy.addEventListener('submit', function (e) {
      e.preventDefault();
      var why = input.value.trim().slice(0, 90), thing = things[n % things.length];
      if (!why) { note.textContent = 'In the app, esc keeps the capture without a line. Here, give it one.'; input.focus(); return; }
      if (/^boo!?$/i.test(why)) boo();
      var fig = doc.createElement('figure'), cap = doc.createElement('figcaption'), b = doc.createElement('b'), i = doc.createElement('i');
      fig.className = 'blk mine fresh'; fig.innerHTML = svg(thing[0]);
      b.textContent = thing[1]; i.textContent = why; cap.appendChild(b); cap.appendChild(i); fig.appendChild(cap);
      grid.insertBefore(fig, grid.firstChild);
      while (grid.children.length > 6) grid.removeChild(grid.lastChild);
      note.textContent = says[n % says.length] + ' It stays on this page; nothing was sent.';
      n++; input.value = '';
      var next = things[n % things.length];
      $('[data-toy-art]').innerHTML = svg(next[0]); $('[data-toy-title]').textContent = next[1];
      [tg, $('.toy-watch .ghost')].forEach(function (g) { mood(g, 'wink', 900); if (!still) act(g, 'hop'); });
    });
  }

  // The map: threads run between the groups that share meaning, and follow
  // a group when you move it.
  each('[data-map]', function (map) {
    var svgEl = $('.threads', map), NS = 'http://www.w3.org/2000/svg', links = [], groups = {};
    each('.grp', function (g) { groups[g.getAttribute('data-g')] = g; }, map);
    Object.keys(groups).forEach(function (k) {
      (groups[k].getAttribute('data-to') || '').split(' ').filter(Boolean).forEach(function (to) {
        var path = doc.createElementNS(NS, 'path');
        path.setAttribute('pathLength', 1); path.style.setProperty('--i', links.length);
        svgEl.appendChild(path); links.push({ a: k, b: to, path: path });
      });
    });
    var draw = function () {
      var m = map.getBoundingClientRect();
      var mid = function (g) { var r = $('div', g).getBoundingClientRect(); return [r.left + r.width / 2 - m.left, r.top + r.height / 2 - m.top]; };
      links.forEach(function (l) {
        var a = mid(groups[l.a]), b = mid(groups[l.b]), bend = (b[0] - a[0]) * .18;
        l.path.setAttribute('d', 'M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + 'Q' + ((a[0] + b[0]) / 2 - (b[1] - a[1]) * .16).toFixed(1) + ' ' + ((a[1] + b[1]) / 2 + bend).toFixed(1) + ' ' + b[0].toFixed(1) + ' ' + b[1].toFixed(1));
      });
    };
    var heat = function (k) {
      map.classList.toggle('hot', !!k);
      links.forEach(function (l) { l.path.classList.toggle('hot', !!k && (l.a === k || l.b === k)); });
    };
    Object.keys(groups).forEach(function (k) {
      var g = groups[k];
      drag(g, draw);
      g.addEventListener('pointerenter', function () { heat(k); });
      g.addEventListener('pointerleave', function () { heat(); });
      g.addEventListener('focus', function () { heat(k); });
      g.addEventListener('blur', function () { heat(); });
      g.addEventListener('keydown', function (e) {
        var d = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[e.key];
        if (!d) return;
        e.preventDefault();
        g.style.setProperty('--tx', (parseFloat(g.style.getPropertyValue('--tx')) || 0) + d[0] + 'px');
        g.style.setProperty('--ty', (parseFloat(g.style.getPropertyValue('--ty')) || 0) + d[1] + 'px');
        draw();
      });
    });
    draw(); win.addEventListener('resize', draw); win.addEventListener('load', draw);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(draw);
  });

  // The switch: a room is public only while it is on.
  each('[data-pub]', function (pub) {
    var sw = $('[data-pub-switch]', pub), label = $('[data-pub-label]', pub), state = $('[data-pub-state]', pub);
    var set = function (on) {
      sw.setAttribute('aria-checked', on); label.textContent = on ? 'Public' : 'Private';
      state.textContent = on ? 'Anyone with the address can read this room. Nothing else you have kept is uploaded.' : 'Only you can see this room.';
      if (on) pub.setAttribute('data-on', ''); else pub.removeAttribute('data-on');
    };
    sw.addEventListener('click', function () { pub.touched = true; set(sw.getAttribute('aria-checked') !== 'true'); });
    pub.turnOn = function () { if (!pub.touched) set(true); };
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
  var seen = function (el) {
    el.classList.add('in');
    if (el.turnOn) setTimeout(el.turnOn, still ? 0 : 900);
  };
  each('.term-body p', function (p, i) { p.style.setProperty('--n', i); });
  each('main .say', function (h) { if (!h.closest('.pin')) h.classList.add('rise'); });
  if ('IntersectionObserver' in win) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { seen(e.target); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    each('.rise', function (el) { io.observe(el); });
  } else each('.rise', seen);
})();
