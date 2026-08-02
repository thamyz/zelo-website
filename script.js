// ================================================================
// Zelo marketing site — script.js
// ================================================================

// ---- Resources dropdown ----
const resourcesBtn = document.getElementById('resourcesBtn');
const resourcesMenu = document.getElementById('resourcesMenu');

if (resourcesBtn && resourcesMenu) {
  resourcesBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = resourcesMenu.classList.toggle('open');
    resourcesBtn.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', () => {
    resourcesMenu.classList.remove('open');
    resourcesBtn.setAttribute('aria-expanded', 'false');
  });
}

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
