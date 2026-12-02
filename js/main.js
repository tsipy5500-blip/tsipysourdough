/* תפריט לנייד + בקרת גודל טקסט. אין כאן שום תלות חיצונית ואין איסוף נתונים. */
(function () {
  'use strict';
  var root = document.documentElement;

  /* ---------- תפריט בנייד ---------- */
  var toggle = document.getElementById('menu-toggle');
  var nav = document.getElementById('main-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  /* ---------- גודל טקסט ---------- */
  var KEY = 'tzipi-text-size';
  var sizes = { normal: '', large: 'text-large', xlarge: 'text-xlarge' };
  var buttons = document.querySelectorAll('[data-text-size]');

  function apply(size) {
    root.classList.remove('text-large', 'text-xlarge');
    if (sizes[size]) { root.classList.add(sizes[size]); }
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-pressed', buttons[i].getAttribute('data-text-size') === size ? 'true' : 'false');
    }
    try { localStorage.setItem(KEY, size); } catch (e) { /* אין אחסון זמין, זה בסדר */ }
  }

  var saved = 'normal';
  try { saved = localStorage.getItem(KEY) || 'normal'; } catch (e) { /* ממשיכים בלי אחסון */ }
  if (!sizes.hasOwnProperty(saved)) { saved = 'normal'; }
  apply(saved);

  for (var i = 0; i < buttons.length; i++) {
    buttons[i].addEventListener('click', function (ev) {
      apply(ev.currentTarget.getAttribute('data-text-size'));
    });
  }
})();

/* ---------- קרוסלות: כפתורים וחיצים. בלי תנועה אוטומטית ---------- */
(function () {
  'use strict';
  document.querySelectorAll('[data-carousel]').forEach(function (c) {
    var track = c.querySelector('.car-track');
    if (!track) { return; }
    function step() { var f = track.querySelector('li'); return f ? f.getBoundingClientRect().width + 16 : 300; }
    c.querySelectorAll('.car-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        /* בעברית (RTL) גלילה "קדימה" היא שמאלה; בשפות משמאל לימין היא ימינה */
        var dir = parseInt(b.getAttribute('data-dir'), 10);
        var rtl = window.getComputedStyle(track).direction === 'rtl';
        track.scrollBy({ left: (rtl ? -dir : dir) * step(), behavior: 'smooth' });
      });
    });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { track.scrollBy({ left: -step(), behavior: 'smooth' }); e.preventDefault(); }
      if (e.key === 'ArrowRight') { track.scrollBy({ left: step(), behavior: 'smooth' }); e.preventDefault(); }
    });
  });
})();

/* ---------- התאמות נגישות: כפתור פתיחה, והגדרות שנשמרות בדפדפן בלבד ---------- */
(function () {
  'use strict';
  var root = document.documentElement;
  var open = document.getElementById('a11y-open');
  var panel = document.getElementById('a11y-panel');
  if (!open || !panel) { return; }
  var KEY = 'tzipi-a11y';
  var flags = { contrast: 'a11y-contrast', links: 'a11y-links', font: 'a11y-font', motion: 'a11y-nomotion' };
  var state = {};
  try { state = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { state = {}; }

  function render() {
    Object.keys(flags).forEach(function (k) {
      var on = !!state[k];
      root.classList.toggle(flags[k], on);
      var b = panel.querySelector('[data-a11y="' + k + '"]');
      if (b) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    });
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* בלי אחסון זה בסדר */ }
  }
  open.addEventListener('click', function () {
    var show = panel.hasAttribute('hidden');
    if (show) { panel.removeAttribute('hidden'); } else { panel.setAttribute('hidden', ''); }
    open.setAttribute('aria-expanded', show ? 'true' : 'false');
  });
  panel.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { panel.setAttribute('hidden', ''); open.setAttribute('aria-expanded', 'false'); open.focus(); }
  });
  panel.querySelectorAll('[data-a11y]').forEach(function (b) {
    b.addEventListener('click', function () {
      var k = b.getAttribute('data-a11y');
      if (k === 'reset') {
        state = {};
        var normal = document.querySelector('[data-text-size="normal"]');
        if (normal) { normal.click(); }
      } else { state[k] = !state[k]; }
      render();
    });
  });
  render();
})();

/* ---------- טופס הרשמה לעדכונים (חלון קופץ) ----------
   - מופיע רק כשמוגדרת כתובת קליטה (data-endpoint בטופס), או בתצוגה מקדימה עם ?popup=preview
   - מופיע אחרי כ-15 שניות או גלילה של כשליש מהעמוד, ולא מציק: סגירה נזכרת ל-30 יום
   - נגיש: פוקוס לתוך החלון, Escape סוגר, מקלדת וקורא מסך נתמכים
   - אין כאן שום מפתח או סיסמה. הכתובת הציבורית של טופס ההרשמה היא הכל. */
(function () {
  'use strict';
  var pop = document.getElementById('site-popup');
  if (!pop) return;
  var form = document.getElementById('signup-form');
  var msg = document.getElementById('signup-msg');
  var formView = pop.querySelector('.popup-form-view');
  var doneView = pop.querySelector('.popup-done-view');
  var endpoint = form ? (form.getAttribute('data-endpoint') || '') : '';
  var preview = /[?&]popup=preview/.test(location.search);
  if (!endpoint && !preview) return;

  var DISMISS = 'tzipi-popup-dismissed', JOINED = 'tzipi-signup-done', DAYS = 30;
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* בלי אחסון, בסדר */ } }
  var auto = true;   /* האם להקפיץ את החלון לבד */
  if (!preview) {
    if (get(JOINED)) auto = false;
    var t = parseInt(get(DISMISS) || '0', 10);
    if (t && Date.now() - t < DAYS * 864e5) auto = false;
  }

  var opener = null, shown = false;
  var focusables = function () { return pop.querySelectorAll('a[href], button:not([disabled]), input:not([disabled])'); };
  function visibleFocusables() {
    return Array.prototype.filter.call(focusables(), function (el) { return !el.closest('[hidden]'); });
  }
  function close() {
    pop.hidden = true;
    shown = false;
    document.body.classList.remove('popup-open');
    document.removeEventListener('keydown', onKey);
    if (!get(JOINED)) set(DISMISS, String(Date.now()));
    if (opener && opener.focus) opener.focus();
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    var f = visibleFocusables(); if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function open() {
    if (shown) return;
    shown = true;
    window.removeEventListener('scroll', onScroll);
    opener = document.activeElement;
    pop.hidden = false;
    document.body.classList.add('popup-open');
    document.addEventListener('keydown', onKey);
    var inp = document.getElementById('signup-email');
    if (inp) inp.focus();
  }
  function onScroll() {
    var h = document.documentElement.scrollHeight - window.innerHeight;
    if (h > 0 && window.scrollY / h > 0.33) open();
  }
  pop.addEventListener('click', function (e) { if (e.target.closest('[data-popup-close]')) close(); });

  function say(text, bad) { msg.textContent = text; msg.classList.toggle('bad', !!bad); }
  function done() {
    set(JOINED, '1');
    formView.hidden = true; doneView.hidden = false;
    var h = document.getElementById('popup-done-title'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
  }
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = form.elements.email, ok = form.elements.consent;
      var first = form.elements.first_name, last = form.elements.last_name, phone = form.elements.phone;
      say('');
      if (!first.value.trim() || !last.value.trim()) { say(form.getAttribute('data-msg-name'), true); (first.value.trim() ? last : first).focus(); return; }
      if (!email.value || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) {
        say(form.getAttribute('data-msg-email'), true); email.focus(); return;
      }
      var digits = phone.value.replace(/\D/g, '');
      if (phone.value.trim() && (digits.length < 9 || digits.length > 15)) { say(form.getAttribute('data-msg-phone'), true); phone.focus(); return; }
      if (!ok.checked) { say(form.getAttribute('data-msg-consent') || '', true); ok.focus(); return; }
      if (!endpoint) { say(form.getAttribute('data-msg-soon'), false); return; }
      var btn = form.querySelector('button[type="submit"]'); btn.disabled = true;
      var fd = new FormData();
      fd.append(form.getAttribute('data-email-field') || 'email', email.value.trim());
      fd.append('first_name', first.value.trim());
      fd.append('last_name', last.value.trim());
      if (phone.value.trim()) { fd.append('phone', phone.value.trim()); }
      fd.append('consent', 'yes');
      fd.append('page_language', document.documentElement.lang || '');
      fetch(endpoint, { method: 'POST', body: fd, headers: { 'Accept': 'application/json' } })
        .then(function (r) { if (!r.ok) { throw new Error('bad'); } done(); })
        .catch(function () { btn.disabled = false; say(form.getAttribute('data-msg-err'), true); });
    });
  }
  /* קישור קבוע (למשל בתחתית האתר) שפותח את הטופס בכל עת */
  document.querySelectorAll('[data-open-signup]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (get(JOINED) && !preview) { formView.hidden = true; doneView.hidden = false; }
      open();
    });
  });
  if (preview) { setTimeout(open, 600); }
  else if (auto) { setTimeout(open, 15000); window.addEventListener('scroll', onScroll, { passive: true }); }
})();

/* ---------- בחירת שפה: מוצגת השפה הנוכחית בלבד, ובלחיצה נפתחת הרשימה ---------- */
(function () {
  'use strict';
  var nav = document.querySelector('.utility nav');
  var list = nav && nav.querySelector('.lang-switch');
  if (!nav || !list) { return; }
  var cur = list.querySelector('[aria-current]');
  if (!cur) { return; }
  var label = nav.getAttribute('aria-label') || '';
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'lang-btn';
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'lang-list');
  btn.setAttribute('aria-label', label + ': ' + cur.textContent.trim());
  var span = document.createElement('span');
  span.textContent = cur.textContent.trim();
  span.setAttribute('lang', cur.getAttribute('lang') || '');
  btn.appendChild(span);
  list.id = 'lang-list';
  list.hidden = true;
  nav.classList.add('lang-menu');
  nav.insertBefore(btn, list);

  function setOpen(open) {
    list.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  btn.addEventListener('click', function () { setOpen(list.hidden); });
  document.addEventListener('click', function (e) { if (!nav.contains(e.target)) { setOpen(false); } });
  nav.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !list.hidden) { setOpen(false); btn.focus(); }
  });
})();

/* ---------- סרטונים: מתנגנים בשקט ובלולאה, עם כפתור עצירה לכל אחד.
   לא מתנגנים לבד למי שביקש פחות תנועה (בדפדפן או בהתאמות הנגישות של האתר) ---------- */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function noMotion() { return reduce || root.classList.contains('a11y-nomotion'); }
  var vids = document.querySelectorAll('video[data-video]');
  Array.prototype.forEach.call(vids, function (v) {
    var b = v.parentNode.querySelector('.video-toggle');
    if (!b) { return; }
    var userPaused = false;
    function paint() {
      b.setAttribute('aria-pressed', v.paused ? 'true' : 'false');
      b.setAttribute('aria-label', v.paused ? b.getAttribute('data-play') : b.getAttribute('data-pause'));
    }
    function play() { var p = v.play(); if (p && p.catch) { p.catch(function () { paint(); }); } }
    b.addEventListener('click', function () { if (v.paused) { userPaused = false; play(); } else { userPaused = true; v.pause(); } });
    v.addEventListener('play', paint);
    v.addEventListener('pause', paint);
    if (noMotion()) { v.pause(); paint(); }
    else if ('IntersectionObserver' in window) {
      /* מתנגן רק כשרואים אותו, כדי לא לבזבז סוללה ונתונים */
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { if (!userPaused && !noMotion()) { play(); } }
          else { v.pause(); }
        });
      }, { threshold: 0.25 }).observe(v);
    } else { play(); }
  });
})();

/* ---------- כפתור "חזרה למעלה": מופיע אחרי גלילה ארוכה ---------- */
(function () {
  'use strict';
  var labels = { he: 'חזרה לראש העמוד', en: 'Back to top', fr: 'Retour en haut', es: 'Volver arriba' };
  var lang = (document.documentElement.lang || 'he').slice(0, 2);
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'to-top';
  btn.setAttribute('aria-label', labels[lang] || labels.he);
  btn.hidden = true;
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 14l6-6 6 6"/></svg>';
  document.body.appendChild(btn);
  var shown = false;
  function update() {
    var show = window.scrollY > Math.max(700, window.innerHeight * 0.9);
    if (show === shown) { return; }
    shown = show;
    if (show) { btn.hidden = false; requestAnimationFrame(function () { btn.classList.add('on'); }); }
    else { btn.classList.remove('on'); setTimeout(function () { if (!shown) { btn.hidden = true; } }, 250); }
  }
  window.addEventListener('scroll', update, { passive: true });
  btn.addEventListener('click', function () {
    window.scrollTo({ top: 0 });   /* הגלילה החלקה מוגדרת ב-CSS ומכבדת העדפת "פחות תנועה" */
    var brand = document.querySelector('.brand');
    if (brand && brand.focus) { brand.focus({ preventScroll: true }); }
  });
  update();
})();

/* ---------- חיפוש באתר (בתוך האתר, בלי שירות חיצוני) ---------- */
(function () {
  'use strict';
  var wrap = document.querySelector('.site-header .wrap');
  if (!wrap || !window.fetch) { return; }
  var T = {
    he: { open: 'חיפוש באתר', title: 'חיפוש באתר', ph: 'מה מחפשים? למשל: חלה, סדנה, גרנולה', close: 'סגירה', none: 'לא נמצאו תוצאות. נסו מילה אחרת או קצרה יותר.', hint: 'כתבו לפחות שתי אותיות', count: function (n) { return n === 1 ? 'נמצאה תוצאה אחת' : 'נמצאו ' + n + ' תוצאות'; } },
    en: { open: 'Search the site', title: 'Search the site', ph: 'What are you looking for? e.g. challah, workshop', close: 'Close', none: 'No results. Try another or a shorter word.', hint: 'Type at least two letters', count: function (n) { return n === 1 ? '1 result' : n + ' results'; } },
    fr: { open: 'Rechercher sur le site', title: 'Rechercher sur le site', ph: 'Que cherchez-vous ? ex. pain, atelier', close: 'Fermer', none: 'Aucun résultat. Essayez un autre mot, plus court.', hint: 'Saisissez au moins deux lettres', count: function (n) { return n === 1 ? '1 résultat' : n + ' résultats'; } },
    es: { open: 'Buscar en el sitio', title: 'Buscar en el sitio', ph: '¿Qué busca? p. ej. pan, taller', close: 'Cerrar', none: 'Sin resultados. Pruebe otra palabra, más corta.', hint: 'Escriba al menos dos letras', count: function (n) { return n === 1 ? '1 resultado' : n + ' resultados'; } }
  };
  var lang = (document.documentElement.lang || 'he').slice(0, 2);
  var L = T[lang] || T.he;

  function norm(s) {
    return String(s).toLowerCase().normalize('NFD')
      .replace(/[̀-֑ͯ-ׇ]/g, '')       /* ניקוד וסימני הגייה */
      .replace(/[׳״‘’“”'"״׳]/g, '')
      .replace(/ß/g, 'ss');
  }

  var openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.className = 'search-open';
  openBtn.setAttribute('aria-label', L.open);
  openBtn.setAttribute('aria-haspopup', 'dialog');
  openBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg>';
  var menuToggle = document.getElementById('menu-toggle');
  wrap.insertBefore(openBtn, menuToggle || null);

  var box = document.createElement('div');
  box.className = 'search-layer';
  box.hidden = true;
  box.innerHTML =
    '<div class="search-backdrop" data-close></div>' +
    '<div class="search-card" role="dialog" aria-modal="true" aria-labelledby="search-title">' +
      '<div class="search-head"><h2 id="search-title" class="visually-hidden"></h2>' +
      '<input type="search" id="search-input" class="search-input" autocomplete="off" enterkeyhint="search">' +
      '<button type="button" class="search-close" data-close></button></div>' +
      '<p class="search-status" id="search-status" role="status" aria-live="polite"></p>' +
      '<ul class="search-results" id="search-results"></ul>' +
    '</div>';
  document.body.appendChild(box);
  var input = box.querySelector('#search-input');
  var list = box.querySelector('#search-results');
  var status = box.querySelector('#search-status');
  box.querySelector('#search-title').textContent = L.title;
  input.placeholder = L.ph;
  input.setAttribute('aria-label', L.title);
  var closeBtn = box.querySelector('.search-close');
  closeBtn.setAttribute('aria-label', L.close);
  closeBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  var data = null, loading = false;
  function load(cb) {
    if (data) { return cb(); }
    if (loading) { return; }
    loading = true;
    fetch('search-index.json').then(function (r) { return r.json(); }).then(function (j) {
      data = j.map(function (e) { e._t = norm(e.t); e._x = norm(e.x); return e; });
      loading = false; cb();
    }).catch(function () { loading = false; status.textContent = L.none; });
  }

  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function snippet(e, terms) {
    var text = e.x || '';
    if (!text) { return ''; }
    var nt = norm(text), pos = -1;
    for (var i = 0; i < terms.length && pos < 0; i++) { pos = nt.indexOf(terms[i]); }
    var start = Math.max(0, pos - 40);
    var s = text.slice(start, start + 130);
    return (start > 0 ? '… ' : '') + esc(s) + (start + 130 < text.length ? ' …' : '');
  }

  function run() {
    var q = norm(input.value).trim();
    list.innerHTML = '';
    if (q.length < 2) { status.textContent = q.length ? L.hint : ''; return; }
    var terms = q.split(/\s+/).filter(Boolean);
    var res = [];
    data.forEach(function (e) {
      var score = 0, ok = true;
      terms.forEach(function (t) {
        var inT = e._t.indexOf(t) > -1, inX = e._x.indexOf(t) > -1;
        if (!inT && !inX) { ok = false; }
        score += (inT ? 10 : 0) + (inX ? 1 : 0);
      });
      if (ok) { res.push({ e: e, s: score }); }
    });
    res.sort(function (a, b) { return b.s - a.s; });
    res = res.slice(0, 12);
    status.textContent = res.length ? L.count(res.length) : L.none;
    list.innerHTML = res.map(function (r) {
      return '<li><a href="' + esc(r.e.u) + '"><span class="sr-page">' + esc(r.e.p) + '</span>' +
        '<span class="sr-title">' + esc(r.e.t) + '</span>' +
        '<span class="sr-text">' + snippet(r.e, terms) + '</span></a></li>';
    }).join('');
  }

  var last = null;
  function openSearch() {
    last = document.activeElement;
    box.hidden = false;
    document.body.classList.add('search-open-body');
    load(function () { run(); });
    input.focus();
  }
  function closeSearch() {
    box.hidden = true;
    document.body.classList.remove('search-open-body');
    if (last && last.focus) { last.focus(); }
  }
  openBtn.addEventListener('click', openSearch);
  box.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) { closeSearch(); } });
  list.addEventListener('click', function (e) { if (e.target.closest('a')) { last = null; closeSearch(); } });
  input.addEventListener('input', function () { load(run); });
  box.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { e.preventDefault(); closeSearch(); return; }
    var links = Array.prototype.slice.call(list.querySelectorAll('a'));
    var i = links.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); (links[i + 1] || links[0] || input).focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (i <= 0) { input.focus(); } else { links[i - 1].focus(); } }
    else if (e.key === 'Tab') {   /* הפוקוס נשאר בתוך החלון */
      var f = [input, closeBtn].concat(links);
      var j = f.indexOf(document.activeElement);
      if (e.shiftKey && j <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && j === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
})();

/* ---------- גלריה: הגדלת תמונה בחלון מעומעם (לייטבוקס) ---------- */
(function () {
  'use strict';
  var links = Array.prototype.slice.call(document.querySelectorAll('.gallery a[href]'));
  if (!links.length) { return; }
  var lang = (document.documentElement.getAttribute('lang') || 'he').slice(0, 2);
  var rtl = (document.documentElement.getAttribute('dir') || 'ltr') === 'rtl';
  var T = {
    he: { dlg: 'תמונה מוגדלת', close: 'סגירה', prev: 'התמונה הקודמת', next: 'התמונה הבאה' },
    en: { dlg: 'Enlarged photo', close: 'Close', prev: 'Previous photo', next: 'Next photo' },
    fr: { dlg: 'Photo agrandie', close: 'Fermer', prev: 'Photo précédente', next: 'Photo suivante' },
    es: { dlg: 'Foto ampliada', close: 'Cerrar', prev: 'Foto anterior', next: 'Foto siguiente' }
  };
  var t = T[lang] || T.en;

  var box = document.createElement('div');
  box.className = 'lb';
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', t.dlg);
  box.innerHTML = '<button type="button" class="lb-btn lb-close" aria-label="' + t.close + '">×</button>' +
    '<button type="button" class="lb-btn lb-prev" aria-label="' + t.prev + '">' + (rtl ? '›' : '‹') + '</button>' +
    '<figure><img alt=""><figcaption></figcaption></figure>' +
    '<button type="button" class="lb-btn lb-next" aria-label="' + t.next + '">' + (rtl ? '‹' : '›') + '</button>';
  document.body.appendChild(box);

  var img = box.querySelector('img');
  var cap = box.querySelector('figcaption');
  var closeBtn = box.querySelector('.lb-close');
  var current = -1, lastFocus = null;

  function show(i) {
    current = (i + links.length) % links.length;
    var a = links[current];
    var thumb = a.querySelector('img');
    var alt = thumb ? thumb.getAttribute('alt') || '' : '';
    img.src = a.getAttribute('href');
    img.alt = alt;
    cap.textContent = alt;
  }
  function open(i) {
    lastFocus = document.activeElement;
    show(i);
    box.hidden = false;
    document.body.classList.add('popup-open');
    closeBtn.focus();
  }
  function close() {
    box.hidden = true;
    img.removeAttribute('src');
    document.body.classList.remove('popup-open');
    if (lastFocus && lastFocus.focus) { lastFocus.focus(); }
  }

  links.forEach(function (a, i) {
    a.addEventListener('click', function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) { return; }
      e.preventDefault();
      open(i);
    });
  });
  box.addEventListener('click', function (e) {
    if (e.target === box) { close(); }
  });
  closeBtn.addEventListener('click', close);
  /* בעברית "קודם" נמצא מימין, ובשפות משמאל לימין משמאל */
  box.querySelector('.lb-prev').addEventListener('click', function () { show(current - 1); });
  box.querySelector('.lb-next').addEventListener('click', function () { show(current + 1); });
  document.addEventListener('keydown', function (e) {
    if (box.hidden) { return; }
    if (e.key === 'Escape') { close(); return; }
    if (e.key === 'ArrowLeft') { show(current + (rtl ? 1 : -1)); e.preventDefault(); }
    if (e.key === 'ArrowRight') { show(current + (rtl ? -1 : 1)); e.preventDefault(); }
    if (e.key === 'Tab') {
      var f = box.querySelectorAll('button');
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
    }
  });
})();
