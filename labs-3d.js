/* The Orrery — orbital motion core + wiring for labs.html (2026-12-27).
   Pure helpers are UMD-exported for Node tests; DOM work is guarded. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LabsOrrery = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  /* Elliptical orbit position, angle in radians, radii as fractions of dome size. */
  function orbitPos(angle, rx, ry) {
    return { x: Math.cos(angle) * rx, y: Math.sin(angle) * ry };
  }
  /* Tangent direction (deg) so the satellite trail points backwards. */
  function trailDeg(angle, rx, ry) {
    var dx = -Math.sin(angle) * rx, dy = Math.cos(angle) * ry;
    return Math.atan2(dy, dx) * 180 / Math.PI;
  }
  /* Pointer offset (-1..1) -> clamped tilt degrees. */
  function tiltFor(nx, ny, max) {
    return { rx: clamp(-ny * max, -max, max), ry: clamp(nx * max, -max, max) };
  }
  function easeOutCubic(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  var SATELLITES = [
    { rx: 0.47, ry: 0.30, speed: 0.00042, phase: 0.6 },
    { rx: 0.38, ry: 0.44, speed: -0.00031, phase: 2.4 },
    { rx: 0.26, ry: 0.18, speed: 0.00068, phase: 4.1 }
  ];
  return { clamp: clamp, orbitPos: orbitPos, trailDeg: trailDeg, tiltFor: tiltFor, easeOutCubic: easeOutCubic, SATELLITES: SATELLITES };
});

(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var core = (typeof self !== 'undefined' && self.LabsOrrery) || null;
  if (!core) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var dome = document.getElementById('obsDome');
  var hero = document.querySelector('.obs-hero');

  /* Shooting star + satellites */
  var sats = [];
  if (hero && !reduce) {
    var shoot = document.createElement('span');
    shoot.className = 'orr-shoot'; shoot.setAttribute('aria-hidden', 'true');
    hero.appendChild(shoot);
  }
  if (dome) {
    core.SATELLITES.forEach(function (cfg, i) {
      var el = document.createElement('span');
      el.className = 'orr-sat orr-sat-' + (i + 1);
      el.setAttribute('aria-hidden', 'true');
      dome.appendChild(el);
      sats.push({ el: el, cfg: cfg });
    });
  }
  function placeSats(t) {
    if (!dome) return;
    var size = dome.clientWidth;
    sats.forEach(function (s) {
      var a = s.cfg.phase + (reduce ? 0 : t * s.cfg.speed);
      var p = core.orbitPos(a, s.cfg.rx, s.cfg.ry);
      s.el.style.transform = 'translate(' + (p.x * size) + 'px,' + (p.y * size) + 'px) translateZ(66px)';
      s.el.style.setProperty('--trail', (core.trailDeg(a, s.cfg.rx, s.cfg.ry) + 180) + 'deg');
    });
  }
  var raf = 0, running = false, domeVisible = true;
  function loop(t) { placeSats(t); if (running) raf = requestAnimationFrame(loop); }
  function setRunning(on) {
    if (reduce) { placeSats(0); return; }
    if (on && !running) { running = true; raf = requestAnimationFrame(loop); }
    if (!on && running) { running = false; cancelAnimationFrame(raf); }
  }
  if (dome && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      domeVisible = es[0].isIntersecting;
      setRunning(domeVisible && !document.hidden);
    }, { threshold: 0.05 }).observe(dome);
  } else setRunning(true);
  document.addEventListener('visibilitychange', function () {
    setRunning(domeVisible && !document.hidden);
  });
  window.addEventListener('resize', function () { if (reduce) placeSats(0); }, { passive: true });
  placeSats(0);

  /* Dome pointer parallax tilt (lerped) */
  if (dome && fine && !reduce && hero) {
    var target = { rx: 0, ry: 0 }, current = { rx: 0, ry: 0 }, tiltRaf = 0;
    function tiltLoop() {
      current.rx += (target.rx - current.rx) * 0.08;
      current.ry += (target.ry - current.ry) * 0.08;
      dome.style.setProperty('--orr-rx', current.rx.toFixed(2) + 'deg');
      dome.style.setProperty('--orr-ry', current.ry.toFixed(2) + 'deg');
      if (Math.abs(target.rx - current.rx) > 0.01 || Math.abs(target.ry - current.ry) > 0.01)
        tiltRaf = requestAnimationFrame(tiltLoop); else tiltRaf = 0;
    }
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      var nx = ((e.clientX - r.left) / r.width) * 2 - 1;
      var ny = ((e.clientY - r.top) / r.height) * 2 - 1;
      target = core.tiltFor(nx, ny, 7);
      if (!tiltRaf) tiltRaf = requestAnimationFrame(tiltLoop);
    }, { passive: true });
    hero.addEventListener('pointerleave', function () {
      target = { rx: 0, ry: 0 };
      if (!tiltRaf) tiltRaf = requestAnimationFrame(tiltLoop);
    });
  }

  /* Scroll flip-in plates (cards + routes), staggered within each batch */
  var plates = Array.prototype.slice.call(document.querySelectorAll('.obs-card, .obs-route'));
  plates.forEach(function (p) {
    p.querySelectorAll('li').forEach(function (li, i) { li.style.setProperty('--i', i); });
  });
  if (reduce || !('IntersectionObserver' in window)) {
    plates.forEach(function (p) { p.classList.add('orr-in'); });
  } else {
    plates.forEach(function (p) { p.classList.add('orr-flip'); });
    var io = new IntersectionObserver(function (entries) {
      var batch = entries.filter(function (e) { return e.isIntersecting; });
      batch.forEach(function (e, i) {
        e.target.style.setProperty('--d', (i % 4) * 90 + 'ms');
        e.target.classList.add('orr-in');
        io.unobserve(e.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    plates.forEach(function (p) { io.observe(p); });
    /* Safety: never leave a plate hidden */
    setTimeout(function () {
      plates.forEach(function (p) { p.classList.add('orr-in'); });
    }, 6000);
  }

  /* Card pointer tilt + glare tracking */
  if (fine && !reduce) {
    document.querySelectorAll('.obs-card').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        var nx = ((e.clientX - r.left) / r.width) * 2 - 1;
        var ny = ((e.clientY - r.top) / r.height) * 2 - 1;
        var t = core.tiltFor(nx, ny, 6);
        card.classList.add('orr-tilting');
        card.style.setProperty('--orr-crx', t.rx.toFixed(2) + 'deg');
        card.style.setProperty('--orr-cry', t.ry.toFixed(2) + 'deg');
        card.style.setProperty('--orr-mx', ((nx + 1) * 50) + '%');
        card.style.setProperty('--orr-my', ((ny + 1) * 50) + '%');
      }, { passive: true });
      card.addEventListener('pointerleave', function () {
        card.classList.remove('orr-tilting');
      });
    });
  }

  /* Stats count-up */
  var stats = document.querySelector('.obs-stats');
  if (stats && !reduce && 'IntersectionObserver' in window) {
    var nums = Array.prototype.slice.call(stats.querySelectorAll('b'));
    var finals = nums.map(function (b) { return parseInt(b.textContent, 10) || 0; });
    var counted = false;
    new IntersectionObserver(function (es, obs) {
      if (!es[0].isIntersecting || counted) return;
      counted = true; obs.disconnect();
      var start = performance.now(), dur = 1300;
      (function step(now) {
        var t = core.easeOutCubic((now - start) / dur);
        nums.forEach(function (b, i) {
          var v = Math.round(finals[i] * t);
          b.textContent = (v < 10 ? '0' : '') + v;
        });
        if (t < 1) requestAnimationFrame(step);
        else stats.classList.add('orr-counted');
      })(start);
    }, { threshold: 0.4 }).observe(stats);
  }
})();
