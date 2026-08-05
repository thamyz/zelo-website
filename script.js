// ================================================================
// Zelo marketing site — script.js
// ================================================================

// ================================================================
// HERO SCROLL SCRUBBER
//
// Drives the phone mockup through a sequence of real app states from the
// page's own scroll position. Two rules make this behave:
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
(function initHeroScrub() {
  const track = document.getElementById('hero-track');
  if (!track) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduceMotion.matches) return; // CSS already unpins; leave the static state alone

  const $ = (id) => document.getElementById(id);

  const scanScene    = $('ph-scene-scan');
  const repliesScene = $('ph-scene-replies');
  const swipeScene   = $('ph-scene-swipe');
  const chatScene    = $('ph-scene-chat');
  const scroller     = $('ph-scan-scroller');
  const typedEl      = $('ph-input-typed');
  const placeholder  = $('ph-input-placeholder');
  const generateBtn  = $('ph-generate');
  const coachCard    = $('ph-coach-card');
  const yrMessage    = $('ph-yr-message');
  const swipeCard    = $('ph-swipe-card');
  const stampLike    = $('ph-stamp-like');
  const finger       = $('ph-finger');
  const likeBtn      = $('ph-like-btn');
  const cue          = $('hero-scroll-cue');
  const tabHome      = $('ph-tab-home');
  const tabChats     = $('ph-tab-chats');

  if (!scanScene || !repliesScene || !swipeScene || !chatScene) return;

  // Everything above is a precondition for the effect. Only now is it safe to
  // switch the hero into its tall/pinned form — if any of it were missing the
  // page would otherwise be left with a giant pinned hero that never animates.
  document.documentElement.classList.add('js-scrub');

  // The message the user "pastes" — also echoed on the results screen so the
  // two screens stay consistent, exactly like the real flow.
  const MESSAGE = "hey! sorry for the late reply, work has been so crazy this week 😅 what are you up to this weekend?";
  if (yrMessage) yrMessage.textContent = MESSAGE;

  const scanReveals    = scanScene.querySelectorAll('.ph-reveal');
  const replyReveals   = repliesScene.querySelectorAll('.ph-reveal');
  const chatReveals    = chatScene.querySelectorAll('.ph-reveal');

  // ---- timeline ------------------------------------------------
  // Each entry is a [start, end] window in overall progress. Tuned so no two
  // beats overlap in a way that reads as two things happening at once.
  const T = {
    cue:        [0.00, 0.06],  // scroll affordance fades
    type:       [0.07, 0.20],  // 1. message types into the input
    who:        [0.21, 0.33],  // 2. "Who's this about?" cards appear
    scanScroll: [0.34, 0.45],  // 3. screen scrolls down to the AI Coach banner
    toReplies:  [0.46, 0.53],  // scene change
    replyCards: [0.54, 0.66],  // 4. reply suggestions appear
    toSwipe:    [0.68, 0.74],  // scene change
    drag:       [0.75, 0.86],  // 5. card dragged right, held before completion
    toChat:     [0.87, 0.92],  // scene change
    chatMsgs:   [0.91, 0.985]  // 6. practice chat (lands before the pin releases)
  };

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  // Normalised progress through a timeline window.
  const seg = (p, [a, b]) => clamp((p - a) / (b - a), 0, 1);
  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const easeOut   = (t) => 1 - Math.pow(1 - t, 3);
  const lerp = (a, b, t) => a + (b - a) * t;

  // A scene change is a hand-off, not a 50/50 dissolve: the outgoing screen
  // clears out over the first ~55% of the window and the incoming one arrives
  // over the last ~55%. A straight crossfade left both screens legible at
  // once mid-transition, which read as two screens overlapping.
  // 0.7 leaves both screens at ~30% mid-handoff: too faint to read as two
  // overlapping screens, but without the near-blank frame a sharper split gave.
  const HANDOFF = 0.7;
  const fadeOutWin = ([a, b]) => [a, a + (b - a) * HANDOFF];
  const fadeInWin  = ([a, b]) => [b - (b - a) * HANDOFF, b];

  function sceneAlpha(p, inWin, outWin) {
    const fadeIn = inWin ? seg(p, fadeInWin(inWin)) : 1;
    const fadeOut = outWin ? 1 - seg(p, fadeOutWin(outWin)) : 1;
    return Math.min(fadeIn, fadeOut);
  }
  // Position offset for the incoming/outgoing slide, matched to the same
  // sub-windows so movement and opacity stay in sync.
  const slideIn  = (p, win) => seg(p, fadeInWin(win));
  const slideOut = (p, win) => seg(p, fadeOutWin(win));

  // Staggered reveal: each element gets its own slice of the window, offset by
  // its data-reveal index.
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

  // How far the scan screen can scroll internally — measured, not hardcoded,
  // so it stays correct if the content or phone size changes.
  let scanScrollMax = 0;
  function measure() {
    if (!scroller) return;
    const screen = scroller.parentElement; // .ph-scene--scan
    scanScrollMax = Math.max(0, scroller.offsetHeight - screen.clientHeight);
  }

  function render(p) {
    // --- scroll affordance ---
    if (cue) cue.style.opacity = 1 - seg(p, T.cue);

    // --- scene visibility ---
    const aScan    = sceneAlpha(p, null,          T.toReplies);
    const aReplies = sceneAlpha(p, T.toReplies,   T.toSwipe);
    const aSwipe   = sceneAlpha(p, T.toSwipe,     T.toChat);
    const aChat    = sceneAlpha(p, T.toChat,      null);

    // Slight vertical offset during hand-off gives the scene change depth
    // without ever letting two scenes read as overlapping content.
    const SLIDE = 26;
    scanScene.style.opacity     = aScan;
    scanScene.style.transform   = `translateY(${lerp(0, -SLIDE, slideOut(p, T.toReplies))}px)`;
    scanScene.style.visibility  = aScan    > 0.01 ? 'visible' : 'hidden';

    repliesScene.style.opacity    = aReplies;
    repliesScene.style.transform  = `translateY(${lerp(SLIDE, 0, slideIn(p, T.toReplies)) + lerp(0, -SLIDE, slideOut(p, T.toSwipe))}px)`;
    repliesScene.style.visibility = aReplies > 0.01 ? 'visible' : 'hidden';

    swipeScene.style.opacity      = aSwipe;
    swipeScene.style.transform    = `translateY(${lerp(SLIDE, 0, slideIn(p, T.toSwipe)) + lerp(0, -SLIDE, slideOut(p, T.toChat))}px)`;
    swipeScene.style.visibility   = aSwipe  > 0.01 ? 'visible' : 'hidden';

    chatScene.style.opacity       = aChat;
    chatScene.style.transform     = `translateY(${lerp(SLIDE, 0, slideIn(p, T.toChat))}px)`;
    chatScene.style.visibility    = aChat   > 0.01 ? 'visible' : 'hidden';

    // --- 1. message types in ---
    const tType = seg(p, T.type);
    if (typedEl && placeholder) {
      const chars = Math.round(MESSAGE.length * tType);
      typedEl.textContent = MESSAGE.slice(0, chars);
      typedEl.hidden = chars === 0;
      placeholder.style.display = chars === 0 ? '' : 'none';
    }
    // Get Suggestions is disabled until there's a message — same as the app
    if (generateBtn) {
      const ready = tType > 0.15;
      generateBtn.style.opacity = ready ? 1 : 0.4;
      generateBtn.style.filter  = ready ? '' : 'saturate(0.3)';
    }

    // --- 2. who's-this-about cards ---
    stagger(scanReveals, seg(p, T.who));

    // --- 3. scroll down to the AI Coach banner ---
    const tScroll = easeInOut(seg(p, T.scanScroll));
    if (scroller) scroller.style.transform = `translateY(${-scanScrollMax * tScroll}px)`;
    if (coachCard) {
      // Card lifts into focus as it comes into view
      coachCard.style.boxShadow = `0 ${lerp(0, 10, tScroll)}px ${lerp(0, 24, tScroll)}px rgba(236,72,153,${lerp(0, 0.18, tScroll)})`;
      coachCard.style.borderColor = tScroll > 0.5 ? 'var(--accent-border)' : '';
    }

    // --- 4. reply suggestion cards ---
    stagger(replyReveals, seg(p, T.replyCards), 0.5);

    // --- 5. swipe card held mid-drag ---
    // Deliberately stops at 62% of the way to the commit threshold: the card
    // never leaves, and no match state is ever reached.
    const tDrag = easeOut(seg(p, T.drag));
    // ~60% of the app's commit threshold — far enough that the stamp is fully
    // lit and the intent is unmistakable, but the card never leaves and no
    // match state is ever reached.
    const DRAG_MAX = 44;
    const dragX = lerp(0, DRAG_MAX, tDrag);
    if (swipeCard) swipeCard.style.transform = `translateX(${dragX}px) rotate(${dragX * 0.1}deg)`;
    if (stampLike) stampLike.style.opacity = clamp(dragX / 28, 0, 1);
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

    // --- tab bar follows the active scene ---
    if (tabHome)  tabHome.classList.toggle('ph-tab--active', aSwipe > 0.5);
    if (tabChats) tabChats.classList.toggle('ph-tab--active', aChat > 0.5);
  }

  // ---- scroll plumbing ----
  // Passive listener + rAF coalescing: one render per frame at most, and the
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

  function onResize() {
    measure();
    onScroll();
  }

  measure();
  render(0);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize);
  // Fonts/images landing late change the measured scroll height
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
