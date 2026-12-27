/* About 3D — The Prism Portrait. Pure core (Node-testable) + DOM wiring:
   spring-tilt portrait and facet plates, day/night prism switch, turning
   gem paused offscreen, flip-in facets, count-up proof, copyable one-liner.
   Text nodes only; no dynamic code. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.PrismPortrait = api;
  if (typeof document !== 'undefined') api.init();
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  var MODES = {
    day: {
      kicker: 'BY DAY — THE ENGINEER',
      title: 'Systems, designed and proven.',
      copy: 'A C++20 virtual machine with demand paging and IPC quotas. A Spring Boot platform with BCrypt auth and PostgreSQL migrations. A CI-verified 1.8 GB Debian ISO. Every claim carries a number, a test suite or a stated limit.',
      tags: ['C++20 VM', 'Spring Boot', 'Debian 13 ISO', 'CI on five platforms']
    },
    night: {
      kicker: 'BY NIGHT — THE PERFORMER',
      title: 'Stage lights, same discipline.',
      copy: 'Selected for the Theatre Round of THE STAGE, BRAC University’s Silver Jubilee Cultural Competition 2026 — singing, solo. Prepare, perform, no hiding behind the build. The stage and the kernel reward the same thing: nerve under load.',
      tags: ['Singing (solo)', 'THE STAGE · Theatre Round', 'CSE Research Day 2026', 'Dhaka']
    }
  };

  function isValidMode(key) { return key === 'day' || key === 'night'; }
  function modeCopy(key) { return MODES[isValidMode(key) ? key : 'day']; }
  function nextMode(key) { return key === 'day' ? 'night' : 'day'; }

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  /* Pointer offset in [-1,1] -> tilt degrees, clamped. */
  function tiltFor(nx, ny, max) {
    var m = typeof max === 'number' ? max : 9;
    return { rx: clamp(-ny, -1, 1) * m, ry: clamp(nx, -1, 1) * m };
  }
  function staggerDelay(i) { return clamp(i, 0, 12) * 110; }
  function countValue(end, t) {
    var e = Math.max(0, Number(end) || 0);
    var p = clamp(Number(t) || 0, 0, 1);
    return Math.round(e * (1 - Math.pow(1 - p, 3)));
  }
  function formatCount(value, suffix) {
    return String(Math.round(Number(value) || 0)) + (suffix || '');
  }
  function oneLiner() {
    return 'Jamil Atik Tajwar — AI/ML and systems designer, BRAC University CSE class of 2030, building in Dhaka. A C++20 virtual machine, a Spring Boot platform, a CI-verified Debian ISO and a 3D Dhaka Metro runner. Open to freelance and research.';
  }

  function init() {
    var board = document.querySelector('.prism-board');
    if (!board) return;
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia('(pointer: fine)').matches;
    board.classList.add('pr-js');
    if (!reduced) board.classList.add('pr-arm');

    var status = board.querySelector('.prism-status');
    function say(msg) { if (status) status.textContent = msg; }

    /* Day / night switch */
    var buttons = Array.prototype.slice.call(board.querySelectorAll('.prism-toggle button[data-mode]'));
    var kicker = board.querySelector('.prism-mode-kicker');
    var title = board.querySelector('.prism-mode-title');
    var copy = board.querySelector('.prism-mode-copy');
    var tags = board.querySelector('.prism-mode-tags');
    var stageText = board.querySelector('.prism-mode-text');
    function setMode(key, announce) {
      var mode = isValidMode(key) ? key : 'day';
      var data = modeCopy(mode);
      board.setAttribute('data-mode', mode);
      buttons.forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-mode') === mode ? 'true' : 'false');
      });
      if (kicker) kicker.textContent = data.kicker;
      if (title) title.textContent = data.title;
      if (copy) copy.textContent = data.copy;
      if (tags) {
        while (tags.firstChild) tags.removeChild(tags.firstChild);
        data.tags.forEach(function (t) {
          var s = document.createElement('span');
          s.textContent = t;
          tags.appendChild(s);
        });
      }
      if (stageText && !reduced) {
        stageText.classList.remove('prism-swap');
        void stageText.offsetWidth;
        stageText.classList.add('prism-swap');
      }
      if (announce) say(mode === 'day' ? 'Day mode — the engineer.' : 'Night mode — the performer.');
    }
    buttons.forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-mode'), true); });
    });
    setMode('day', false);

    /* Copy the one-liner */
    var copyBtn = board.querySelector('.prism-copy');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var text = oneLiner();
        function done() { say('One-liner copied — paste it anywhere.'); }
        function fallback() {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); done(); }
          catch (e) { say('Copy blocked — the one-liner is in the hero above.'); }
          document.body.removeChild(ta);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, fallback);
        } else fallback();
      });
    }

    /* Spring tilt: portrait + facet plates (fine pointers only) */
    function addTilt(el, max, vars) {
      if (!el || reduced || !fine) return;
      var tx = 0, ty = 0, cx = 0, cy = 0, raf = 0, active = false;
      function frame() {
        cx += (tx - cx) * 0.12;
        cy += (ty - cy) * 0.12;
        el.style.setProperty(vars[0], cx.toFixed(2) + 'deg');
        el.style.setProperty(vars[1], cy.toFixed(2) + 'deg');
        if (active || Math.abs(tx - cx) > 0.01 || Math.abs(ty - cy) > 0.01) {
          raf = requestAnimationFrame(frame);
        } else raf = 0;
      }
      function kick() { if (!raf) raf = requestAnimationFrame(frame); }
      el.addEventListener('pointermove', function (ev) {
        var r = el.getBoundingClientRect();
        var nx = ((ev.clientX - r.left) / r.width) * 2 - 1;
        var ny = ((ev.clientY - r.top) / r.height) * 2 - 1;
        var t = tiltFor(nx, ny, max);
        tx = t.rx; ty = t.ry; active = true;
        el.style.setProperty('--mx', ((nx + 1) * 50).toFixed(1) + '%');
        el.style.setProperty('--my', ((ny + 1) * 50).toFixed(1) + '%');
        kick();
      });
      el.addEventListener('pointerleave', function () {
        tx = 0; ty = 0; active = false; kick();
      });
    }
    addTilt(document.querySelector('.about-portrait'), 8, ['--prx', '--pry']);
    Array.prototype.forEach.call(board.querySelectorAll('.prism-facet'), function (card) {
      addTilt(card, 7, ['--frx', '--fry']);
    });

    /* Flip-in facets + count-up proof + gem pause, all visibility-aware */
    var facets = Array.prototype.slice.call(board.querySelectorAll('.prism-facet'));
    facets.forEach(function (f, i) { f.style.setProperty('--i', String(i)); });
    var counters = Array.prototype.slice.call(board.querySelectorAll('[data-count]'));
    function runCount(el) {
      var end = Number(el.getAttribute('data-count')) || 0;
      var suffix = el.getAttribute('data-suffix') || '';
      if (reduced) { el.textContent = formatCount(end, suffix); return; }
      var start = null;
      function step(ts) {
        if (start === null) start = ts;
        var t = (ts - start) / 1400;
        el.textContent = formatCount(countValue(end, t), suffix);
        if (t < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
    if ('IntersectionObserver' in window) {
      var reveal = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          en.target.classList.add('pr-in');
          reveal.unobserve(en.target);
        });
      }, { threshold: 0.18 });
      facets.forEach(function (f) { reveal.observe(f); });
      var counted = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          runCount(en.target);
          counted.unobserve(en.target);
        });
      }, { threshold: 0.4 });
      counters.forEach(function (c) { counted.observe(c); });
      var gemWatch = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          board.classList.toggle('pr-paused', !en.isIntersecting || document.hidden);
        });
      }, { threshold: 0.05 });
      gemWatch.observe(board);
    } else {
      facets.forEach(function (f) { f.classList.add('pr-in'); });
      counters.forEach(runCount);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) board.classList.add('pr-paused');
    });
  }

  return {
    MODES: MODES, isValidMode: isValidMode, modeCopy: modeCopy, nextMode: nextMode,
    tiltFor: tiltFor, staggerDelay: staggerDelay, countValue: countValue,
    formatCount: formatCount, oneLiner: oneLiner, init: init
  };
});
