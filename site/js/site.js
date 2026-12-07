// Redwood Builds: menu, one-open accordions, scroll reveals, number count-up, contact form.
(function () {
  var burger = document.querySelector('.burger');
  if (burger) {
    burger.addEventListener('click', function () {
      var open = document.body.classList.toggle('menu-open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    document.querySelectorAll('.nav a').forEach(function (a) {
      a.addEventListener('click', function () { document.body.classList.remove('menu-open'); burger.setAttribute('aria-expanded', 'false'); });
    });
  }
  // Highlight the page you are on in the menu and footer.
  var path = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  document.querySelectorAll('.nav a, .quick a').forEach(function (a) {
    var href = a.getAttribute('href');
    if (href === path || (path === '/' && href === '/')) a.setAttribute('aria-current', 'page');
  });

  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EASE = 'cubic-bezier(.22,.8,.25,1)';

  // Accordions: smooth open and close; opening one closes the others.
  function accAnim(d, open) {
    var body = d.querySelector('.body');
    if (still || !body || !body.animate) { d.open = open; return; }
    var from = d.offsetHeight;
    if (d._anim) { d._anim.cancel(); d._anim = null; body.getAnimations().forEach(function (x) { x.cancel(); }); }
    if (open) d.open = true;
    d.classList.toggle('closing', !open);
    var to = open ? d.offsetHeight : d.querySelector('summary').offsetHeight + (d.offsetHeight - d.clientHeight);
    d.style.overflow = 'hidden';
    var a = d.animate({ height: [from + 'px', to + 'px'] }, { duration: open ? 460 : 340, easing: EASE });
    if (open) body.animate({ opacity: [0, 1], transform: ['translateY(-8px)', 'none'] }, { duration: 420, delay: 60, easing: EASE, fill: 'backwards' });
    else body.animate({ opacity: [1, 0] }, { duration: 200, easing: 'ease-out', fill: 'forwards' });
    d._anim = a;
    a.onfinish = function () {
      d._anim = null; d.style.height = ''; d.style.overflow = ''; d.classList.remove('closing');
      if (!open) { d.open = false; body.getAnimations().forEach(function (x) { x.cancel(); }); }
    };
  }
  // What we do: the photo follows the service that is open.
  function svcPic(k) {
    var box = document.querySelector('.svc-pic'); if (!box) return;
    var next = box.querySelector('img[data-k="' + k + '"]'); if (!next || next.classList.contains('on')) return;
    box.querySelectorAll('img.on').forEach(function (i) { i.classList.remove('on'); });
    next.classList.add('on');
  }
  document.querySelectorAll('[data-one-open]').forEach(function (group) {
    group.querySelectorAll('details > summary').forEach(function (s) {
      s.addEventListener('click', function (e) {
        e.preventDefault();
        var d = s.parentNode, open = !d.open || d.classList.contains('closing');
        if (open) group.querySelectorAll('details[open]').forEach(function (o) { if (o !== d && !o.classList.contains('closing')) accAnim(o, false); });
        accAnim(d, open);
        if (open && d.dataset.k) svcPic(d.dataset.k);
      });
    });
  });

  // Fade things in as they scroll into view.
  var rv = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window && !still) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('in'); });

  // Count the stats up from 0.
  var nums = document.querySelectorAll('[data-count]');
  if ('IntersectionObserver' in window && !still) {
    var co = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        co.unobserve(e.target);
        var el = e.target, to = +el.dataset.count, suf = el.dataset.suffix || '', t0 = null;
        function step(t) { if (!t0) t0 = t; var p = Math.min(1, (t - t0) / 1400); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))) + suf; if (p < 1) requestAnimationFrame(step); }
        el.textContent = '0' + suf; requestAnimationFrame(step);
      });
    }, { threshold: .4 });
    nums.forEach(function (n) { co.observe(n); });
  }

  // Projects: tap a project to open its photos.
  var cases = document.querySelectorAll('.cases.list .case');
  if (cases.length) {
    var pv = document.createElement('div');
    pv.className = 'pv'; pv.hidden = true;
    pv.innerHTML = '<div class="pv-back"></div><div class="pv-box" role="dialog" aria-modal="true" aria-labelledby="pv-t">' +
      '<button type="button" class="pv-x" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '<div class="pv-stage"><div class="pv-frame"></div>' +
      '<button type="button" class="pv-nav prev" aria-label="Previous photo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button>' +
      '<button type="button" class="pv-nav next" aria-label="Next photo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button>' +
      '<span class="pv-count"></span></div>' +
      '<div class="pv-side"><h3 id="pv-t"></h3><p></p><div class="pv-thumbs"></div></div></div>';
    document.body.appendChild(pv);
    var box = pv.querySelector('.pv-box'), frame = pv.querySelector('.pv-frame'), thumbs = pv.querySelector('.pv-thumbs');
    var count = pv.querySelector('.pv-count'), photos = [], at = 0, from = null, last = null;

    function show(i, dir) {
      if (!photos.length) return;
      at = (i + photos.length) % photos.length;
      var img = document.createElement('img');
      img.src = photos[at].src; img.alt = photos[at].alt;
      var old = frame.querySelector('img:not(.leaving)');
      frame.appendChild(img);
      if (old && !still && dir) {
        old.classList.add('leaving');
        old.animate({ opacity: [1, 0], transform: ['none', 'translateX(' + (-40 * dir) + 'px)'] }, { duration: 320, easing: EASE }).onfinish = function () { old.remove(); };
        img.animate({ opacity: [0, 1], transform: ['translateX(' + (40 * dir) + 'px)', 'none'] }, { duration: 380, easing: EASE });
      } else if (old) old.remove();
      count.textContent = (at + 1) + ' / ' + photos.length;
      thumbs.querySelectorAll('button').forEach(function (b, k) { b.setAttribute('aria-current', k === at ? 'true' : 'false'); });
    }
    function open(card, i) {
      var tpl = card.querySelector('template.photos');
      photos = Array.prototype.map.call(tpl.content.querySelectorAll('img'), function (x) { return { src: x.getAttribute('src'), alt: x.getAttribute('alt') }; });
      pv.querySelector('h3').textContent = card.querySelector('h3').textContent;
      pv.querySelector('.pv-side p').textContent = card.querySelector('p').textContent;
      thumbs.innerHTML = '';
      photos.forEach(function (ph, k) {
        var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Photo ' + (k + 1));
        b.innerHTML = '<img alt="">'; b.firstChild.src = ph.src;
        b.addEventListener('click', function () { if (k !== at) show(k, k > at ? 1 : -1); });
        thumbs.appendChild(b);
      });
      pv.classList.toggle('one', photos.length < 2);
      frame.innerHTML = '';
      show(i || 0, 0);
      last = document.activeElement; from = card.querySelector('.case-pic img');
      pv.hidden = false; document.documentElement.classList.add('pv-on');
      if (!still) {
        var r = from.getBoundingClientRect(), b2 = box.getBoundingClientRect();
        box.animate({ transform: ['translate(' + (r.left + r.width / 2 - b2.left - b2.width / 2) + 'px,' + (r.top + r.height / 2 - b2.top - b2.height / 2) + 'px) scale(' + Math.max(.2, r.width / b2.width) + ')', 'none'], opacity: [.4, 1], borderRadius: ['20px', getComputedStyle(box).borderRadius] }, { duration: 520, easing: EASE });
        pv.querySelector('.pv-back').animate({ opacity: [0, 1] }, { duration: 400, easing: 'ease-out' });
        pv.querySelector('.pv-side').animate({ opacity: [0, 1], transform: ['translateY(14px)', 'none'] }, { duration: 460, delay: 180, easing: EASE, fill: 'backwards' });
      }
      pv.querySelector('.pv-x').focus({ preventScroll: true });
    }
    function close() {
      if (pv.hidden || pv.classList.contains('out')) return;
      function done() { pv.hidden = true; pv.classList.remove('out'); document.documentElement.classList.remove('pv-on'); if (last) last.focus({ preventScroll: true }); }
      if (still) return done();
      pv.classList.add('out');
      pv.querySelector('.pv-back').animate({ opacity: [1, 0] }, { duration: 300, easing: 'ease-in', fill: 'forwards' });
      box.animate({ opacity: [1, 0], transform: ['none', 'scale(.94) translateY(16px)'] }, { duration: 300, easing: 'ease-in', fill: 'forwards' }).onfinish = function () {
        box.getAnimations().forEach(function (a) { a.cancel(); }); pv.querySelector('.pv-back').getAnimations().forEach(function (a) { a.cancel(); }); done();
      };
    }
    cases.forEach(function (card) {
      card.querySelectorAll('.pv-open').forEach(function (b) { b.addEventListener('click', function () { open(card, 0); }); });
    });
    pv.querySelector('.pv-x').addEventListener('click', close);
    pv.querySelector('.pv-back').addEventListener('click', close);
    pv.querySelector('.prev').addEventListener('click', function () { show(at - 1, -1); });
    pv.querySelector('.next').addEventListener('click', function () { show(at + 1, 1); });
    document.addEventListener('keydown', function (e) {
      if (pv.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft' && photos.length > 1) show(at - 1, -1);
      else if (e.key === 'ArrowRight' && photos.length > 1) show(at + 1, 1);
      else if (e.key === 'Tab') {
        var f = Array.prototype.filter.call(box.querySelectorAll('button'), function (b) { return b.offsetParent; });
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    var sx = null;
    frame.addEventListener('pointerdown', function (e) { sx = e.clientX; });
    frame.addEventListener('pointerup', function (e) {
      if (sx === null || photos.length < 2) return;
      var dx = e.clientX - sx; sx = null;
      if (Math.abs(dx) > 40) show(at + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    });
    // "See This Project" on the home page opens that project's photos.
    var hit = location.hash && document.getElementById(location.hash.slice(1));
    if (hit && hit.classList.contains('case')) setTimeout(function () { open(hit, 0); }, 500);
  }

  // Photo strip: swipe, drag or use the arrows; it never moves by itself.
  var tk = document.querySelector('.ticker-track');
  if (tk) {
    var prevB = document.querySelector('.tk-nav.prev'), nextB = document.querySelector('.tk-nav.next');
    function step() { var im = tk.querySelector('img'); return im ? im.offsetWidth + parseFloat(getComputedStyle(tk).columnGap || 30) : 400; }
    function by(dir) { var n = Math.max(1, Math.floor((tk.clientWidth * .8) / step())); tk.scrollBy({ left: dir * n * step(), behavior: still ? 'auto' : 'smooth' }); }
    function upd() { prevB.disabled = tk.scrollLeft < 8; nextB.disabled = tk.scrollLeft > tk.scrollWidth - tk.clientWidth - 8; }
    prevB.addEventListener('click', function () { by(-1); });
    nextB.addEventListener('click', function () { by(1); });
    tk.addEventListener('scroll', upd, { passive: true }); window.addEventListener('resize', upd); upd();
    tk.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { e.preventDefault(); by(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); by(-1); } });
    var dx = null, sl = 0, moved = false;
    tk.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') return; dx = e.clientX; sl = tk.scrollLeft; moved = false; });
    window.addEventListener('pointermove', function (e) {
      if (dx === null) return;
      if (!moved && Math.abs(e.clientX - dx) > 4) { moved = true; tk.classList.add('drag'); }
      if (moved) tk.scrollLeft = sl - (e.clientX - dx);
    });
    window.addEventListener('pointerup', function () {
      if (dx === null) return; dx = null;
      if (moved) { var left = tk.scrollLeft; tk.classList.remove('drag'); tk.scrollLeft = left; var s2 = step(); tk.scrollTo({ left: Math.round(left / s2) * s2, behavior: still ? 'auto' : 'smooth' }); }
    });
  }

  document.querySelectorAll('[data-year]').forEach(function (y) { y.textContent = new Date().getFullYear(); });

  // Contact form: sends to /api/contact; falls back to opening an email if that isn't set up.
  var form = document.querySelector('form.cf');
  if (form) {
    var msg = form.querySelector('.msg'), btn = form.querySelector('button');
    function say(t, ok) { msg.textContent = t; msg.className = 'msg ' + (ok ? 'ok' : 'err'); }
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var d = Object.fromEntries(new FormData(form));
      if (!d.name.trim() || !d.message.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email.trim())) {
        say('Please fill in your name, a valid email and a message.', false); return;
      }
      btn.disabled = true; btn.textContent = 'Sending…';
      fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function () { form.reset(); say('Thanks! Your message was sent. We’ll get back to you soon.', true); })
        .catch(function () {
          var body = d.message + '\n\n' + d.name + (d.phone ? '\n' + d.phone : '') + '\n' + d.email;
          location.href = 'mailto:jeremiah@redwood-builds.com?subject=' + encodeURIComponent('Website inquiry from ' + d.name) + '&body=' + encodeURIComponent(body);
          say('Your email app should open with your message ready to send. If it doesn’t, email jeremiah@redwood-builds.com or call 218 340 8350.', true);
        })
        .finally(function () { btn.disabled = false; btn.textContent = 'Send message'; });
    });
  }
})();
