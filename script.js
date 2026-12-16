// ================================================================
// Zelo marketing site — script.js
// ================================================================

// ================================================================
// CONTACT / SUPPORT FORM (contact.html only)
//
// No backend on this static site — submitting builds a mailto: to the same
// support address already used elsewhere on the site and hands off to the
// visitor's own mail client, rather than pretending a message was sent.
// ================================================================
(function initSupportForm() {
  const form = document.getElementById('support-form');
  if (!form) return;

  const nameEl  = document.getElementById('support-name');
  const emailEl = document.getElementById('support-email');
  const msgEl   = document.getElementById('support-message');
  const countEl = document.getElementById('support-count');

  if (msgEl && countEl) {
    msgEl.addEventListener('input', () => { countEl.textContent = msgEl.value.length; });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = emailEl.value.trim();
    const message = msgEl.value.trim();
    const errEl = document.getElementById('support-error');
    const fail = (text, el) => { if (errEl) { errEl.textContent = text; errEl.hidden = false; } el.focus(); };
    if (errEl) errEl.hidden = true;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { fail('Please enter a valid email address so we can reply.', emailEl); return; }
    if (!message) { fail('Please write a message first.', msgEl); return; }

    const name = nameEl.value.trim();
    const subject = encodeURIComponent('Support request from ' + (name || 'website visitor'));
    const body = encodeURIComponent(message + '\n\n— sent from the Zelo support form\nReply-to: ' + email);
    window.location.href = `mailto:support@zelofficial.com?subject=${subject}&body=${body}`;
  });
})();

// ================================================================
// SIGN-UP MODAL
//
// Triggered from the nav "Sign up" button. Presentational: there is no
// backend behind it yet — signUp() is where a real auth call would go.
// ================================================================
(function initSignupModal() {
  const modal = document.getElementById('signup-modal');
  const openers = document.querySelectorAll('[data-signup-open]');
  if (!modal || !openers.length) return;

  const form  = document.getElementById('signup-form');
  const email = document.getElementById('signup-email');
  const errEl = document.getElementById('signup-err');

  const STORE_KEY = 'zelo_signup_email';

  // Launch waitlist. The site is on Netlify, so the form posts to Netlify Forms
  // (data-netlify on the <form> in index.html); the owner reads the entries in
  // the Netlify dashboard. No account is created: Zelo is not on the App Store yet.
  function signUp(addr) {
    const body = new URLSearchParams({ 'form-name': 'waitlist', email: addr, company: '' }).toString();
    return fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body })
      .then((r) => { if (!r.ok) throw new Error('bad status ' + r.status); localStorage.setItem(STORE_KEY, addr); return { email: addr }; });
  }

  let lastFocused = null;

  function openModal() {
    lastFocused = document.activeElement;
    errEl.hidden = true;
    modal.hidden = false;
    if (form.hidden) {
      form.hidden = false;
      document.getElementById('signup-title').textContent = 'Get notified at launch';
      document.getElementById('signup-sub').textContent = 'Zelo is not on the App Store yet. Leave your email and we will tell you the day it is.';
      document.getElementById('signup-note').hidden = false;
      document.getElementById('signup-cancel').textContent = 'Maybe later';
      form.querySelector('button[type="submit"]').disabled = false;
    }
    document.body.style.overflow = 'hidden';
    setTimeout(() => email.focus(), 40);
  }

  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  document.getElementById('signup-close').addEventListener('click', closeModal);
  document.getElementById('signup-cancel').addEventListener('click', closeModal);
  // Backdrop click closes; clicks inside the card must not
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeModal();
    // Keep Tab inside the open dialog: otherwise keyboard and screen-reader users tab out into the page hidden behind it.
    if (e.key === 'Tab' && !modal.hidden) {
      const items = [...modal.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),textarea,select,[tabindex]:not([tabindex="-1"])')]
        .filter(el => !el.hidden && el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (!modal.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
      errEl.textContent = 'Enter a valid email address.';
      errEl.hidden = false;
      email.focus();
      return;
    }
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    signUp(val).then(() => {
      form.hidden = true;
      document.getElementById('signup-title').textContent = 'You are on the list';
      document.getElementById('signup-sub').textContent = 'Thank you. We will email you once, the day Zelo is on the App Store.';
      document.getElementById('signup-note').hidden = true;
      document.getElementById('signup-cancel').textContent = 'Close';
    }).catch(() => {
      // The form service is not reachable (or not switched on yet): fall back to an email the visitor sends themselves.
      const subject = encodeURIComponent('Tell me when Zelo launches');
      const body = encodeURIComponent('Please email me at ' + val + ' when Zelo is on the App Store.');
      form.hidden = true;
      document.getElementById('signup-title').textContent = 'One more step';
      document.getElementById('signup-sub').textContent = 'Your email app should open with a short message to us. Press send and you are on the list.';
      document.getElementById('signup-note').hidden = true;
      document.getElementById('signup-cancel').textContent = 'Close';
      window.location.href = 'mailto:support@zelofficial.com?subject=' + subject + '&body=' + body;
    });
  });

  openers.forEach((b) => b.addEventListener('click', openModal));
})();

// ---- "What does Zelo include?" — click-to-swap screenshots ----
// Plain tab switching: clicking a feature box (or a dot) makes that
// screenshot the active one. The cross-fade itself is CSS; this only moves
// the .is-active class around.
(function initIncludeTabs() {
  const shots = document.querySelectorAll('.zx-shot');
  const boxes = document.querySelectorAll('.zx-box');
  const dots  = document.querySelectorAll('.zx-dot');
  if (!shots.length || !boxes.length) return;

  function select(i) {
    shots.forEach((el, n) => el.classList.toggle('is-active', n === i));
    boxes.forEach((el, n) => {
      const on = n === i;
      el.classList.toggle('is-active', on);
      el.setAttribute('aria-pressed', String(on));
    });
    dots.forEach((el, n) => {
      const on = n === i;
      el.classList.toggle('is-active', on);
      el.setAttribute('aria-selected', String(on));
    });
  }

  [...boxes, ...dots].forEach((el) => {
    el.addEventListener('click', () => select(Number(el.dataset.go)));
  });
})();

// ---- FAQ accordion ----
document.querySelectorAll('.faq-item').forEach((item) => {
  item.addEventListener('click', () => {
    const wasOpen = item.classList.contains('open');
    document.querySelectorAll('.faq-item.open').forEach((el) => el.classList.remove('open'));
    if (!wasOpen) item.classList.add('open');
  });
});

// ================================================================
// PRACTICE PREVIEW: the side-scrolling card row (index.html #practice-preview). It loops forever.
// The cards are cloned before and after, so there is always a card to scroll to; whenever the scrolling settles
// (or gets near either end) the row is moved by exactly one set of cards, which looks identical, so it never
// stops, never runs out and never jumps back to the first card. Touch and trackpads scroll natively with snap;
// the arrows and mouse drag are added here.
// ================================================================
(function initPracticeRail() {
  const rail = document.querySelector('.pc-rail');
  if (!rail) return;
  const originals = [...rail.children];
  if (originals.length < 2) return;
  const clone = (c) => { const n = c.cloneNode(true); n.setAttribute('aria-hidden', 'true'); return n; };
  const before = originals.map(clone), after = originals.map(clone);
  before.forEach((n) => rail.insertBefore(n, originals[0]));
  after.forEach((n) => rail.appendChild(n));
  const left = (el) => el.getBoundingClientRect().left;
  const setWidth = () => left(after[0]) - left(originals[0]);          // one full set of cards, gaps included
  const home = () => {                                                   // scroll so the first real card sits where the row starts
    const pad = parseFloat(getComputedStyle(rail).paddingLeft) || 0;
    rail.style.scrollSnapType = 'none';
    rail.scrollLeft += left(originals[0]) - left(rail) - pad;
    requestAnimationFrame(() => { rail.style.scrollSnapType = ''; });
  };
  // Moves the row one set to the left or right when it has drifted into the first or last set. Same picture, new position.
  const normalize = () => {
    const w = setWidth(), sl = rail.scrollLeft, base = w - (parseFloat(getComputedStyle(rail).paddingLeft) || 0);
    let d = 0;
    if (sl < base - w * 0.5) d = w; else if (sl > base + w * 0.5) d = -w;
    if (!d) return 0;
    rail.style.scrollSnapType = 'none';
    rail.scrollLeft = sl + d;
    requestAnimationFrame(() => { rail.style.scrollSnapType = ''; });
    return d;
  };
  const step = () => { const c = originals[0]; return c.getBoundingClientRect().width + 18; };
  const prev = document.querySelector('.pc-arrow--prev'), next = document.querySelector('.pc-arrow--next');
  if (prev) prev.addEventListener('click', () => rail.scrollBy({ left: -step() * 2, behavior: 'smooth' }));
  if (next) next.addEventListener('click', () => rail.scrollBy({ left: step() * 2, behavior: 'smooth' }));
  let idle = null;
  rail.addEventListener('scroll', () => {
    clearTimeout(idle);
    idle = setTimeout(normalize, 140);
    const sl = rail.scrollLeft;                                          // a very fast fling: do not wait for it to settle
    if (sl < 80 || sl > rail.scrollWidth - rail.clientWidth - 80) normalize();
  }, { passive: true });
  rail.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { rail.scrollBy({ left: step(), behavior: 'smooth' }); e.preventDefault(); }
    if (e.key === 'ArrowLeft')  { rail.scrollBy({ left: -step(), behavior: 'smooth' }); e.preventDefault(); }
  });
  // mouse drag (touch and pen already scroll natively)
  let down = false, startX = 0, startLeft = 0, moved = false;
  rail.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button !== 0) return; down = true; moved = false; startX = e.clientX; startLeft = rail.scrollLeft; });
  window.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (!moved && Math.abs(dx) > 4) { moved = true; rail.classList.add('is-dragging'); }
    if (moved) { rail.scrollLeft = startLeft - dx; const d = normalize(); if (d) startLeft += d; }
  });
  window.addEventListener('pointerup', () => { if (!down) return; down = false; rail.classList.remove('is-dragging'); });
  const start = () => home();
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
  window.addEventListener('resize', () => normalize());
})();
