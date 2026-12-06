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

  // Accordions: opening one closes the others.
  document.querySelectorAll('[data-one-open]').forEach(function (group) {
    group.addEventListener('toggle', function (e) {
      if (!e.target.open) return;
      group.querySelectorAll('details[open]').forEach(function (d) { if (d !== e.target) d.open = false; });
    }, true);
  });

  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
