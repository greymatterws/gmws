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

  // ---------- Header: clear over the hero, solid ink after it ----------
  (function () {
    var nav = document.getElementById('nav');
    var hero = document.getElementById('hero');
    if (!nav || !hero) return;
    var queued = false;
    function update() {
      queued = false;
      nav.classList.toggle('is-solid', hero.getBoundingClientRect().bottom <= nav.offsetHeight + 40);
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    update();
  })();

  // ---------- Folding lists (FAQ, "different in many ways", services) ----------
  // Opening one closes the others. The tapped row stays under the finger while the rest moves.
  function holdInPlace(el) {
    if (reduce) return;
    var top = el.getBoundingClientRect().top, end = performance.now() + 700, stop = false;
    function cancel() { stop = true; }
    window.addEventListener('wheel', cancel, { passive: true, once: true });
    window.addEventListener('touchstart', cancel, { passive: true, once: true });
    (function step(now) {
      if (stop) return;
      var d = el.getBoundingClientRect().top - top;
      if (Math.abs(d) >= 1) window.scrollBy({ top: d, behavior: 'instant' });
      if ((now || 0) < end) requestAnimationFrame(step);
    })();
  }

  function setupFolds(container, itemSel, canCloseAll, onOpen) {
    if (!container) return;
    var items = all(itemSel, container);
    function set(item, open) {
      item.classList.toggle('is-open', open);
      item.querySelector('button').setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    items.forEach(function (item) {
      var btn = item.querySelector('button');
      btn.addEventListener('click', function () {
        var open = item.classList.contains('is-open');
        if (open && !canCloseAll()) return;
        holdInPlace(btn);
        items.forEach(function (other) { if (other !== item) set(other, false); });
        set(item, !open);
        if (!open && onOpen) onOpen(item);
      });
    });
    return items;
  }

  function yes() { return true; }
  setupFolds(document.getElementById('faq-list'), '.faq-item', yes);
  setupFolds(document.getElementById('possible-accordion'), '.accordion-item', yes);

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

    var items = setupFolds(container, '.service-item', function () { return narrow.matches; }, show);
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
      var open = items.filter(function (i) { return i.classList.contains('is-open'); })[0];
      if (open) show(open);
    };
    if (narrow.addEventListener) narrow.addEventListener('change', onLayout);
  })();

  // ---------- Sections ease in the first time they are reached ----------
  (function () {
    if (reduce || !('IntersectionObserver' in window)) return;
    var els = all('.possible-panel, .possible-image, .services h2, .services-tabs, .services-image, .stats .eyebrow, .stat-box, .faq h2, .faq-list, .faq-cta-wrap')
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

    function isOpen() { return btn.getAttribute('aria-expanded') === 'true'; }
    function open() {
      drawer.classList.add('is-open');
      overlay.classList.add('is-open');
      btn.setAttribute('aria-expanded', 'true');
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }
    function close() {
      if (!isOpen()) return;
      drawer.classList.remove('is-open');
      overlay.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
      btn.focus({ preventScroll: true });
    }

    btn.addEventListener('click', function () { if (isOpen()) close(); else open(); });
    if (closeBtn) closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', close);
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
  // Delivered to info@greymatterws.com through formsubmit.co. If that fails for any reason,
  // the visitor gets a ready-written email instead, so the message is never lost.
  (function () {
    var form = document.getElementById('contact-form');
    var status = document.getElementById('contact-form-status');
    if (!form || !status) return;
    var INBOX = 'info@greymatterws.com';
    var btn = form.querySelector('button[type="submit"]');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = form.elements['name'].value.trim();
      var email = form.elements['email'].value.trim();
      var message = form.elements['message'].value.trim();
      if (!name || !email || !message) { status.textContent = 'Please fill in all three fields.'; return; }
      var subject = 'New inquiry from ' + name;

      btn.disabled = true;
      btn.textContent = 'Sending…';
      status.textContent = '';
      var ctl = 'AbortController' in window ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 15000);

      fetch('https://formsubmit.co/ajax/' + INBOX, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          name: name, email: email, message: message,
          _subject: subject, _template: 'table', _honey: form.elements['_honey'].value
        }),
        signal: ctl ? ctl.signal : undefined
      }).then(function (r) {
        return r.json().then(function (d) {
          if (!r.ok || String(d.success) !== 'true') throw new Error(d.message || 'not delivered');
        });
      }).then(function () {
        form.reset();
        status.textContent = 'Thank you. Your message is on its way, and we will be in touch.';
      }).catch(function () {
        var link = document.createElement('a');
        link.href = 'mailto:' + INBOX + '?subject=' + encodeURIComponent(subject)
          + '&body=' + encodeURIComponent('Name: ' + name + '\nEmail: ' + email + '\n\n' + message);
        link.textContent = 'send it by email';
        status.textContent = 'That did not go through. Please ';
        status.appendChild(link);
        status.appendChild(document.createTextNode(' or call (469) 225-0530. Your message is still here.'));
      }).then(function () {
        clearTimeout(timer);
        btn.disabled = false;
        btn.textContent = 'Send message';
      });
    });
  })();
})();
