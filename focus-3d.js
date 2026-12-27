/* Focus 3D — The Aurora Summit. Pure core (Node-testable) + DOM wiring:
   eight bearings swing the compass needle and re-light the glass peaks —
   four surveyed in the code, four next mountains labelled, not claimed.
   Count-up survey stats, spring tilt, flip-in cards. Text nodes only. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.FocusSummit = api;
  if (typeof document !== 'undefined') api.init();
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  var BEARINGS = {
    systems: {
      deg: 45, surveyed: true,
      kicker: 'BEARING 045° NE · NEXA MACHINE',
      title: 'C++20, virtual memory and kernels.',
      copy: 'A portable VM core with assembler, guest processes, page tables, demand paging, TLB simulation, LRU replacement, swap, scheduling, IPC quotas and a virtual filesystem — behind a C ABI, tested in CI on five platforms.',
      stamp: 'SURVEYED · IN THE CODE',
      evidence: ['100+ commits · C++20 core · C ABI for host frontends', 'Demand paging · IPC quotas · per-process memory limits', 'CI across Linux, Windows, macOS, iOS and Android'],
      href: 'nexa-machine.html', link: 'See Nexa Machine ↗'
    },
    backend: {
      deg: 90, surveyed: true,
      kicker: 'BEARING 090° E · STORYSPACE',
      title: 'Java, REST APIs and data.',
      copy: 'A Spring Boot platform for accounts, catalogue, preferences and library — BCrypt auth, PostgreSQL with Flyway migrations, adaptive recommendations, an Android APK, and a streaming-platform direction.',
      stamp: 'SURVEYED · IN THE CODE',
      evidence: ['100+ commits · Java 17 · Spring Boot API', 'BCrypt hashing · signed bearer tokens · admin metrics', 'PostgreSQL migrations · Android debug APK in CI'],
      href: 'storyspace.html', link: 'See StorySpace ↗'
    },
    desktop: {
      deg: 135, surveyed: true,
      kicker: 'BEARING 135° SE · MAC OS',
      title: 'Debian, GNOME and GTK.',
      copy: 'A desktop experiment on Debian 13 and GNOME: GTK4/libadwaita utilities, PipeWire audio, Orca accessibility, and a CI-verified 1.8 GB live ISO. Built on Linux — never pretending to replace its kernel.',
      stamp: 'SURVEYED · IN THE CODE',
      evidence: ['Debian 13 · GNOME/Wayland · GTK4 / libadwaita', '1,806,630,912-byte ISO · SHA-256 checked in CI', 'PipeWire audio · Orca / AT-SPI accessibility stack'],
      href: 'mac-os.html', link: 'See MAC ↗'
    },
    practice: {
      deg: 180, surveyed: true,
      kicker: 'BEARING 180° S · SHARED PRACTICE',
      title: 'CI, tests and packaging.',
      copy: 'Automated build and test matrices, emulator and simulator checks, checksum verification, and a site validator with thousands of checks. Honest limit: strong evidence, not a substitute for physical-device or production checks.',
      stamp: 'SURVEYED · IN THE CODE',
      evidence: ['GitHub Actions matrices · CodeQL · CTest suites', 'Checksum-verified artifacts · SPDX licence hygiene', 'This site: 31 pages guarded by its own validator'],
      href: 'journey.html', link: 'See verification status ↗'
    },
    ml: {
      deg: 225, surveyed: false,
      kicker: 'BEARING 225° SW · NEXT MOUNTAIN',
      title: 'Model training and evaluation.',
      copy: 'The full path: dataset, baseline, training, validation, error analysis, and the limits of a model’s predictions. Foundations are live in the ML and neural labs and StorySpace recommendations; depth is the work ahead.',
      stamp: 'UNSURVEYED · LABELLED, NOT CLAIMED',
      evidence: ['Live now: trainable perceptron + XOR network labs', 'Live now: adaptive recommendations in StorySpace', 'Next: a real training pipeline with honest evaluation'],
      href: 'ml-lab.html', link: 'Open the ML lab ↗'
    },
    interfaces: {
      deg: 270, surveyed: false,
      kicker: 'BEARING 270° W · NEXT MOUNTAIN',
      title: 'Interaction design and accessibility.',
      copy: 'Information hierarchy, accessible interaction patterns, clear feedback — tools that make complex systems understandable. The contrast studio on this site is that principle, shipped.',
      stamp: 'UNSURVEYED · LABELLED, NOT CLAIMED',
      evidence: ['Live now: WCAG contrast studio with verdict stamps', 'Live now: reduced-motion, keyboard and print paths site-wide', 'Next: deeper assistive-technology testing on real devices'],
      href: 'contrast.html', link: 'Open the contrast studio ↗'
    },
    architecture: {
      deg: 315, surveyed: false,
      kicker: 'BEARING 315° NW · NEXT MOUNTAIN',
      title: 'Architecture and embedded systems.',
      copy: 'Processor architecture, memory hierarchies, digital logic, microcontrollers, hardware/software boundaries. Nexa Machine is the software model; the hardware is next.',
      stamp: 'UNSURVEYED · LABELLED, NOT CLAIMED',
      evidence: ['Live now: cache hierarchy simulator in the architecture lab', 'Live now: a VM that models paging, TLB and scheduling', 'Next: the same ideas on real silicon and boards'],
      href: 'architecture.html', link: 'Open the architecture lab ↗'
    },
    electrical: {
      deg: 0, surveyed: false,
      kicker: 'BEARING 000° N · NEXT MOUNTAIN',
      title: 'Circuits, signals and measurement.',
      copy: 'Circuit analysis, components, analogue and digital signals, and the instruments that observe them. The electrical layer under every system I design — true north, approached honestly.',
      stamp: 'UNSURVEYED · LABELLED, NOT CLAIMED',
      evidence: ['Direction stated in public, not dressed as proof', 'BRAC CSE coursework is the current foundation', 'Next: measured circuits, not just simulated ones'],
      href: 'about.html', link: 'Read the longer story ↗'
    }
  };
  var ORDER = ['systems', 'backend', 'desktop', 'practice', 'ml', 'interfaces', 'architecture', 'electrical'];

  function isValidBearing(key) { return Object.prototype.hasOwnProperty.call(BEARINGS, key); }
  function bearingFor(key) { return isValidBearing(key) ? BEARINGS[key] : BEARINGS.systems; }
  function surveyedCount() { return ORDER.filter(function (k) { return BEARINGS[k].surveyed; }).length; }
  function surveyedPercent() { return Math.round((surveyedCount() / ORDER.length) * 100); }
  function nextKey(key, dir) {
    var i = ORDER.indexOf(key);
    if (i < 0) i = 0;
    return ORDER[(i + (dir < 0 ? -1 : 1) + ORDER.length) % ORDER.length];
  }
  function tiltFor(x, y) {
    var clamp = function (v) { return Math.max(-1, Math.min(1, v)); };
    return { rx: (-clamp(y) * 5).toFixed(2) + 'deg', ry: (clamp(x) * 7).toFixed(2) + 'deg' };
  }
  function countValue(target, t) {
    var eased = 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
    return Math.round(target * eased);
  }
  function formatCount(n, suffix) { return String(n) + (suffix || ''); }
  function bearingLine(key) {
    var b = bearingFor(key);
    var deg = ('00' + b.deg).slice(-3);
    return 'Jamil Atik Tajwar — AI/ML & systems designer, BRAC CSE 2030, Dhaka. Bearing ' + deg + '°: ' +
      b.title + ' ' + (b.surveyed ? 'Surveyed in the code.' : 'A next mountain — labelled, not claimed.') +
      ' True north is proof.';
  }

  function init() {
    var board = document.getElementById('aurora-summit');
    if (!board) return;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    var tabs = Array.prototype.slice.call(board.querySelectorAll('.summit-tab'));
    var panel = board.querySelector('.summit-panel');
    var els = {
      kicker: board.querySelector('.summit-kicker'),
      title: board.querySelector('.summit-panel h3'),
      copy: board.querySelector('.summit-copy'),
      stamp: board.querySelector('.summit-stamp'),
      evidence: board.querySelectorAll('.summit-evidence li'),
      link: board.querySelector('.summit-link'),
      status: board.querySelector('.summit-status'),
      flag: board.querySelector('.summit-flag')
    };
    var current = 'systems';

    function select(key, focusTab) {
      if (!isValidBearing(key)) key = 'systems';
      current = key;
      var b = BEARINGS[key];
      board.setAttribute('data-bearing', key);
      board.style.setProperty('--bearing', b.deg + 'deg');
      tabs.forEach(function (tab) {
        var on = tab.getAttribute('data-bearing') === key;
        tab.classList.toggle('is-on', on);
        tab.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on && focusTab) tab.focus();
      });
      els.kicker.textContent = b.kicker;
      els.title.textContent = b.title;
      els.copy.textContent = b.copy;
      els.stamp.textContent = b.stamp;
      els.flag.textContent = b.surveyed ? 'SURVEYED ▲' : 'NEXT ▲';
      Array.prototype.forEach.call(els.evidence, function (li, i) { li.textContent = b.evidence[i] || ''; });
      els.link.setAttribute('href', b.href);
      els.link.textContent = b.link;
      els.status.textContent = b.kicker + ' — ' + (b.surveyed ? 'surveyed ground, proven in a public repository.' : 'a next mountain, labelled and not claimed.');
      if (!reduced && panel) {
        panel.classList.remove('is-swap');
        void panel.offsetWidth;
        panel.classList.add('is-swap');
      }
    }

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () { select(tab.getAttribute('data-bearing'), false); });
      tab.addEventListener('keydown', function (ev) {
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') { ev.preventDefault(); select(nextKey(current, 1), true); }
        if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') { ev.preventDefault(); select(nextKey(current, -1), true); }
      });
    });

    var copyBtn = board.querySelector('.summit-copy-btn');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var line = bearingLine(current);
      function done(ok) { els.status.textContent = ok ? 'Bearing line copied — paste it anywhere.' : line; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(line).then(function () { done(true); }, function () { done(false); });
      } else done(false);
    });

    /* Spring tilt on the peaks, paused offscreen / hidden. */
    var stage = board.querySelector('.summit-stage');
    var visible = true, tx = 0, ty = 0, cx = 0, cy = 0, raf = null;
    function loop() {
      cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
      var t = tiltFor(cx, cy);
      board.style.setProperty('--summit-rx', t.rx);
      board.style.setProperty('--summit-ry', t.ry);
      if (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) raf = requestAnimationFrame(loop);
      else raf = null;
    }
    function kick() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); }
    if (stage && fine && !reduced) {
      board.addEventListener('pointermove', function (ev) {
        var r = board.getBoundingClientRect();
        tx = ((ev.clientX - r.left) / r.width) * 2 - 1;
        ty = ((ev.clientY - r.top) / r.height) * 2 - 1;
        kick();
      });
      board.addEventListener('pointerleave', function () { tx = 0; ty = 0; kick(); });
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });

    /* Count-up stats + flip-in cards when they arrive. */
    var stats = board.querySelectorAll('.summit-stat b');
    var counted = false;
    function countUp() {
      if (counted) return; counted = true;
      Array.prototype.forEach.call(stats, function (el) {
        var target = parseInt(el.getAttribute('data-count'), 10) || 0;
        var suffix = el.getAttribute('data-suffix') || '';
        if (reduced) { el.textContent = formatCount(target, suffix); return; }
        var start = null;
        function step(ts) {
          if (!start) start = ts;
          var t = (ts - start) / 1300;
          el.textContent = formatCount(countValue(target, t), suffix);
          if (t < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      });
    }
    var cards = document.querySelectorAll('.focus-topic, .future-interest');
    if ('IntersectionObserver' in window && !reduced) {
      Array.prototype.forEach.call(cards, function (c) { c.classList.add('summit-flip'); });
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            if (e.target === board) { visible = true; countUp(); }
            e.target.classList.add('summit-in');
            io.unobserve(e.target);
          } else if (e.target === board) visible = false;
        });
      }, { threshold: 0.12 });
      io.observe(board);
      Array.prototype.forEach.call(cards, function (c) { io.observe(c); });
    } else countUp();

    select('systems', false);
    els.status.textContent = 'Eight bearings: four surveyed in the code, four next mountains labelled, not claimed. Pick a direction.';
  }

  return {
    BEARINGS: BEARINGS, ORDER: ORDER, isValidBearing: isValidBearing, bearingFor: bearingFor,
    surveyedCount: surveyedCount, surveyedPercent: surveyedPercent, nextKey: nextKey,
    tiltFor: tiltFor, countValue: countValue, formatCount: formatCount, bearingLine: bearingLine, init: init
  };
});
