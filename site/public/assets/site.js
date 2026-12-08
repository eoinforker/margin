// Ghast, the website. Small and dependency-free. In order: which computer you
// are on, whether there is a release, the film, the fade, and the search line.
// Everything here is a nicety over a page that reads without it. Movement is
// switched on with html.motion, and never for people who ask for less.
(function () {
  var doc = document, root = doc.documentElement, win = window;
  var calm = win.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var still = calm.matches;
  var $ = function (sel, el) { return (el || doc).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(sel)); };
  var each = function (sel, fn, el) { $$(sel, el).forEach(fn); };
  var setMotion = function () { root.classList.toggle('motion', !still); };
  setMotion();
  if (calm.addEventListener) calm.addEventListener('change', function () { still = calm.matches; setMotion(); });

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
  if (os === 'win' || os === 'linux') each('[data-key-name]', function (el) { el.textContent = 'Ctrl'; });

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

  // The fade: a line comes up to full as it reaches the middle of the screen,
  // and stays. Without motion (or without the script) every line is simply there.
  var fades = $$('[data-fade]');
  if (!('IntersectionObserver' in win)) fades.forEach(function (el) { el.classList.add('in'); });
  else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -38% 0px' });
    fades.forEach(function (el) { io.observe(el); });
  }

  // The search line types itself once, when it comes into view. The words are
  // in the page from the start; this only takes them away and puts them back.
  each('[data-type]', function (el) {
    if (still || !('IntersectionObserver' in win)) return;
    var words = el.getAttribute('data-type'), done = false;
    var io2 = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting || done) return;
      done = true; io2.disconnect();
      var i = 0; el.textContent = '';
      var step = function () { el.textContent = words.slice(0, ++i); if (i < words.length) setTimeout(step, 55 + Math.random() * 60); };
      setTimeout(step, 300);
    }, { threshold: 1 });
    io2.observe(el);
  });
})();
