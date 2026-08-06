// ================================================================
// Zelo marketing site — script.js
// ================================================================

// ================================================================
// TRY ZELO — cursor-reactive background orbs
//
// Scoped to the reply-generator section: the listener is bound to that
// section, so nothing else on the page reacts to the cursor.
//
// Travel is large on purpose. The orbs are 30–40vw wide with a 78px blur,
// so the first version's ~13px offset was real but invisible. These move
// up to ~110px, which reads clearly without becoming distracting.
// ================================================================
(function initOrbs() {
  const host = document.getElementById('reply-generator');
  const orbs = document.getElementById('rg-orbs');
  if (!host || !orbs) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const layers = [...orbs.children].map((el, i) => ({ el, f: [180, -220, 140, -170][i] || 150 }));
  let queued = false, mx = 0, my = 0;

  function apply() {
    queued = false;
    layers.forEach(({ el, f }) => {
      el.style.transform = `translate3d(${mx * f}px, ${my * f * 0.55}px, 0)`;
    });
  }
  function schedule() { if (!queued) { queued = true; requestAnimationFrame(apply); } }

  host.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    mx = (e.clientX - r.left) / r.width - 0.5;   // -0.5 .. 0.5
    my = (e.clientY - r.top) / r.height - 0.5;
    schedule();
  }, { passive: true });

  host.addEventListener('pointerleave', () => { mx = 0; my = 0; schedule(); }, { passive: true });
})();

// ================================================================
// TRY ZELO — reply generator + sign-up modal
//
// Presentational: there is no backend behind this yet. Everything that
// would touch a real service is funnelled through signUp() and
// generateReply(), so wiring real auth/API later means replacing those
// two function bodies and nothing else.
// ================================================================
(function initReplyGenerator() {
  const input   = document.getElementById('rg-input');
  const countEl = document.getElementById('rg-count');
  const sendBtn = document.getElementById('rg-send');
  const slot    = document.getElementById('rg-slot');
  const modal   = document.getElementById('signup-modal');
  if (!input || !sendBtn || !slot || !modal) return;

  const form    = document.getElementById('signup-form');
  const email   = document.getElementById('signup-email');
  const errEl   = document.getElementById('signup-err');

  const STORE_KEY = 'zelo_signup_email';
  const isSignedUp = () => !!localStorage.getItem(STORE_KEY);

  // --- Replace with the real auth call when it exists. ---
  // Email only for now: there is no Google integration set up, so no Google
  // button is offered rather than shipping one that does nothing.
  function signUp(addr) {
    localStorage.setItem(STORE_KEY, addr);
    return Promise.resolve({ email: addr });
  }

  // --- Replace with the real generate call when it exists. ---
  const SAMPLES = [
    "No worries at all — sounds like you earned a quiet weekend. I'm free Saturday if you want to grab that coffee.",
    "Ha, that's fair. I'm around this weekend if you want to do something low-key.",
    "All good. Are you free Saturday? Coffee's on me.",
  ];
  function generateReply() {
    return Promise.resolve(SAMPLES[Math.floor(Math.random() * SAMPLES.length)]);
  }

  input.addEventListener('input', () => { countEl.textContent = input.value.length; });

  function showResult(text) {
    slot.innerHTML = '<div class="rg-result"><strong>Sample reply</strong><span></span></div>';
    // .textContent — nothing typed into the box can inject markup
    slot.querySelector('.rg-result span').textContent = text;
    slot.hidden = false;
  }

  // ---- modal ----
  let pendingAction = null;      // what the visitor was trying to do
  let lastFocused = null;

  function openModal(action) {
    pendingAction = action;
    lastFocused = document.activeElement;
    errEl.hidden = true;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(() => email.focus(), 40);
  }

  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
    pendingAction = null;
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
    const action = pendingAction;
    signUp(val).then(() => {
      closeModal();
      // Only produce a reply if that's what they were trying to do — the
      // other two buttons have no behaviour yet.
      if (action === 'send') generateReply().then(showResult);
    });
  });

  // ---- gate ----
  function attemptGenerate() {
    if (!isSignedUp()) { openModal('send'); return; }
    generateReply().then(showResult);
  }

  sendBtn.addEventListener('click', attemptGenerate);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); attemptGenerate(); }
  });

  ['rg-context', 'rg-upload'].forEach((id) => {
    const b = document.getElementById(id);
    if (b) b.addEventListener('click', () => { if (!isSignedUp()) openModal(id === 'rg-upload' ? 'upload' : 'context'); });
  });

  // Nav "Sign up" opens the same modal.
  document.querySelectorAll('[data-signup-open]').forEach((b) => {
    b.addEventListener('click', () => openModal('nav'));
  });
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

// ---- Reply Generator — visual demo only, no real API call ----
// This is a static marketing page with no backend. A handful of canned
// sample replies are shown so visitors can see the *shape* of what the
// real app produces, without pretending this button is a live model call.
const SAMPLE_REPLIES = [
  "Pretty low-key, honestly — just recharging. How about you, do anything fun?",
  "It was good! Mostly caught up on some shows. What did your weekend look like?",
  "Can't complain — spent most of it outside actually. You?",
];

const generateBtn = document.getElementById('generateReplyBtn');
const resultEl = document.getElementById('replyGenResult');

if (generateBtn && resultEl) {
  generateBtn.addEventListener('click', () => {
    const reply = SAMPLE_REPLIES[Math.floor(Math.random() * SAMPLE_REPLIES.length)];
    resultEl.textContent = '💬 Sample reply — download the app for real, personalized suggestions: "' + reply + '"';
    resultEl.hidden = false;
  });
}
