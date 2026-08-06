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
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { emailEl.focus(); return; }
    if (!message) { msgEl.focus(); return; }

    const name = nameEl.value.trim();
    const subject = encodeURIComponent('Support request from ' + (name || 'website visitor'));
    const body = encodeURIComponent(message + '\n\n— sent from the Zelo support form\nReply-to: ' + email);
    window.location.href = `mailto:zelo.contacts@gmail.com?subject=${subject}&body=${body}`;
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

  // --- Replace with the real auth call when it exists. ---
  // Email only for now: there is no Google integration set up, so no Google
  // button is offered rather than shipping one that does nothing.
  function signUp(addr) {
    localStorage.setItem(STORE_KEY, addr);
    return Promise.resolve({ email: addr });
  }

  let lastFocused = null;

  function openModal() {
    lastFocused = document.activeElement;
    errEl.hidden = true;
    modal.hidden = false;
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
    signUp(val).then(closeModal);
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
