/* The Proof Reactor — technologies motion core + wiring (2026-12-27).
   Pure helpers are UMD-exported for Node tests; DOM work is guarded.
   Injects the rotating reactor cube, tilts proof/technology cards with
   pointer glare, flips cards in with stagger (including cards rendered
   later by the explorer filter) and counts the hero facts up. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ProofReactor = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  /* Pointer offset (-1..1) -> clamped tilt degrees. */
  function tiltFor(nx, ny, max) {
    return { rx: clamp(-ny * max, -max, max), ry: clamp(nx * max, -max, max) };
  }
  function easeOutCubic(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  /* Capped stagger so long grids never wait on late cards. */
  function staggerDelay(i, step, cap) {
    return Math.min(Math.max(i, 0) * step, cap);
  }
  /* Count-up value at progress t (0..1). */
  function countValue(target, t) {
    return Math.round(target * easeOutCubic(t));
  }
  /* Parse a fact like "05" or "100+" into number + suffix + pad width. */
  function parseFact(text) {
    var m = String(text).trim().match(/^(\d+)(\D*)$/);
    if (!m) return null;
    return { value: parseInt(m[1], 10), suffix: m[2] || '', pad: m[1].length };
  }
  function formatFact(fact, value) {
    var s = String(value);
    while (s.length < fact.pad) s = '0' + s;
    return s + fact.suffix;
  }
  var FACES = [
    ['C++20', 'NEXA MACHINE'], ['SPRING BOOT', 'STORYSPACE'],
    ['MACHINE LEARNING', 'DIRECTION'], ['DEBIAN 13', 'MAC'],
    ['THREE.JS', 'METRO DASH 3D'], ['PROOF', 'NOT PROMISES']
  ];
  var CHIPS = ['Python', 'React', 'SQL', 'Docker'];
  return { clamp: clamp, tiltFor: tiltFor, easeOutCubic: easeOutCubic,
    staggerDelay: staggerDelay, countValue: countValue,
    parseFact: parseFact, formatFact: formatFact, FACES: FACES, CHIPS: CHIPS };
});

(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var core = (typeof self !== 'undefined' && self.ProofReactor) || null;
  if (!core) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* Build the reactor stage inside the intro. */
  var intro = document.querySelector('.technology-intro');
  var reactor = null;
  if (intro) {
    intro.classList.add('pr-intro');
    reactor = document.createElement('div');
    reactor.className = 'pr-reactor';
    reactor.setAttribute('aria-hidden', 'true');
    var tag = document.createElement('span');
    tag.className = 'pr-tag';
    tag.appendChild(document.createTextNode('PROOF REACTOR '));
    var live = document.createElement('b');
    live.textContent = '● CORE ONLINE';
    tag.appendChild(live);
    reactor.appendChild(tag);
    var stage = document.createElement('div');
    stage.className = 'pr-stage';
    ['pr-ring pr-r1', 'pr-ring pr-r2'].forEach(function (cls) {
      var ring = document.createElement('span');
      ring.className = cls;
      for (var i = 0; i < 3; i++) ring.appendChild(document.createElement('i'));
      stage.appendChild(ring);
    });
    var cube = document.createElement('div');
    cube.className = 'pr-cube';
    core.FACES.forEach(function (face, i) {
      var el = document.createElement('div');
      el.className = 'pr-face pr-f' + (i + 1);
      var inner = document.createElement('span');
      inner.appendChild(document.createTextNode(face[0]));
      var small = document.createElement('small');
      small.textContent = face[1];
      inner.appendChild(small);
      el.appendChild(inner);
      cube.appendChild(el);
    });
    stage.appendChild(cube);
    reactor.appendChild(stage);
    core.CHIPS.forEach(function (label, i) {
      var chip = document.createElement('span');
      chip.className = 'pr-chip pr-c' + (i + 1);
      chip.textContent = label;
      reactor.appendChild(chip);
    });
    intro.appendChild(reactor);
  }

  /* Pause reactor animation offscreen / hidden tab. */
  if (reactor && !reduce) {
    var visible = true;
    function syncPause() {
      reactor.classList.toggle('pr-paused', !visible || document.hidden);
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        syncPause();
      }, { threshold: 0.05 }).observe(reactor);
    }
    document.addEventListener('visibilitychange', syncPause);
  }

  /* Pointer tilt + glare, delegated so re-rendered cards just work. */
  if (fine && !reduce) {
    document.addEventListener('pointermove', function (e) {
      var card = e.target.closest
        ? e.target.closest('.evidence-project,.technology-card') : null;
      if (!card) return;
      var r = card.getBoundingClientRect();
      var nx = ((e.clientX - r.left) / r.width) * 2 - 1;
      var ny = ((e.clientY - r.top) / r.height) * 2 - 1;
      var tilt = core.tiltFor(nx, ny, 7);
      card.style.setProperty('--pr-rx', tilt.rx.toFixed(2) + 'deg');
      card.style.setProperty('--pr-ry', tilt.ry.toFixed(2) + 'deg');
      card.style.setProperty('--pr-mx', (((nx + 1) / 2) * 100).toFixed(1) + '%');
      card.style.setProperty('--pr-my', (((ny + 1) / 2) * 100).toFixed(1) + '%');
    }, { passive: true });
    document.addEventListener('pointerout', function (e) {
      var card = e.target.closest
        ? e.target.closest('.evidence-project,.technology-card') : null;
      if (!card || (e.relatedTarget && card.contains(e.relatedTarget))) return;
      card.style.setProperty('--pr-rx', '0deg');
      card.style.setProperty('--pr-ry', '0deg');
    }, { passive: true });
  }

  /* Flip-in with stagger; explorer cards re-render on filter. */
  var io = null;
  function arm(el, i) {
    if (reduce || el.dataset.prArmed) return;
    el.dataset.prArmed = '1';
    el.style.setProperty('--pr-delay', core.staggerDelay(i, 65, 520) + 'ms');
    el.classList.add('pr-flip');
  }
  if (!reduce && 'IntersectionObserver' in window) {
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) {
          arm(e.target, Number(e.target.dataset.prIndex || 0));
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -4% 0px' });
  }
  function watch(el, i) {
    if (reduce || el.dataset.prIndex !== undefined) return;
    el.dataset.prIndex = String(i % 12);
    if (io) io.observe(el); else arm(el, i % 12);
  }
  document.querySelectorAll('.evidence-project,.technology-controls,.technology-note')
    .forEach(function (el, i) { watch(el, i); });
  var grid = document.getElementById('technologyGrid');
  function watchCards() {
    if (!grid) return;
    grid.querySelectorAll('.technology-card:not([data-pr-index])')
      .forEach(function (el, i) { watch(el, i); });
  }
  watchCards();
  if (grid && !reduce && 'MutationObserver' in window) {
    new MutationObserver(watchCards).observe(grid, { childList: true });
  }

  /* Hero facts count up once visible. */
  if (!reduce) {
    document.querySelectorAll('.technology-facts b').forEach(function (node) {
      var fact = core.parseFact(node.textContent);
      if (!fact || fact.value <= 0) return;
      var started = false;
      function run() {
        if (started) return;
        started = true;
        var start = performance.now(), dur = 1200;
        (function tick(now) {
          var t = (now - start) / dur;
          node.textContent = core.formatFact(fact, core.countValue(fact.value, t));
          if (t < 1) requestAnimationFrame(tick);
        })(start);
      }
      if ('IntersectionObserver' in window) {
        var obs = new IntersectionObserver(function (es) {
          if (es[0].isIntersecting) { run(); obs.disconnect(); }
        }, { threshold: 0.4 });
        obs.observe(node);
      } else run();
    });
  }
})();
