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
