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
  // oneAtATime() says whether opening a row closes the others. Every change goes through glide(), below.
  function setupFolds(container, itemSel, oneAtATime, keepOneOpen, onOpen) {
    if (!container) return;
    var items = all(itemSel, container), glide = makeGlide(container, items);
    function set(item, open) {
      item.classList.toggle('is-open', open);
      item.querySelector('button').setAttribute('aria-expanded', open ? 'true' : 'false');
      item.querySelector('.fold').inert = !open;
    }
    items.forEach(function (item) { set(item, item.classList.contains('is-open')); });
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

  // The page is laid out once, in its final state, and everything that changed place then slides from where it
  // was to where it is using transforms only. The browser runs those off the main thread, so the motion stays
  // smooth however busy the page is. On phones the page is also scrolled once, in that same step, by whatever
  // closed above the tapped title, so the title stays under the finger.
  function makeGlide(container, items) {
    var root = document.documentElement, section = container.closest('section'), running = null;
    var folds = items.map(function (item) { return item.querySelector('.fold'); });
    var smooth = 'cubic-bezier(.35, 0, .1, 1)';
    if (!container.animate || !section || !('inert' in container)) return function (item, change) { change(); };
    container.classList.add('glides');

    // The rows, and every block beside or around the list, up to the whole page
    var blocks = items.slice(), before = null, after = null;
    for (var el = container; el !== document.body; el = el.parentElement) {
      all(':scope > *', el.parentElement).forEach(function (other) {
        if (other === el || /^(SCRIPT|STYLE)$/.test(other.tagName) || getComputedStyle(other).position === 'fixed') return;
        blocks.push(other);
        if (el === section && other.tagName !== 'NAV' && other.offsetHeight) {
          if (other.compareDocumentPosition(section) & 4) before = other; else if (!after) after = other;
        }
      });
    }
    function tops() { return blocks.map(function (b) { return b.getBoundingClientRect().top; }); }
    function shift(el) {
      var m = getComputedStyle(el).transform.match(/matrix\((.+)\)/);
      return m ? parseFloat(m[1].split(',')[5]) : 0;
    }
    function clear() {
      if (!running) return;
      var old = running;
      running = null;
      old.folds.forEach(function (fold) { fold.removeAttribute('style'); });
      section.style.boxShadow = '';
      old.moves.forEach(function (move) { move.cancel(); });
    }

    return function (item, change) {
      // Where everything is right now, even halfway through the last motion
      var was = tops(), title = item.querySelector('button'), titleWas = title.getBoundingClientRect().top;
      var seen = folds.map(function (fold, i) {
        var inMotion = running && running.folds.indexOf(fold) > -1, open = items[i].classList.contains('is-open');
        return {
          height: inMotion ? Math.max(0, fold.offsetHeight + shift(fold)) : open ? fold.offsetHeight : 0,
          opacity: inMotion ? +getComputedStyle(fold.firstElementChild).opacity : open ? 1 : 0
        };
      });
      clear();
      // A panel that is closing stays visible, lifted out of the layout, until it is covered
      var place = folds.map(function (fold) { return { top: fold.offsetTop, left: fold.offsetLeft, width: fold.offsetWidth }; });
      change();
      var ends = folds.map(function (fold, i) { return items[i].classList.contains('is-open') ? fold.offsetHeight : 0; });
      if (reduce) return;
      var lifted = [];
      folds.forEach(function (fold, i) {
        if (ends[i] || seen[i].height < 1) return;
        fold.style.cssText = 'position:absolute;visibility:visible;opacity:1;grid-template-rows:1fr;top:' + place[i].top + 'px;left:' + place[i].left + 'px;width:' + place[i].width + 'px';
        lifted.push(i);
      });
      if (narrow.matches) {
        var drift = Math.round(title.getBoundingClientRect().top - titleWas);
        if (drift) {
          root.style.scrollBehavior = 'auto';
          window.scrollTo(0, window.pageYOffset + drift);
          root.style.scrollBehavior = '';
        }
      }

      var now = tops(), view = window.innerHeight, far = 0, moves = [], moving = [];
      var gaps = was.map(function (top, i) { return top - now[i]; });
      folds.forEach(function (fold, i) { far = Math.max(far, Math.abs(ends[i] - seen[i].height)); });
      var timing = { duration: Math.max(420, Math.min(620, 400 + far * .5)), easing: smooth, fill: 'both' };
      function move(el, from, to) {
        var m = el.animate([{ transform: 'translate3d(0,' + from + 'px,0)' }, { transform: 'translate3d(0,' + to + 'px,0)' }], timing);
        moves.push(m);
        return m;
      }
      blocks.forEach(function (block, i) {
        if (Math.abs(gaps[i]) < .5) return;
        var high = Math.min(was[i], now[i]), low = Math.max(was[i], now[i]) + block.offsetHeight;
        if (low < -60 || high > view + 60) return;
        move(block, gaps[i], 0);
      });
      // Each panel is a window whose lower edge travels with the next row while the words inside hold still
      folds.forEach(function (fold, i) {
        var full = ends[i] || (lifted.indexOf(i) > -1 ? fold.offsetHeight : 0), inner = fold.firstElementChild;
        if (!full || Math.abs(ends[i] - seen[i].height) < .5) return;
        fold.style.overflow = 'hidden';
        moving.push(fold);
        move(fold, seen[i].height - full, ends[i] - full);
        move(inner, full - seen[i].height, full - ends[i]);
        moves.push(inner.animate([{ opacity: seen[i].opacity }, { opacity: ends[i] ? 1 : 0 }], {
          duration: timing.duration * (ends[i] ? .9 : .6), easing: 'ease-out', fill: 'both'
        }));
      });
      if (!moves.length) return;
      // Keep the section's own colour behind the blocks that are still travelling
      var up = before ? Math.max(0, -gaps[blocks.indexOf(before)]) : 0, down = after ? Math.max(0, gaps[blocks.indexOf(after)]) : 0;
      var colour = getComputedStyle(section).backgroundColor;
      if (up || down) section.style.boxShadow = '0 ' + -Math.ceil(up) + 'px 0 ' + colour + ', 0 ' + Math.ceil(down) + 'px 0 ' + colour;
      var mine = running = { moves: moves, folds: moving };
      moves[0].onfinish = function () { if (running === mine) clear(); };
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
    var current = null, captionTimer, captionGoal = caption.textContent;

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
      if (captionGoal === text) return;
      captionGoal = text;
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

    // The photos wait until the section is close. On phones the rest then load quietly one by one,
    // so a photo is already there when its row opens.
    function begin() {
      show(current || first);
      if (!narrow.matches) return;
      items.reduce(function (queue, item) {
        return queue.then(function () {
          showInline(item);
          var img = item.querySelector('.service-photo img');
          return img.decode ? img.decode().catch(function () {}) : null;
        });
      }, Promise.resolve());
    }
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

  // ---------- Hero photo: fades in if it is still on its way when the page appears ----------
  (function () {
    var photo = document.getElementById('hero-bg');
    if (!photo || reduce || photo.complete || !photo.decode || document.documentElement.classList.contains('intro')) return;
    photo.style.opacity = '0';
    function show() { photo.style.transition = 'opacity .9s var(--soft)'; photo.style.opacity = ''; }
    photo.decode().then(show, show);
  })();

  // ---------- Client portal and questionnaire: fetched a moment before they are needed ----------
  (function () {
    var done = {};
    function warm(page) {
      if (done[page]) return;
      done[page] = true;
      ['/cp/assets/gmws-logo-white.png', '/cp/assets/halftone-diamond.svg'].forEach(function (src) { new Image().src = src; });
      var link = document.createElement('link');
      link.rel = 'prefetch';
      link.href = page;
      document.head.appendChild(link);
    }
    function watch(els, page) {
      els.forEach(function (el) {
        ['pointerenter', 'pointerdown', 'focus'].forEach(function (e) { el.addEventListener(e, function () { warm(page); }); });
      });
    }
    watch(all('a[href="/cp/"]').concat(all('#nav-menu-btn')), '/cp/');
    watch(all('a[href="/start"]'), '/start');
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
