/* The Signal Trace — timeline motion core + wiring (2026-12-27).
   Pure helpers are UMD-exported for Node tests; DOM work is guarded.
   Pulses travel the five repository lines, the scope panel tilts in 3D,
   metrics count up, and commit plates flip in with stagger — including
   plates rendered later by the live GitHub feed. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TimelineTrace = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  /* Pulse position along a line: fraction 0..1 of the panel width. */
  function pulseFrac(t, speed, phase) {
    var f = (phase + t * speed) % 1;
    return f < 0 ? f + 1 : f;
  }
  /* Pointer offset (-1..1) -> clamped tilt degrees. */
  function tiltFor(nx, ny, max) {
    return { rx: clamp(-ny * max, -max, max), ry: clamp(nx * max, -max, max) };
  }
  function easeOutCubic(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  /* Capped stagger so long feeds never wait on late plates. */
  function staggerDelay(i, step, cap) {
    return Math.min(Math.max(i, 0) * step, cap);
  }
  /* Count-up value at progress t (0..1). */
  function countValue(target, t) {
    return Math.round(target * easeOutCubic(t));
  }
  /* The five lines: y as fraction of the SVG viewBox height (150),
     speed in panel-widths per ms, phase offset, colour token. */
  var LINES = [
    { y: 22 / 150, speed: 0.000055, phase: 0.08, token: '--repo-nexa' },
    { y: 52 / 150, speed: 0.000042, phase: 0.42, token: '--repo-storyspace' },
    { y: 82 / 150, speed: 0.000064, phase: 0.71, token: '--repo-mac' },
    { y: 112 / 150, speed: 0.000048, phase: 0.25, token: '--repo-metro' },
    { y: 140 / 150, speed: 0.000058, phase: 0.88, token: '--repo-portfolio' }
  ];
  return { clamp: clamp, pulseFrac: pulseFrac, tiltFor: tiltFor,
    easeOutCubic: easeOutCubic, staggerDelay: staggerDelay,
    countValue: countValue, LINES: LINES };
});

(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var core = (typeof self !== 'undefined' && self.TimelineTrace) || null;
  if (!core) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* Wrap the graph + month ruler in the oscilloscope panel. */
  var graph = document.querySelector('.tl-graph');
  var months = document.querySelector('.tl-months');
  var scope = null, pulses = [];
  if (graph && graph.parentNode) {
    scope = document.createElement('div');
    scope.className = 'st-scope';
    graph.parentNode.insertBefore(scope, graph);
    scope.appendChild(graph);
    if (months) scope.appendChild(months);
    var scan = document.createElement('span');
    scan.className = 'st-scan'; scan.setAttribute('aria-hidden', 'true');
    scope.appendChild(scan);
    var tag = document.createElement('span');
    tag.className = 'st-tag'; tag.setAttribute('aria-hidden', 'true');
    tag.appendChild(document.createTextNode('SIGNAL TRACE '));
    var dot = document.createElement('b'); dot.textContent = '● LIVE';
    tag.appendChild(dot); scope.appendChild(tag);
    core.LINES.forEach(function (line) {
      var p = document.createElement('span');
      p.className = 'st-pulse'; p.setAttribute('aria-hidden', 'true');
      p.style.setProperty('--pulse', 'var(' + line.token + ')');
      scope.appendChild(p);
      pulses.push({ el: p, line: line });
    });
  }

  function placePulses(t) {
    if (!scope || !graph) return;
    var w = scope.clientWidth, gh = graph.clientHeight;
    var top = graph.offsetTop;
    pulses.forEach(function (p) {
      var x = core.pulseFrac(reduce ? 0 : t, p.line.speed, p.line.phase) * w;
      var y = top + p.line.y * gh;
      p.el.style.transform = 'translate(' + x + 'px,' + y + 'px) translateZ(52px)';
      var fade = Math.min(x / 70, (w - x) / 70, 1);
      p.el.style.opacity = String(Math.max(fade, 0));
    });
  }

  /* 3D tilt, lerped; fine pointers only. */
  var tx = 0, ty = 0, cx = 0, cy = 0;
  if (scope && fine && !reduce) {
    scope.addEventListener('pointermove', function (e) {
      var r = scope.getBoundingClientRect();
      var nx = ((e.clientX - r.left) / r.width) * 2 - 1;
      var ny = ((e.clientY - r.top) / r.height) * 2 - 1;
      var tilt = core.tiltFor(nx, ny, 4.5);
      tx = tilt.rx; ty = tilt.ry;
    });
    scope.addEventListener('pointerleave', function () { tx = 0; ty = 0; });
  }

  var raf = 0, running = false, scopeVisible = true;
  function loop(t) {
    placePulses(t);
    if (scope && fine && !reduce) {
      cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
      scope.style.transform = 'rotateX(' + cx.toFixed(3) + 'deg) rotateY(' + cy.toFixed(3) + 'deg)';
    }
    if (running) raf = requestAnimationFrame(loop);
  }
  function setRunning(on) {
    if (on === running) return;
    running = on;
    if (on) raf = requestAnimationFrame(loop);
    else cancelAnimationFrame(raf);
  }
  if (scope) {
    placePulses(0);
    if (!reduce) {
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) {
          scopeVisible = es[0].isIntersecting;
          setRunning(scopeVisible && !document.hidden);
        }, { threshold: 0.05 }).observe(scope);
      } else setRunning(true);
      document.addEventListener('visibilitychange', function () {
        setRunning(scopeVisible && !document.hidden);
      });
    }
  }

  /* Flip-in plates: metrics, method columns, and feed cards as they
     render (MutationObserver) and scroll into view. */
  function arm(el, i) {
    if (reduce || el.dataset.stArmed) return;
    el.dataset.stArmed = '1';
    el.style.setProperty('--st-delay', core.staggerDelay(i, 70, 560) + 'ms');
    el.classList.add(el.classList.contains('timeline-event') ? 'st-plate' : 'st-flip');
  }
  var io = null;
  if (!reduce && 'IntersectionObserver' in window) {
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { arm(e.target, Number(e.target.dataset.stIndex || 0)); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -4% 0px' });
  }
  function watch(el, i) {
    if (reduce) return;
    el.dataset.stIndex = String(i % 12);
    if (io) io.observe(el); else arm(el, i % 12);
  }
  document.querySelectorAll('.timeline-metric, .timeline-method-grid article')
    .forEach(function (el, i) { watch(el, i); });

  var list = document.getElementById('timelineList');
  function watchCards() {
    if (!list) return;
    list.querySelectorAll('.timeline-event:not([data-st-index])')
      .forEach(function (el, i) { watch(el, i); });
  }
  watchCards();
  if (list && !reduce && 'MutationObserver' in window) {
    new MutationObserver(watchCards).observe(list, { childList: true, subtree: true });
  }

  /* Metric count-up when the live numbers land. */
  if (!reduce && 'MutationObserver' in window) {
    ['timelineCommitCount', 'timelineProjectCount'].forEach(function (id) {
      var node = document.getElementById(id);
      if (!node) return;
      var done = false;
      new MutationObserver(function () {
        var target = parseInt(node.textContent, 10);
        if (done || !Number.isFinite(target) || target <= 0) return;
        done = true;
        var start = performance.now(), dur = 1100;
        (function tick(now) {
          var t = (now - start) / dur;
          node.textContent = String(core.countValue(target, t));
          if (t < 1) requestAnimationFrame(tick);
        })(start);
      }).observe(node, { childList: true, characterData: true, subtree: true });
    });
  }
})();
