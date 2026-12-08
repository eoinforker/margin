// Ghast, the website. Small and dependency-free: which computer you are on,
// the newest release, the tabs, the island's one line, things rising into view.
(function () {
  var doc = document, root = doc.documentElement;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var each = function (sel, fn) { Array.prototype.forEach.call(doc.querySelectorAll(sel), fn); };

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
  if (os === 'win' || os === 'linux') each('[data-key]', function (el) { el.textContent = 'Ctrl'; el.classList.add('word'); });

  // The newest release: point each button at its own file. Until a release
  // with Ghast's files exists, the buttons keep pointing at the releases page.
  var rel = doc.querySelector('[data-release]');
  if (rel && window.fetch) {
    fetch('https://api.github.com/repos/' + rel.getAttribute('data-release') + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (r) {
        if (!r || !r.assets) return;
        var found = 0;
        each('[data-asset]', function (a) {
          var want = new RegExp(a.getAttribute('data-asset'), 'i');
          var hit = r.assets.filter(function (x) { return /^Ghast[-_.]/i.test(x.name) && want.test(x.name); })[0];
          if (hit) { a.href = hit.browser_download_url; found++; }
        });
        if (found) rel.textContent = 'Version ' + String(r.tag_name).replace(/^v/, '') + ' · ' + new Date(r.published_at).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' });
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

  // The island: the keys are tapped, then one line of why is typed. Once.
  var why = doc.querySelector('[data-type]');
  var type = function () {
    var text = why.getAttribute('data-type'), i = 0;
    why.firstChild.textContent = '';
    (function next() { why.firstChild.textContent = text.slice(0, ++i); if (i < text.length) setTimeout(next, 28 + (text[i - 1] === '.' ? 260 : 0)); })();
  };

  var seen = function (el) {
    el.classList.add('in');
    if (why && el.contains(why) && !still) setTimeout(type, 500);
  };
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { seen(e.target); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    each('.rise', function (el) { io.observe(el); });
  } else each('.rise', seen);
})();
