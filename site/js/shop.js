// Redwood Builds shop: product grid, product view (color, size, quantity), cart and Stripe checkout.
// Products come from /api/shop/products (the Printful store). The cart is kept in this browser only.
(function () {
  var KEY = 'rb-cart-v1';
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  function save(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* private mode */ } }
  function money(cents, cur) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: (cur || 'usd').toUpperCase(), minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  // ---------- thank-you page ----------
  if (document.querySelector('.thanks')) {
    save([]);
    var sid = new URLSearchParams(location.search).get('session_id');
    if (sid) fetch('/api/shop/summary?session_id=' + encodeURIComponent(sid)).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (d && d.name) document.querySelector('.thanks .who').textContent = ', ' + d.name;
    }).catch(function () {});
    return;
  }

  var grid = document.querySelector('.shop-grid');
  if (!grid) return;
  var note = document.querySelector('.shop-note');
  var products = [], variants = {}, demo = false;
  var cart = load();

  // ---------- grid ----------
  fetch('/api/shop/products').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    demo = !!d.demo;
    products = d.products || [];
    products.forEach(function (p) { p.variants.forEach(function (v) { variants[v.id] = { p: p, v: v }; }); });
    cart = cart.filter(function (c) { return variants[c.id]; });
    save(cart);
    grid.textContent = '';
    if (demo) { note.hidden = false; note.textContent = 'Preview: these are sample products. The real sweatshirts show here once the Printful store is connected.'; }
    if (!products.length) { note.hidden = false; note.textContent = 'New gear is on the way. Check back soon.'; }
    products.forEach(function (p, i) {
      var card = el('button', 'shop-card rv');
      card.type = 'button';
      card.style.transitionDelay = (i % 3) * 80 + 'ms';
      var pic = el('div', 'pic'), img = el('img');
      img.src = p.image; img.alt = p.name; img.width = 600; img.height = 600; img.loading = 'lazy';
      pic.appendChild(img);
      var colors = uniq(p.variants.map(function (v) { return v.color; })).filter(Boolean);
      var txt = el('div', 'txt');
      txt.appendChild(el('h2', null, p.name));
      var meta = el('p', 'meta');
      meta.appendChild(el('span', 'price', (hasRange(p) ? 'From ' : '') + money(p.priceFrom, p.currency)));
      if (colors.length > 1) meta.appendChild(el('span', 'cols', colors.length + ' colors'));
      txt.appendChild(meta);
      card.appendChild(pic); card.appendChild(txt);
      card.addEventListener('click', function () { openProduct(p); });
      grid.appendChild(card);
      requestAnimationFrame(function () { requestAnimationFrame(function () { card.classList.add('in'); }); });
    });
    drawCart();
    var want = location.hash.slice(1);
    if (want) products.forEach(function (p) { if (String(p.id) === want) openProduct(p); });
  }).catch(function () {
    grid.textContent = '';
    note.hidden = false;
    note.textContent = 'The shop could not load right now. Please try again in a minute, or send us a message below.';
  });

  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
  function hasRange(p) { return p.variants.some(function (v) { return v.price !== p.priceFrom; }); }

  // ---------- product view ----------
  var sp = document.querySelector('.sp'), spImg = sp.querySelector('.sp-pic img');
  var qIn = sp.querySelector('#sp-q'), spMsg = sp.querySelector('.sp-msg'), lastFocus = null;
  var cur = null, pick = { color: '', size: '' };

  function chip(label, on, disabled, fn) {
    var b = el('button', 'chip' + (on ? ' on' : ''));
    b.type = 'button';
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (disabled) { b.classList.add('off'); b.setAttribute('aria-disabled', 'true'); }
    b.appendChild(document.createTextNode(label));
    b.addEventListener('click', fn);
    return b;
  }
  function chosen() {
    return cur && cur.variants.filter(function (v) { return v.color === pick.color && v.size === pick.size; })[0];
  }
  function drawProduct() {
    var p = cur, colors = uniq(p.variants.map(function (v) { return v.color; }));
    var inColor = p.variants.filter(function (v) { return v.color === pick.color; });
    var sizes = uniq(inColor.map(function (v) { return v.size; }));
    if (sizes.indexOf(pick.size) < 0) pick.size = '';
    var cWrap = sp.querySelector('.sp-colors'), sWrap = sp.querySelector('.sp-sizes');
    cWrap.hidden = colors.length < 2 && !colors[0];
    cWrap.querySelector('legend span').textContent = pick.color;
    var cc = cWrap.querySelector('.chips'); cc.textContent = '';
    colors.forEach(function (c) { cc.appendChild(chip(c, c === pick.color, false, function () { pick.color = c; drawProduct(); })); });
    sWrap.hidden = sizes.length < 2 && !sizes[0];
    if (sWrap.hidden && sizes.length) pick.size = sizes[0];
    var sc = sWrap.querySelector('.chips'); sc.textContent = '';
    sizes.forEach(function (s) {
      var v = inColor.filter(function (x) { return x.size === s; })[0];
      sc.appendChild(chip(s + (v.soldOut ? ' (sold out)' : ''), s === pick.size, v.soldOut, function () { if (!v.soldOut) { pick.size = s; drawProduct(); } }));
    });
    var v = chosen();
    var img = (v && v.image) || (inColor[0] && inColor[0].image) || p.image;
    if (spImg.getAttribute('src') !== img) { spImg.src = img; }
    spImg.alt = p.name + (pick.color ? ' in ' + pick.color : '');
    sp.querySelector('.sp-price').textContent = v ? money(v.price, v.currency) : (hasRange(p) ? 'From ' : '') + money(p.priceFrom, p.currency);
    spMsg.textContent = '';
  }
  function openProduct(p) {
    cur = p; lastFocus = document.activeElement;
    var first = p.variants.filter(function (v) { return !v.soldOut; })[0] || p.variants[0];
    pick = { color: first.color, size: '' };
    qIn.value = 1;
    sp.querySelector('#sp-name').textContent = p.name;
    drawProduct();
    sp.hidden = false;
    document.body.classList.add('locked');
    if (!still) sp.querySelector('.sp-box').animate({ opacity: [0, 1], transform: ['translateY(16px) scale(.98)', 'none'] }, { duration: 320, easing: 'cubic-bezier(.22,.8,.25,1)' });
    sp.querySelector('.sp-x').focus();
    history.replaceState(null, '', '#' + p.id);
  }
  function closeProduct() {
    sp.hidden = true; document.body.classList.remove('locked');
    history.replaceState(null, '', location.pathname);
    if (lastFocus) lastFocus.focus();
  }
  sp.querySelector('.sp-x').addEventListener('click', closeProduct);
  sp.querySelector('.sp-back').addEventListener('click', closeProduct);
  sp.querySelectorAll('.stepper button').forEach(function (b) {
    b.addEventListener('click', function () { qIn.value = Math.min(10, Math.max(1, (parseInt(qIn.value, 10) || 1) + Number(b.dataset.d))); });
  });
  sp.querySelector('.sp-add').addEventListener('click', function () {
    var v = chosen();
    if (!v) { spMsg.textContent = 'Please pick a size.'; spMsg.className = 'sp-msg err'; return; }
    var q = Math.min(10, Math.max(1, parseInt(qIn.value, 10) || 1));
    var line = cart.filter(function (c) { return c.id === v.id; })[0];
    if (line) line.qty = Math.min(10, line.qty + q); else cart.push({ id: v.id, qty: q });
    save(cart); drawCart();
    closeProduct();
    openCart();
  });

  // ---------- cart ----------
  var fab = document.querySelector('.cart-fab'), drawer = document.querySelector('.cart');
  var list = drawer.querySelector('.cart-list'), cMsg = drawer.querySelector('.cart-msg'), go = drawer.querySelector('.cart-go');
  function drawCart() {
    var n = 0, sub = 0, curr = 'usd';
    list.textContent = '';
    cart.forEach(function (c) {
      var hit = variants[c.id]; if (!hit) return;
      n += c.qty; sub += c.qty * hit.v.price; curr = hit.v.currency;
      var li = el('li', 'cart-line');
      var im = el('img'); im.src = hit.v.image || hit.p.image; im.alt = ''; im.width = 80; im.height = 80;
      var mid = el('div', 'mid');
      mid.appendChild(el('b', null, hit.p.name));
      mid.appendChild(el('span', null, [hit.v.color, hit.v.size].filter(Boolean).join(' · ')));
      var st = el('div', 'stepper sm');
      [['-1', '−', 'One less'], ['1', '+', 'One more']].forEach(function (d, i) {
        var b = el('button', null, d[1]); b.type = 'button'; b.setAttribute('aria-label', d[2]);
        b.addEventListener('click', function () { c.qty += Number(d[0]); if (c.qty < 1) cart.splice(cart.indexOf(c), 1); c.qty = Math.min(10, c.qty); save(cart); drawCart(); });
        if (i === 1) st.appendChild(el('span', 'q', String(c.qty)));
        st.appendChild(b);
      });
      mid.appendChild(st);
      li.appendChild(im); li.appendChild(mid); li.appendChild(el('span', 'amt', money(c.qty * hit.v.price, hit.v.currency)));
      list.appendChild(li);
    });
    if (!n) list.appendChild(el('li', 'cart-empty', 'Your cart is empty.'));
    drawer.querySelector('.cart-sub b').textContent = money(sub, curr);
    fab.querySelector('.n').textContent = n;
    fab.hidden = !n;
    go.disabled = !n;
  }
  function openCart() {
    drawer.hidden = false; document.body.classList.add('locked'); cMsg.textContent = '';
    if (!still) drawer.querySelector('.cart-box').animate({ transform: ['translateX(100%)', 'none'] }, { duration: 360, easing: 'cubic-bezier(.22,.8,.25,1)' });
    drawer.querySelector('.cart-x').focus();
  }
  function closeCart() { drawer.hidden = true; document.body.classList.remove('locked'); fab.focus(); }
  fab.addEventListener('click', openCart);
  drawer.querySelector('.cart-x').addEventListener('click', closeCart);
  drawer.querySelector('.cart-back').addEventListener('click', closeCart);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!sp.hidden) closeProduct(); else if (!drawer.hidden) closeCart();
  });

  go.addEventListener('click', function () {
    if (demo) { cMsg.className = 'cart-msg'; cMsg.textContent = 'Checkout turns on once the shop is connected to Printful and Stripe. This is a preview.'; return; }
    go.disabled = true; cMsg.className = 'cart-msg'; cMsg.textContent = 'Opening secure checkout…';
    fetch('/api/shop/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: cart }) })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok || !d.url) throw new Error(d.error || r.status); return d; }); })
      .then(function (d) { location.href = d.url; })
      .catch(function (e) {
        go.disabled = false; cMsg.className = 'cart-msg err';
        cMsg.textContent = String(e.message) === 'bad_item'
          ? 'Something in your cart just sold out or changed. Please remove it and try again.'
          : 'Checkout could not open right now. Please try again, or send us a message below.';
      });
  });
})();
