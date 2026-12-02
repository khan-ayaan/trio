(function () {
  'use strict';

  var STORAGE_MD = 'trio-slides-md';
  var STORAGE_THEME = 'trio-slides-theme';
  var DEBOUNCE_MS = 150;

  var SAMPLE_DECK = [
    '# Three tools, one team',
    '',
    '### How a **planner**, a **builder**, and a **reviewer** ship calm software',
    '',
    'Written in `Trio Slides`. Separate slides with `---` and press **Present** or `F5`.',
    '',
    '---',
    '',
    '## Division of focus',
    '',
    '- **Planner**: maps constraints, edge cases, and *clear boundaries*',
    '- **Builder**: turns the specification into small, readable code',
    '- **Reviewer**: verifies behavior, security, and edge cases',
    '',
    '1. Agree on the contract first',
    '2. Keep changes small and reversible',
    '3. Verify against real acceptance checks',
    '',
    '---',
    '',
    '## A tight handoff loop',
    '',
    '```js',
    'function ship(brief) {',
    '  const plan = planner.design(brief);',
    '  const patch = builder.implement(plan);',
    '  return reviewer.check(patch, plan.criteria);',
    '}',
    '```',
    '',
    'Each role hands off an explicit artifact rather than guesswork.',
    '',
    '---',
    '',
    '## Calm collaboration',
    '',
    '> Clarity before speed keeps small teams moving steadily without rework.',
    '',
    'Switch themes with the picker, export to PDF via `Print`, or jump back to [slide one](#top).'
  ].join('\n');

  var editor = document.getElementById('editor');
  var slidesList = document.getElementById('slides-list');
  var slideCountEl = document.getElementById('slide-count');
  var themePicker = document.getElementById('theme-picker');
  var presentBtn = document.getElementById('present-btn');
  var printBtn = document.getElementById('print-btn');
  var presentOverlay = document.getElementById('present-overlay');
  var presentViewport = document.getElementById('present-viewport');
  var presentBody = document.getElementById('present-body');
  var presentCounter = document.getElementById('present-counter');

  var slides = [];
  var isPresenting = false;
  var presentIndex = 0;
  var enteredFullscreen = false;
  var debounceTimer = null;

  function getStorage(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }

  function setStorage(key, val) {
    try { window.localStorage.setItem(key, val); } catch (e) {}
  }

  function applyTheme(theme) {
    var safeTheme = theme === 'ink' ? 'ink' : 'paper';
    document.documentElement.setAttribute('data-theme', safeTheme);
    themePicker.value = safeTheme;
    setStorage(STORAGE_THEME, safeTheme);
  }

  function updateScales() {
    var firstCard = slidesList.querySelector('.slide-viewport');
    if (firstCard) {
      var cardWidth = firstCard.getBoundingClientRect().width;
      if (cardWidth > 0) slidesList.style.setProperty('--slide-scale', String(cardWidth / 1280));
    }
    if (isPresenting) {
      var scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
      presentViewport.style.width = (1280 * scale) + 'px';
      presentViewport.style.height = (720 * scale) + 'px';
      presentViewport.style.setProperty('--slide-scale', String(scale));
    }
  }

  function renderPresentSlide() {
    if (!slides.length) { exitPresent(); return; }
    presentIndex = Math.max(0, Math.min(presentIndex, slides.length - 1));
    presentBody.innerHTML = slides[presentIndex].html;
    presentCounter.textContent = (presentIndex + 1) + ' / ' + slides.length;
  }

  function updateDeck() {
    slides = window.TrioMarkdown.parseSlides(editor.value);
    slideCountEl.textContent = slides.length + (slides.length === 1 ? ' slide' : ' slides');
    presentBtn.disabled = slides.length === 0;

    if (slides.length === 0) {
      slidesList.innerHTML = '<p class="empty-state">No slides yet. Write some Markdown in the editor.</p>';
    } else {
      slidesList.innerHTML = slides.map(function (slide, idx) {
        return '<article class="slide-item" data-slide-index="' + idx + '">' +
          '<div class="slide-label">' + (idx + 1) + '</div>' +
          '<div class="slide-viewport"><div class="slide-canvas"><div class="slide-body">' +
          slide.html + '</div></div></div></article>';
      }).join('');
    }
    updateScales();
    if (isPresenting) renderPresentSlide();
  }

  function flushUpdate() {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    updateDeck();
  }

  function getNearestSlideIndex() {
    if (!slides.length) return 0;
    var pos = typeof editor.selectionStart === 'number' ? editor.selectionStart : 0;
    var caretLine = editor.value.slice(0, pos).split(/\r?\n/).length - 1;
    var bestIdx = 0;
    var bestDist = Infinity;
    for (var i = 0; i < slides.length; i++) {
      var s = slides[i];
      var dist = caretLine < s.startLine ? s.startLine - caretLine : (caretLine > s.endLine ? caretLine - s.endLine : 0);
      if (dist < bestDist) { bestDist = dist; bestIdx = i; }
    }
    return bestIdx;
  }

  function enterPresent() {
    flushUpdate();
    if (!slides.length) return;
    isPresenting = true;
    enteredFullscreen = false;
    presentIndex = getNearestSlideIndex();
    editor.blur();
    presentOverlay.hidden = false;
    renderPresentSlide();
    updateScales();
    presentOverlay.focus({ preventScroll: true });
    if (presentOverlay.requestFullscreen) {
      try { Promise.resolve(presentOverlay.requestFullscreen()).catch(function () {}); } catch (e) {}
    }
  }

  function exitPresent() {
    if (!isPresenting) return;
    isPresenting = false;
    enteredFullscreen = false;
    presentOverlay.hidden = true;
    if (document.fullscreenElement && document.exitFullscreen) {
      try { Promise.resolve(document.exitFullscreen()).catch(function () {}); } catch (e) {}
    }
  }

  function goToSlide(idx) {
    var clamped = Math.max(0, Math.min(idx, slides.length - 1));
    if (clamped !== presentIndex) {
      presentIndex = clamped;
      renderPresentSlide();
    }
  }

  editor.addEventListener('input', function () {
    setStorage(STORAGE_MD, editor.value);
    if (debounceTimer !== null) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function () { debounceTimer = null; updateDeck(); }, DEBOUNCE_MS);
  });

  themePicker.addEventListener('change', function () { applyTheme(themePicker.value); });
  presentBtn.addEventListener('click', enterPresent);
  printBtn.addEventListener('click', function () { flushUpdate(); window.print(); });
  window.addEventListener('beforeprint', flushUpdate);

  presentOverlay.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('a')) {
      e.preventDefault();
    }
    goToSlide(presentIndex + 1);
  });

  document.addEventListener('fullscreenchange', function () {
    if (document.fullscreenElement) {
      enteredFullscreen = true;
      updateScales();
    } else if (isPresenting && enteredFullscreen) {
      exitPresent();
    }
  });

  window.addEventListener('keydown', function (e) {
    if (!isPresenting) {
      if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && e.target === editor)) {
        e.preventDefault();
        enterPresent();
      }
      return;
    }
    if (document.activeElement === editor) editor.blur();

    var keyActions = {
      ArrowRight: function () { goToSlide(presentIndex + 1); },
      ArrowDown: function () { goToSlide(presentIndex + 1); },
      ' ': function () { goToSlide(presentIndex + 1); },
      PageDown: function () { goToSlide(presentIndex + 1); },
      ArrowLeft: function () { goToSlide(presentIndex - 1); },
      ArrowUp: function () { goToSlide(presentIndex - 1); },
      PageUp: function () { goToSlide(presentIndex - 1); },
      Home: function () { goToSlide(0); },
      End: function () { goToSlide(slides.length - 1); },
      Escape: exitPresent
    };

    if (Object.prototype.hasOwnProperty.call(keyActions, e.key)) {
      e.preventDefault();
      e.stopPropagation();
      keyActions[e.key]();
    } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  if (window.ResizeObserver) new window.ResizeObserver(updateScales).observe(slidesList);
  window.addEventListener('resize', updateScales);

  applyTheme(getStorage(STORAGE_THEME) === 'ink' ? 'ink' : 'paper');
  var savedMd = getStorage(STORAGE_MD);
  if (savedMd === null) {
    editor.value = SAMPLE_DECK;
    setStorage(STORAGE_MD, SAMPLE_DECK);
  } else {
    editor.value = savedMd;
  }
  updateDeck();
})();
