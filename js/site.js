// Plain vanilla JS, no dependencies.

(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var narrow = window.matchMedia('(max-width: 900px)');

  function all(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }

  // ---------- Diamond loading screen ----------
  // The logo's 17 x 17 halftone diamond fills in from its small dots to its large ones, then the page fades up.
  (function () {
    var canvas = document.getElementById('loader-diamond');
    if (!canvas || !root.classList.contains('intro')) return;
    var S = 168, N = 17, half = 74, pitch = half * Math.SQRT2 / (N - 1);
    var dpr = Math.min(window.devicePixelRatio || 1, 3);
    var ctx = canvas.getContext('2d');
    canvas.width = canvas.height = S * dpr;
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#fff';

    var start = null, done = false, photoReady = false;
    var photo = document.getElementById('hero-bg');
    function ready() { photoReady = true; }
    if (photo && photo.decode) photo.decode().then(ready, ready); else ready();

    function draw(now) {
      if (start === null) start = now;
      var t = now - start;
      ctx.clearRect(0, 0, S, S);
      for (var i = 0; i < N; i++) {
        for (var j = 0; j < N; j++) {
          var k = Math.max(0, Math.min(1, (t - i * 34 - Math.abs(j - 8) * 9) / 380));
          if (!k) continue;
          k = 1 - Math.pow(1 - k, 3);
          var u = (i / (N - 1) - 0.5) * 2 * half, v = (j / (N - 1) - 0.5) * 2 * half;
          ctx.globalAlpha = k;
          ctx.beginPath();
          ctx.arc(S / 2 + (u + v) / 2, S / 2 + (u - v) / 2, pitch * (0.19 + 0.24 * i / (N - 1)) * k, 0, 6.2832);
          ctx.fill();
        }
      }
      // about a second; a slow connection gets up to 2.6s for the hero photo to arrive
      if (!done && t > 1150 && (photoReady || t > 2600)) {
        done = true;
        root.classList.add('intro-out');
        setTimeout(function () { root.classList.remove('intro', 'intro-out'); }, 950);
      }
      if (root.classList.contains('intro') && t < 4500) requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  })();

  // ---------- Header: a veil of ink rises with the scroll and glides to a stop ----------
  (function () {
    var nav = document.getElementById('nav');
    var hero = document.getElementById('hero');
    if (!nav || !hero) return;
    var words = hero.querySelector('.eyebrow') || hero.querySelector('h1');
    var span = 240, mid = -1, now = -1, last = 0, running = false;
    function goal() {
      var t = Math.max(0, Math.min(1, window.pageYOffset / span));
      return t * t * (3 - 2 * t);
    }
    function frame(time) {
      // Two soft followers in a row, so the veil eases in as well as out
      var to = goal(), k = 1 - Math.exp(-(last ? Math.min(40, time - last) : 16) / 110);
      last = time;
      if (now < 0 || reduce) mid = now = to;
      mid += (to - mid) * k;
      now += (mid - now) * k;
      if (Math.abs(to - now) + Math.abs(to - mid) < .003) mid = now = to;
      nav.style.setProperty('--bar', now.toFixed(4));
      nav.style.setProperty('--tail', Math.max(0, Math.min(150, hero.getBoundingClientRect().bottom - nav.offsetHeight)).toFixed(1) + 'px');
      running = now !== to;
      if (running) requestAnimationFrame(frame);
    }
    function wake() { if (!running) { running = true; last = 0; requestAnimationFrame(frame); } }
    function measure() {
      var top = words ? words.getBoundingClientRect().top + window.pageYOffset : 260;
      span = Math.max(80, Math.min(320, (top - nav.offsetHeight * .65) * 1.2));
      wake();
    }
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
    measure();
  })();

  // ---------- Folding lists (FAQ, "different in many ways", services) ----------
  // oneAtATime() says whether opening a row closes the others. Every row moves through glide(), below.
  function setupFolds(container, itemSel, oneAtATime, keepOneOpen, onOpen) {
    if (!container) return;
    var items = all(itemSel, container), glide = makeGlide(items);
    function set(item, open) {
      item.classList.toggle('is-open', open);
      item.querySelector('button').setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    function only(item) { items.forEach(function (other) { set(other, other === item); }); }
    items.forEach(function (item) {
      item.querySelector('button').addEventListener('click', function () {
        var open = item.classList.contains('is-open');
        if (open && keepOneOpen()) return;
        glide(item, function () { if (!open && oneAtATime()) only(item); else set(item, !open); });
        if (!open && onOpen) onOpen(item);
      });
    });
    return { items: items, only: only };
  }

  // Opens and closes panels in a single motion that starts and ends softly and takes longer for longer panels.
  // On phones, whatever closes above the tapped title is scrolled away in the same frame, so the title stays
  // under the finger. On wide screens the page itself never scrolls.
  function makeGlide(items) {
    var root = document.documentElement, job = null, frame = 0;
    var folds = items.map(function (item) { return item.querySelector('.fold'); });
    var grain = Math.max(1, window.devicePixelRatio || 1);
    function style(fold, height) {
      fold.style.gridTemplateRows = '1fr';
      fold.style.height = height + 'px';
    }
    function hold(closed) {
      if (!job.pin) return;
      // Once the visitor scrolls, only make up for what closed in this frame and leave the rest to them
      var drift = job.loose ? -closed : job.anchor.getBoundingClientRect().top - job.top;
      if (Math.abs(drift) >= 1) window.scrollTo(0, Math.round(window.pageYOffset + drift));
    }
    function place(e) {
      var closed = 0;
      job.parts.forEach(function (p) {
        var h = p.from + (p.to - p.from) * e;
        h = p.above ? Math.round(h) : Math.round(h * grain) / grain;
        if (p.above) closed += p.now - h;
        p.now = h;
        style(p.fold, h);
      });
      hold(closed);
    }
    function finish() {
      if (!job) return;
      cancelAnimationFrame(frame);
      place(1);
      job.parts.forEach(function (p) {
        p.fold.style.transition = 'none';
        p.fold.style.height = p.fold.style.gridTemplateRows = '';
        p.fold.offsetHeight;
        p.fold.style.transition = '';
      });
      hold(0);
      root.style.scrollBehavior = '';
      job = null;
    }
    function step(time) {
      if (!job) return;
      if (!job.start) job.start = time;
      var t = Math.min(1, (time - job.start) / job.length);
      if (t === 1) { finish(); return; }
      var u = 1 - Math.pow(1 - t, 1.5);
      place(u * u * (3 - 2 * u));
      frame = requestAnimationFrame(step);
    }
    window.addEventListener('wheel', function () { if (job) job.loose = true; }, { passive: true });
    window.addEventListener('touchmove', function () { if (job && job.pin) finish(); }, { passive: true });
    window.addEventListener('orientationchange', finish);
    if (narrow.addEventListener) narrow.addEventListener('change', finish);

    return function (item, change) {
      cancelAnimationFrame(frame);
      var anchor = item.querySelector('button'), top = anchor.getBoundingClientRect().top, at = items.indexOf(item);
      // Start from wherever each panel is right now, even halfway through the last motion
      var from = folds.map(function (fold) { return fold.getBoundingClientRect().height; });
      change();
      var parts = [], far = 0, pin = false;
      folds.forEach(function (fold, i) {
        var open = items[i].classList.contains('is-open'), to = 0, above = narrow.matches && i < at;
        fold.style.transition = open ? 'opacity .5s var(--soft) .06s, visibility 0s' : 'opacity .32s var(--soft), visibility 0s linear .5s';
        if (open) {
          fold.style.gridTemplateRows = '1fr';
          fold.style.height = 'auto';
          to = fold.getBoundingClientRect().height;
        }
        if (Math.abs(from[i] - to) < .5) { fold.style.height = fold.style.gridTemplateRows = fold.style.transition = ''; return; }
        style(fold, from[i]);
        parts.push({ fold: fold, from: from[i], to: to, now: from[i], above: above });
        far = Math.max(far, Math.abs(from[i] - to));
        pin = pin || above;
      });
      root.style.scrollBehavior = 'auto';
      job = { anchor: anchor, top: top, parts: parts, pin: pin, loose: false, start: 0, length: Math.max(480, Math.min(860, 460 + far * .6)) };
      if (reduce) { finish(); return; }
      hold(0);
      frame = requestAnimationFrame(step);
    };
  }

  function never() { return false; }
  function always() { return true; }
  function wide() { return !narrow.matches; }
  setupFolds(document.getElementById('faq-list'), '.faq-item', never, never);
  setupFolds(document.getElementById('possible-accordion'), '.accordion-item', always, never);

  // ---------- Services: each photo is downloaded only when it is needed ----------
  (function () {
    var container = document.getElementById('services-tabs');
    var stack = document.getElementById('services-image');
    var caption = document.getElementById('services-image-desc');
    if (!container || !stack) return;
    var current = null, captionTimer;

    function largePhoto(item) {
      if (item.photo) return item.photo;
      var img = new Image();
      img.alt = '';
      img.src = item.getAttribute('data-image');
      stack.appendChild(img);
      item.photo = img;
      return img;
    }
    function decoded(img, then) {
      if (img.decode) img.decode().then(then, then); else then();
    }

    function showLarge(item) {
      var img = largePhoto(item);
      decoded(img, function () {
        if (current !== item) return;
        // Newest photo goes on top and fades in over the previous one, so the background never shows through.
        var before = all('img.is-on', stack);
        stack.appendChild(img);
        img.offsetWidth;
        img.classList.add('is-on');
        setTimeout(function () {
          if (current === item) before.forEach(function (b) { if (b !== img) b.classList.remove('is-on'); });
        }, reduce ? 0 : 900);
      });
      var text = item.querySelector('.service-desc p').textContent;
      if (caption.textContent === text) return;
      clearTimeout(captionTimer);
      caption.classList.add('is-changing');
      captionTimer = setTimeout(function () {
        caption.textContent = text;
        caption.classList.remove('is-changing');
      }, reduce ? 0 : 320);
    }

    function showInline(item) {
      var img = item.querySelector('.service-photo img');
      if (!img.getAttribute('src')) img.src = item.getAttribute('data-image');
      decoded(img, function () { img.classList.add('is-on'); });
    }

    function show(item) {
      current = item;
      if (narrow.matches) showInline(item); else showLarge(item);
    }

    var folds = setupFolds(container, '.service-item', always, wide, show);
    var items = folds.items;
    var first = items.filter(function (i) { return i.classList.contains('is-open'); })[0] || items[0];

    // A hover, touch or keyboard focus starts the download a moment before the click.
    items.forEach(function (item) {
      function warm() {
        if (narrow.matches) {
          var img = item.querySelector('.service-photo img');
          if (!img.getAttribute('src')) img.src = item.getAttribute('data-image');
        } else largePhoto(item);
      }
      ['pointerenter', 'pointerdown', 'focusin'].forEach(function (e) { item.addEventListener(e, warm); });
    });

    // The first photo waits until the section is close.
    function begin() { show(current || first); }
    if ('IntersectionObserver' in window) {
      var near = new IntersectionObserver(function (entries) {
        if (entries.some(function (e) { return e.isIntersecting; })) { near.disconnect(); begin(); }
      }, { rootMargin: '600px 0px' });
      near.observe(container);
    } else begin();

    // Rotating a tablet or resizing the window can switch between the two layouts.
    var onLayout = function () {
      var open = items.filter(function (i) { return i.classList.contains('is-open'); });
      if (narrow.matches) { open.forEach(showInline); return; }
      var keep = open.indexOf(current) > -1 ? current : (open[0] || first);
      folds.only(keep);
      show(keep);
    };
    if (narrow.addEventListener) narrow.addEventListener('change', onLayout);
  })();

  // ---------- Sections ease in the first time they are reached ----------
  (function () {
    if (reduce || !('IntersectionObserver' in window)) return;
    var els = all('.possible-panel, .possible-image, .services h2, .services-tabs, .services-image, .stats .eyebrow, .stat-box, .faq h2, .faq-list, .faq-cta-wrap, .contact-inner')
      .filter(function (el) { return el.getBoundingClientRect().top > window.innerHeight; });
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
        e.target.classList.add('is-in');
        seen.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (el) {
      if (el.classList.contains('stat-box')) el.style.transitionDelay = all('.stat-box').indexOf(el) * 110 + 'ms';
      el.classList.add('rise');
      seen.observe(el);
    });
  })();

  // ---------- Menu ----------
  (function () {
    var btn = document.getElementById('nav-menu-btn');
    var drawer = document.getElementById('nav-drawer');
    var overlay = document.getElementById('nav-drawer-overlay');
    var closeBtn = document.getElementById('nav-drawer-close');
    if (!btn || !drawer || !overlay) return;

    // Where the two lines of the logo have to lie to cover the one-line name in the top bar
    var lines = all('.nav-drawer-line', drawer), name = document.querySelector('.nav-logo'), closedAt = -1e4;
    function textBox(node, from, to) {
      var r = document.createRange();
      r.setStart(node, from); r.setEnd(node, to);
      return r.getBoundingClientRect();
    }
    function measure() {
      var bar = name && name.firstChild, at = 0;
      if (!bar) return;
      lines.forEach(function (line) {
        var words = line.firstChild, from = bar.data.indexOf(words.data, at);
        if (from < 0) return;
        at = from + words.data.length;
        line.style.transition = 'none';
        line.style.transform = line.style.translate = 'none';
        var box = line.getBoundingClientRect(), own = textBox(words, 0, words.data.length), goal = textBox(bar, from, at);
        var sx = goal.width / own.width, sy = parseFloat(getComputedStyle(name).fontSize) / parseFloat(getComputedStyle(line).fontSize);
        line.style.setProperty('--sx', sx.toFixed(4));
        line.style.setProperty('--sy', sy.toFixed(4));
        line.style.setProperty('--x', (goal.left - box.left - (own.left - box.left) * sx).toFixed(2) + 'px');
        line.style.setProperty('--y', (goal.top + goal.height / 2 - box.top - (own.top + own.height / 2 - box.top) * sy).toFixed(2) + 'px');
        line.style.transform = line.style.translate = '';
        line.getBoundingClientRect();
        line.style.transition = '';
      });
      drawer.getBoundingClientRect();
    }

    function isOpen() { return btn.getAttribute('aria-expanded') === 'true'; }
    function open() {
      if (Date.now() - closedAt > 800) { drawer.scrollTop = 0; measure(); }
      drawer.classList.add('is-open');
      overlay.classList.add('is-open');
      btn.setAttribute('aria-expanded', 'true');
      document.documentElement.classList.add('menu-open');
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }
    function close() {
      if (!isOpen()) return;
      closedAt = Date.now();
      drawer.scrollTop = 0;
      drawer.classList.remove('is-open');
      overlay.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
      document.documentElement.classList.remove('menu-open');
      btn.focus({ preventScroll: true });
    }

    // The focus ring is for the keyboard only, not for taps
    document.addEventListener('pointerdown', function () { document.documentElement.classList.add('by-tap'); }, { passive: true });
    document.addEventListener('keydown', function () { document.documentElement.classList.remove('by-tap'); });
    btn.addEventListener('click', function () { if (isOpen()) close(); else open(); });
    if (closeBtn) closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', close);
    window.addEventListener('resize', function () { if (isOpen()) measure(); });
    document.addEventListener('keydown', function (e) {
      if (!isOpen()) return;
      if (e.key === 'Escape') { close(); return; }
      if (e.key !== 'Tab') return;
      // Keep Tab inside the open menu
      var f = all('a[href], button', drawer), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  })();

  // ---------- About page contact form ----------
  // Opens the visitor's email app with the message written and addressed to the firm.
  // The address is put together here on submit, so it isn't printed anywhere on the site.
  (function () {
    var form = document.getElementById('contact-form');
    var status = document.getElementById('contact-form-status');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = form.elements['name'].value.trim();
      var email = form.elements['email'].value.trim();
      var message = form.elements['message'].value.trim();
      var to = ['info', 'greymatterws.com'].join(String.fromCharCode(64));
      window.location.href = 'mailto:' + to
        + '?subject=' + encodeURIComponent('New inquiry from ' + name)
        + '&body=' + encodeURIComponent('Name: ' + name + '\nEmail: ' + email + '\n\n' + message);
      if (status) status.textContent = 'Your message is ready in your email app. Press send there and it will reach us.';
    });
  })();
})();
