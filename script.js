// ================================================================
// Zelo marketing site — script.js
// ================================================================

// ================================================================
// HERO — cursor-reactive background orbs
// Scoped to the hero: the listener is bound to .hero itself, so nothing
// else on the page reacts to the cursor. Decorative only.
// ================================================================
(function initHeroOrbs() {
  const hero = document.getElementById('hero');
  const orbs = document.getElementById('hero-orbs');
  if (!hero || !orbs) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Each orb drifts by a different factor so they separate as the cursor
  // moves, instead of sliding as one flat layer.
  const layers = [...orbs.children].map((el, i) => ({ el, f: [26, -34, 18, -22][i] || 20 }));
  let queued = false, mx = 0, my = 0;

  function apply() {
    queued = false;
    layers.forEach(({ el, f }) => {
      el.style.transform = `translate3d(${mx * f}px, ${my * f * 0.7}px, 0)`;
    });
  }

  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    // -0.5 .. 0.5 relative to the hero box
    mx = (e.clientX - r.left) / r.width - 0.5;
    my = (e.clientY - r.top) / r.height - 0.5;
    if (!queued) { queued = true; requestAnimationFrame(apply); }
  }, { passive: true });

  // Drift back to rest when the cursor leaves the hero
  hero.addEventListener('pointerleave', () => {
    mx = 0; my = 0;
    if (!queued) { queued = true; requestAnimationFrame(apply); }
  }, { passive: true });
})();

// ================================================================
// HERO — reply generator widget + sign-up gate
//
// Presentational: there is no backend behind this yet. Everything that
// would touch a real service is funnelled through signUp() and
// generateReply() below, so wiring real auth/API later means replacing
// those two function bodies and nothing else.
// ================================================================
(function initHeroWidget() {
  const rg      = document.getElementById('rg');
  const input   = document.getElementById('rg-input');
  const countEl = document.getElementById('rg-count');
  const sendBtn = document.getElementById('rg-send');
  const slot    = document.getElementById('rg-slot');
  if (!rg || !input || !sendBtn || !slot) return;

  const STORE_KEY = 'zelo_signup_email';
  const isSignedUp = () => !!localStorage.getItem(STORE_KEY);

  // --- Replace this with the real auth call when it exists. ---
  // Resolves once the account is created. Email-only for now: there is no
  // Google integration set up, so no Google button is offered.
  function signUp(email) {
    localStorage.setItem(STORE_KEY, email);
    return Promise.resolve({ email });
  }

  // --- Replace this with the real generate call when it exists. ---
  const SAMPLES = [
    "No worries at all — sounds like you earned a quiet weekend. I'm free Saturday if you want to grab that coffee.",
    "Ha, that's fair. I'm around this weekend if you want to do something low-key.",
    "All good. Are you free Saturday? Coffee's on me.",
  ];
  function generateReply() {
    return Promise.resolve(SAMPLES[Math.floor(Math.random() * SAMPLES.length)]);
  }

  // ---- character counter ----
  input.addEventListener('input', () => { countEl.textContent = input.value.length; });

  function show(html) { slot.innerHTML = html; slot.hidden = false; }

  function showResult(text) {
    show('<div class="rg-result"><strong>Sample reply</strong>' +
         '<span></span></div>');
    // .textContent, so nothing typed into the box can inject markup
    slot.querySelector('.rg-result span').textContent = text;
  }

  function showGate(prefillFocus) {
    show(
      '<div class="rg-gate">' +
        '<h3>Create a free account to see your reply</h3>' +
        '<p>Enter your email and your reply is ready in seconds.</p>' +
        '<form class="rg-gate-row" novalidate>' +
          '<input class="rg-gate-input" type="email" name="email" placeholder="you@example.com" autocomplete="email" required>' +
          '<button class="rg-gate-btn" type="submit">Sign up</button>' +
        '</form>' +
        '<p class="rg-gate-err" hidden></p>' +
        '<p class="rg-gate-note">No spam. We only use this to save your replies.</p>' +
      '</div>'
    );

    const form  = slot.querySelector('form');
    const email = slot.querySelector('.rg-gate-input');
    const err   = slot.querySelector('.rg-gate-err');
    if (prefillFocus) email.focus();

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        err.textContent = 'Enter a valid email address.';
        err.hidden = false;
        email.focus();
        return;
      }
      err.hidden = true;
      signUp(val).then(() => generateReply()).then(showResult);
    });
  }

  // ---- the gate itself ----
  function attemptGenerate() {
    if (!isSignedUp()) { showGate(true); return; }
    generateReply().then(showResult);
  }

  sendBtn.addEventListener('click', attemptGenerate);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); attemptGenerate(); }
  });

  // The two tool buttons are part of the widget's structure but have no
  // behaviour yet — route them through the same gate rather than doing
  // nothing, so the flow stays honest.
  ['rg-context', 'rg-upload'].forEach((id) => {
    const b = document.getElementById(id);
    if (b) b.addEventListener('click', () => { if (!isSignedUp()) showGate(true); });
  });

  // Nav "Sign up" opens the same gate.
  document.querySelectorAll('[data-signup-open]').forEach((b) => {
    b.addEventListener('click', () => {
      document.getElementById('hero').scrollIntoView({ behavior: 'smooth', block: 'start' });
      showGate(false);
      setTimeout(() => slot.querySelector('.rg-gate-input')?.focus(), 420);
    });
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
