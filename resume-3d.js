/* Resume 3D — The Credential Monolith. Pure core (Node-testable) + DOM
   wiring: three reader lenses re-light the board, swap the pitch panel,
   drive the builds-cited meter and copyable line; count-up proof stats;
   spring tilt on the monolith; flip-in reveals incl. the sheet's job
   cards. Text nodes only; no dynamic code. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ResumeMonolith = api;
  if (typeof document !== 'undefined') api.init();
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  var LENSES = {
    recruiter: {
      kicker: 'LENS 01 · FOR RECRUITERS',
      title: 'Systems depth, hired on evidence.',
      copy: 'Five shipped builds, each with commits, tests and honest limits in public. A C++20 virtual machine, a Spring Boot platform, a CI-verified Debian ISO, a 3D runner and this 31-page portfolio — no inflated labels anywhere.',
      evidence: [
        'Nexa Machine — C++20 VM, demand paging, IPC quotas, C ABI, CI on five platforms',
        'StorySpace — Spring Boot, BCrypt auth, PostgreSQL, Android APK pipeline',
        'MAC — 1.8 GB SHA-256 live ISO, PipeWire, Orca accessibility stack'
      ],
      cited: 5, href: 'projects.html', link: 'See all five builds',
      line: 'Jamil Atik Tajwar — AI/ML & systems designer, BRAC CSE 2030, Dhaka. Five shipped builds (C++20 VM, Spring Boot platform, Debian ISO, 3D runner, this portfolio), each proven in public.'
    },
    freelance: {
      kicker: 'LENS 02 · FOR FREELANCE CLIENTS',
      title: 'Your build, engineered like his own.',
      copy: 'Web apps, Spring Boot backends, ML features and systems work — designed, built, tested and shipped with the same evidence standard as the five builds on this page. Email is fastest.',
      evidence: [
        'Full-stack delivery — Spring Boot + PostgreSQL backends, accessible web clients',
        'ML features — adaptive recommendations with diversity, live ML labs to inspect',
        'Proof of process — 3,600+ automated checks and browser tests guard this site'
      ],
      cited: 4, href: 'contact.html', link: 'Start a build',
      line: 'Freelance with Jamil Atik Tajwar (Dhaka, BRAC CSE 2030): web apps, Spring Boot backends, ML features and systems work — shipped with tests and honest limits, like his five public builds.'
    },
    research: {
      kicker: 'LENS 03 · FOR RESEARCH COLLABORATORS',
      title: 'AI/ML direction, systems foundation.',
      copy: 'Research direction is AI/ML on top of proven systems depth: adaptive recommendation logic in production-shaped code, trainable ML and neural labs, and a virtual machine built from first principles.',
      evidence: [
        'Adaptive recommendations — personalised, mood-based, diversity-aware ranking',
        'Trainable labs — perceptron and backpropagation networks you can run live',
        'CSE Research Day 2026 — registered; THE STAGE Theatre Round, Singing (solo)'
      ],
      cited: 3, href: 'labs.html', link: 'Run the labs',
      line: 'Research collaboration with Jamil Atik Tajwar (BRAC CSE 2030, Dhaka): AI/ML direction on a systems foundation — adaptive recommendations, trainable ML labs, a C++20 VM from first principles.'
    }
  };
  var ORDER = ['recruiter', 'freelance', 'research'];
  var TOTAL_BUILDS = 5;

  function isValidLens(key) { return ORDER.indexOf(key) !== -1; }
  function lensFor(key) { return isValidLens(key) ? LENSES[key] : LENSES.recruiter; }
  function citedPercent(key) {
    return Math.round((lensFor(key).cited / TOTAL_BUILDS) * 100);
  }
  function tiltFor(x, y, max) {
    var m = typeof max === 'number' ? max : 7;
    function clamp(v) { return Math.max(-1, Math.min(1, v)); }
    return { rx: +(clamp(y) * -m).toFixed(3), ry: +(clamp(x) * m).toFixed(3) };
  }
  function countValue(target, t) {
    var e = 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
    return Math.round(target * e);
  }
  function formatCount(value) {
    return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function pitchLine(key) { return lensFor(key).line; }

  function init() {
    var board = document.querySelector('.mono-board');
    if (!board) return;
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var tabs = Array.prototype.slice.call(board.querySelectorAll('.mono-lens'));
    var els = {
      kicker: board.querySelector('.mono-kicker'),
      title: board.querySelector('.mono-title'),
      copy: board.querySelector('.mono-copy'),
      evidence: board.querySelector('.mono-evidence'),
      meter: board.querySelector('.mono-meter-fill'),
      cited: board.querySelector('.mono-cited-value'),
      link: board.querySelector('.mono-link'),
      panel: board.querySelector('.mono-panel'),
      status: board.querySelector('.mono-status')
    };
    var current = 'recruiter';

    function select(key, focus) {
      if (!isValidLens(key)) key = 'recruiter';
      current = key;
      var lens = lensFor(key);
      board.setAttribute('data-lens', key);
      tabs.forEach(function (tab) {
        var on = tab.getAttribute('data-lens') === key;
        tab.setAttribute('aria-pressed', on ? 'true' : 'false');
        tab.classList.toggle('is-on', on);
        if (on && focus) tab.focus();
      });
      els.kicker.textContent = lens.kicker;
      els.title.textContent = lens.title;
      els.copy.textContent = lens.copy;
      while (els.evidence.firstChild) els.evidence.removeChild(els.evidence.firstChild);
      lens.evidence.forEach(function (item) {
        var li = document.createElement('li');
        li.textContent = item;
        els.evidence.appendChild(li);
      });
      els.meter.style.width = citedPercent(key) + '%';
      els.cited.textContent = lens.cited + ' / ' + TOTAL_BUILDS;
      els.link.setAttribute('href', lens.href);
      els.link.textContent = lens.link + ' ↗';
      els.status.textContent = lens.title + ' ' + lens.cited + ' of ' +
        TOTAL_BUILDS + ' builds cited.';
      if (!reduced) {
        els.panel.classList.remove('mono-swap');
        void els.panel.offsetWidth;
        els.panel.classList.add('mono-swap');
      }
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () {
        select(tab.getAttribute('data-lens'));
      });
      tab.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 :
          e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        select(ORDER[(i + d + ORDER.length) % ORDER.length], true);
      });
    });

    var copyBtn = board.querySelector('.mono-copy-btn');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var line = pitchLine(current);
      function done(ok) {
        els.status.textContent = ok ? 'Pitch line copied.' : line;
        copyBtn.textContent = ok ? 'Copied ✓' : 'Copy the pitch line';
        setTimeout(function () { copyBtn.textContent = 'Copy the pitch line'; }, 2200);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(line).then(function () { done(true); }, function () { done(false); });
      } else done(false);
    });

    /* Count-up proof stats, once, when the monolith scrolls into view. */
    var stats = Array.prototype.slice.call(board.querySelectorAll('.mono-stat b'));
    function runCounts() {
      stats.forEach(function (el) {
        var target = parseInt(el.getAttribute('data-count'), 10) || 0;
        var suffix = el.getAttribute('data-suffix') || '';
        if (reduced) { el.textContent = formatCount(target) + suffix; return; }
        var start = null;
        function frame(ts) {
          if (!start) start = ts;
          var t = Math.min(1, (ts - start) / 1100);
          el.textContent = formatCount(countValue(target, t)) + suffix;
          if (t < 1) requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      });
    }
    if ('IntersectionObserver' in window) {
      var counted = false;
      new IntersectionObserver(function (entries, io) {
        if (entries[0].isIntersecting && !counted) {
          counted = true; runCounts(); io.disconnect();
        }
      }, { threshold: 0.25 }).observe(board);
    } else runCounts();

    /* Flip-in reveals: board pieces plus the sheet's job cards. */
    var revealEls = Array.prototype.slice.call(
      document.querySelectorAll('.mono-reveal, .resume-job'));
    revealEls.forEach(function (el) { el.classList.add('mono-reveal'); });
    if (reduced || !('IntersectionObserver' in window)) {
      revealEls.forEach(function (el) { el.classList.add('is-in'); });
    } else {
      var io2 = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('is-in'); io2.unobserve(en.target); }
        });
      }, { threshold: 0.12 });
      revealEls.forEach(function (el) { io2.observe(el); });
    }

    /* Spring tilt on the monolith; pauses offscreen/hidden. */
    var scene = board.querySelector('.mono-scene');
    if (scene && fine && !reduced) {
      var tx = 0, ty = 0, cx = 0, cy = 0, raf = 0, visible = true;
      function loop() {
        cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
        var t = tiltFor(cx, cy, 7);
        scene.style.setProperty('--mono-rx', t.rx + 'deg');
        scene.style.setProperty('--mono-ry', t.ry + 'deg');
        if (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) raf = requestAnimationFrame(loop);
        else raf = 0;
      }
      function kick() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); }
      board.addEventListener('pointermove', function (e) {
        var r = board.getBoundingClientRect();
        tx = ((e.clientX - r.left) / r.width) * 2 - 1;
        ty = ((e.clientY - r.top) / r.height) * 2 - 1;
        kick();
      });
      board.addEventListener('pointerleave', function () { tx = 0; ty = 0; kick(); });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (en) { visible = en[0].isIntersecting; kick(); })
          .observe(board);
      }
      document.addEventListener('visibilitychange', kick);
    }

    select('recruiter');
  }

  return {
    LENSES: LENSES, ORDER: ORDER, isValidLens: isValidLens, lensFor: lensFor,
    citedPercent: citedPercent, tiltFor: tiltFor, countValue: countValue,
    formatCount: formatCount, pitchLine: pitchLine, init: init
  };
});
