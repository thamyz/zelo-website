// ================================================================
// "WHAT DOES ZELO INCLUDE?" — SCROLL SCRUBBER
//
// Drives a flat app screenshot through six real states from the page's own
// scroll position. Two rules make this behave:
//
//   1. Every visual state is a PURE FUNCTION of progress `p` (0→1) through
//      the track. Nothing is timed, nothing is one-shot, no CSS transitions
//      are involved. That's what makes scrubbing back up reverse smoothly
//      instead of jumping — going up just re-renders the same states.
//   2. Scroll is never hijacked. No preventDefault, no scrollTo, no wheel
//      handler. The pin is plain CSS `position: sticky`, so the page scrolls
//      at its normal rate throughout and releases itself at the end of the
//      track. Outside the track this code does nothing at all.
// ================================================================
(function initIncludeScrub() {
  const track = document.getElementById('zi-track');
  if (!track) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const $ = (id) => document.getElementById(id);

  const scanScreen    = $('zi-scan');
  const repliesScreen = $('zi-replies');
  const swipeScreen   = $('zi-swipe');
  const chatScreen    = $('zi-chat');
  const scroller      = $('zi-scroller');
  const typedEl       = $('zi-typed');
  const placeholder   = $('zi-placeholder');
  const ctaEl         = $('zi-cta');
  const coachCard     = $('zi-coach');
  const herMsg        = $('zi-hermsg');
  const swipeCard     = $('zi-card');
  const stamp         = $('zi-stamp');
  const finger        = $('zi-finger');
  const likeBtn       = $('zi-like');
  const tabHome       = $('zi-tab-home');
  const tabChats      = $('zi-tab-chats');

  if (!scanScreen || !repliesScreen || !swipeScreen || !chatScreen) return;

  // Only now is it safe to switch the section into its tall/pinned form — if
  // any of the above were missing the page would otherwise be left with a
  // giant pinned section that never animates.
  document.documentElement.classList.add('js-scrub');

  // The message being "pasted" — echoed on the results state so the two
  // screens stay consistent, exactly like the real flow.
  const MESSAGE = "hey! sorry for the late reply, work has been so crazy this week 😅 what are you up to this weekend?";
  if (herMsg) herMsg.textContent = MESSAGE;

  const scanReveals  = scanScreen.querySelectorAll('.zi-reveal');
  const replyReveals = repliesScreen.querySelectorAll('.zi-reveal');
  const chatReveals  = chatScreen.querySelectorAll('.zi-reveal');
  const steps = track.querySelectorAll('.zi-step');
  const dots  = track.querySelectorAll('.zi-dot');

  // ---- timeline ------------------------------------------------
  // Each entry is a [start, end] window in overall progress, tuned so no two
  // beats overlap in a way that reads as two things happening at once.
  const T = {
    type:       [0.02, 0.15],  // 1. message types into the input
    who:        [0.16, 0.28],  // 2. "Who's this about?" cards appear
    scanScroll: [0.29, 0.42],  // 3. scrolls down to reveal the AI Coach banner
    toReplies:  [0.44, 0.51],  // state change
    replyCards: [0.52, 0.64],  // 4. reply suggestions appear
    toSwipe:    [0.66, 0.72],  // state change
    drag:       [0.73, 0.85],  // 5. card dragged right, held before completion
    toChat:     [0.87, 0.92],  // state change
    chatMsgs:   [0.91, 0.985]  // 6. practice chat
  };

  // Which caption/dot is active across the run
  const CAPTIONS = [
    [0.00, 0.155],  // paste a message
    [0.155, 0.285], // who's this about
    [0.285, 0.475], // AI Coach
    [0.475, 0.695], // reply suggestions
    [0.695, 0.885], // practice swipe
    [0.885, 1.01],  // practice chat
  ];

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const seg = (p, [a, b]) => clamp((p - a) / (b - a), 0, 1);
  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const easeOut   = (t) => 1 - Math.pow(1 - t, 3);
  const lerp = (a, b, t) => a + (b - a) * t;

  // A state change is a hand-off, not a 50/50 dissolve: the outgoing screen
  // clears out over the first ~70% of the window and the incoming one arrives
  // over the last ~70%. A straight crossfade leaves both screens legible at
  // once mid-transition, which reads as two screens overlapping.
  const HANDOFF = 0.7;
  const fadeOutWin = ([a, b]) => [a, a + (b - a) * HANDOFF];
  const fadeInWin  = ([a, b]) => [b - (b - a) * HANDOFF, b];

  function screenAlpha(p, inWin, outWin) {
    const fadeIn = inWin ? seg(p, fadeInWin(inWin)) : 1;
    const fadeOut = outWin ? 1 - seg(p, fadeOutWin(outWin)) : 1;
    return Math.min(fadeIn, fadeOut);
  }
  const slideIn  = (p, win) => seg(p, fadeInWin(win));
  const slideOut = (p, win) => seg(p, fadeOutWin(win));

  // Staggered reveal: each element gets its own slice of the window, offset
  // by its data-reveal index.
  function stagger(els, t, spread = 0.45) {
    const n = els.length;
    els.forEach((el, i) => {
      const idx = Number(el.dataset.reveal ?? i);
      const start = (idx / Math.max(n, 1)) * spread;
      const local = clamp((t - start) / (1 - spread), 0, 1);
      const e = easeOut(local);
      el.style.opacity = e;
      el.style.transform = `translateY(${lerp(14, 0, e)}px)`;
    });
  }

  // How far the scan body can scroll inside the frame — measured, not
  // hardcoded, so it stays correct if content or frame size changes.
  let scanScrollMax = 0;
  function measure() {
    if (!scroller) return;
    scanScrollMax = Math.max(0, scroller.offsetHeight - scanScreen.clientHeight);
  }

  function render(p) {
    // --- screen visibility ---
    const aScan    = screenAlpha(p, null,        T.toReplies);
    const aReplies = screenAlpha(p, T.toReplies, T.toSwipe);
    const aSwipe   = screenAlpha(p, T.toSwipe,   T.toChat);
    const aChat    = screenAlpha(p, T.toChat,    null);
    const SLIDE = 26;

    scanScreen.style.opacity    = aScan;
    scanScreen.style.transform  = `translateY(${lerp(0, -SLIDE, slideOut(p, T.toReplies))}px)`;
    scanScreen.style.visibility = aScan > 0.01 ? 'visible' : 'hidden';

    repliesScreen.style.opacity    = aReplies;
    repliesScreen.style.transform  = `translateY(${lerp(SLIDE, 0, slideIn(p, T.toReplies)) + lerp(0, -SLIDE, slideOut(p, T.toSwipe))}px)`;
    repliesScreen.style.visibility = aReplies > 0.01 ? 'visible' : 'hidden';

    swipeScreen.style.opacity    = aSwipe;
    swipeScreen.style.transform  = `translateY(${lerp(SLIDE, 0, slideIn(p, T.toSwipe)) + lerp(0, -SLIDE, slideOut(p, T.toChat))}px)`;
    swipeScreen.style.visibility = aSwipe > 0.01 ? 'visible' : 'hidden';

    chatScreen.style.opacity    = aChat;
    chatScreen.style.transform  = `translateY(${lerp(SLIDE, 0, slideIn(p, T.toChat))}px)`;
    chatScreen.style.visibility = aChat > 0.01 ? 'visible' : 'hidden';

    // --- 1. message types in ---
    const tType = seg(p, T.type);
    if (typedEl && placeholder) {
      const chars = Math.round(MESSAGE.length * tType);
      typedEl.textContent = MESSAGE.slice(0, chars);
      typedEl.hidden = chars === 0;
      placeholder.style.display = chars === 0 ? '' : 'none';
    }
    // Get Suggestions stays disabled until there's a message — same as the app
    if (ctaEl) {
      const ready = tType > 0.15;
      ctaEl.style.opacity = ready ? 1 : 0.4;
      ctaEl.style.filter  = ready ? '' : 'saturate(0.3)';
    }

    // --- 2. who's-this-about cards ---
    stagger(scanReveals, seg(p, T.who));

    // --- 3. scroll down to the AI Coach banner ---
    const tScroll = easeInOut(seg(p, T.scanScroll));
    if (scroller) scroller.style.transform = `translateY(${-scanScrollMax * tScroll}px)`;
    if (coachCard) {
      coachCard.style.boxShadow = `0 ${lerp(0, 10, tScroll)}px ${lerp(0, 24, tScroll)}px rgba(236,72,153,${lerp(0, 0.18, tScroll)})`;
      coachCard.style.borderColor = tScroll > 0.5 ? 'var(--accent-border)' : '';
    }

    // --- 4. reply suggestion cards ---
    stagger(replyReveals, seg(p, T.replyCards), 0.5);

    // --- 5. swipe card held mid-drag ---
    // Stops at ~60% of the app's commit threshold: the card never leaves and
    // no match state is ever reached.
    const tDrag = easeOut(seg(p, T.drag));
    const DRAG_MAX = 48;
    const dragX = lerp(0, DRAG_MAX, tDrag);
    if (swipeCard) swipeCard.style.transform = `translateX(${dragX}px) rotate(${dragX * 0.1}deg)`;
    if (stamp) stamp.style.opacity = clamp(dragX / 30, 0, 1);
    if (finger) {
      finger.style.opacity = clamp(tDrag * 3, 0, 1) * (1 - seg(p, T.toChat));
      finger.style.transform = `translate(${dragX}px, ${lerp(0, -10, tDrag)}px)`;
    }
    if (likeBtn) {
      const glow = clamp(dragX / DRAG_MAX, 0, 1);
      likeBtn.style.boxShadow = `0 0 ${lerp(0, 16, glow)}px rgba(34,197,94,${lerp(0, 0.55, glow)})`;
      likeBtn.style.transform = `scale(${lerp(1, 1.03, glow)})`;
    }

    // --- 6. practice chat ---
    stagger(chatReveals, seg(p, T.chatMsgs), 0.5);

    // --- captions + dots follow the active beat ---
    // The fade windows straddle each boundary (in starts slightly before the
    // previous one is gone) so there is never a frame with no caption at all —
    // and the first caption is fully visible at p=0 rather than fading up from
    // nothing.
    const F = 0.015;
    CAPTIONS.forEach(([a, b], i) => {
      const on = p >= a && p < b;
      const step = steps[i];
      if (step) {
        const fadeIn  = i === 0 ? 1 : seg(p, [a - F, a + F]);
        const fadeOut = i === CAPTIONS.length - 1 ? 1 : 1 - seg(p, [b - F, b + F]);
        const o = clamp(Math.min(fadeIn, fadeOut), 0, 1);
        step.style.opacity = o;
        step.style.transform = `translateY(${lerp(8, 0, o)}px)`;
        step.style.visibility = o > 0.01 ? 'visible' : 'hidden';
      }
      if (dots[i]) dots[i].classList.toggle('active', on);
    });

    // --- tab bar follows the active state ---
    if (tabHome)  tabHome.classList.toggle('active', aSwipe > 0.5);
    if (tabChats) tabChats.classList.toggle('active', aChat > 0.5);
  }

  // ---- scroll plumbing ----
  // Passive listener + rAF coalescing: at most one render per frame, and the
  // browser is never blocked from scrolling while we compute.
  let queued = false;
  function onScroll() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const rect = track.getBoundingClientRect();
      const total = track.offsetHeight - window.innerHeight;
      const p = total > 0 ? clamp(-rect.top / total, 0, 1) : 0;
      render(p);
    });
  }

  function onResize() { measure(); onScroll(); }

  measure();
  render(0);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize);
  window.addEventListener('load', onResize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(onResize);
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
