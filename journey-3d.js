/* Journey 3D — The Ascent. Pure core (Node-testable) + DOM wiring:
   four ascending glass steps, one per build; selecting a step re-lights
   the board in that build's colour, swaps the evidence panel, drives the
   altitude meter and count-up. Spring tilt on the scene, flip-in reveals,
   copyable ascent line. Text nodes only; no dynamic code. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.JourneyAscent = api;
  if (typeof document !== 'undefined') api.init();
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  var BUILDS = {
    nexa: {
      step: 'STEP 01', name: 'Nexa Machine',
      title: 'A computer, built in software.',
      copy: 'The flagship. A C++20 virtual machine and OS-kernel simulator — demand paging, IPC quotas, a C ABI — with CI green on Linux, Windows, macOS, Android emulator and iOS simulator.',
      evidence: ['100+ commits on record', 'Main CI matrix passed', 'Demand paging · IPC quotas · C ABI'],
      next: 'Physical-device validation, then signed releases.',
      commits: 100, suffix: '+', href: 'nexa-machine.html', link: 'Read the Nexa case study'
    },
    story: {
      step: 'STEP 02', name: 'StorySpace',
      title: 'From discovery to streaming platform.',
      copy: 'Adaptive recommendations, BCrypt auth, PostgreSQL and an Android APK pipeline, live in code. The next phase is a full streaming core — upload, transcoding, HLS playback. Honest limit: seed catalog today, no licensed media yet.',
      evidence: ['100+ commits on record', 'BCrypt auth · PostgreSQL · Flyway', 'Android APK pipeline'],
      next: 'Auth hardening and licensed media delivery.',
      commits: 100, suffix: '+', href: 'storyspace.html', link: 'Read the StorySpace case study'
    },
    mac: {
      step: 'STEP 03', name: 'MAC OS',
      title: 'A desktop, engineered end to end.',
      copy: 'Debian 13 and GNOME with a CI-verified 1.8 GB live ISO, PipeWire audio and the Orca accessibility stack. Honest limit: dependable live-session boot on real hardware is the open proof point.',
      evidence: ['100+ commits on record', '1.8 GB SHA-256 live ISO', 'PipeWire · Orca accessibility'],
      next: 'Reliable live boot, then hardware checks.',
      commits: 100, suffix: '+', href: 'mac-os.html', link: 'Read the MAC case study'
    },
    metro: {
      step: 'STEP 04', name: 'Metro Dash 3D',
      title: 'Dhaka, at full speed.',
      copy: 'A Three.js endless runner — procedural city, animated runner, four power-ups, three environments including Dhaka Metro, a day–night cycle and synthesized audio. Honest limit: leaderboard scores live in memory today.',
      evidence: ['45 commits, playable now', 'Procedural Three.js city', 'Node leaderboard API deployed'],
      next: 'Durable leaderboard storage that survives a restart.',
      commits: 45, suffix: '', href: 'metro-dash.html', link: 'Read the Metro Dash case study'
    }
  };
  var ORDER = ['nexa', 'story', 'mac', 'metro'];

  function isValidBuild(key) { return ORDER.indexOf(key) !== -1; }
  function buildFor(key) { return isValidBuild(key) ? BUILDS[key] : BUILDS.nexa; }
  function altitudeFor(key) {
    var i = ORDER.indexOf(isValidBuild(key) ? key : 'nexa');
    return Math.round(((i + 1) / ORDER.length) * 100);
  }
  function tiltFor(x, y, max) {
    var m = typeof max === 'number' ? max : 6;
    function clamp(v) { return Math.max(-1, Math.min(1, v)); }
    return { rx: +(clamp(y) * -m).toFixed(3), ry: +(clamp(x) * m).toFixed(3) };
  }
  function countValue(target, t) {
    var e = 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
    return Math.round(target * e);
  }
  function ascentLine(key) {
    var b = buildFor(key);
    return b.step + ' — ' + b.name + ': ' + b.title + ' Next proof: ' + b.next +
      ' (Jamil Atik Tajwar, BRAC CSE 2030, Dhaka)';
  }

  function init() {
    var board = document.querySelector('.asc-board');
    if (!board) return;
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var steps = Array.prototype.slice.call(board.querySelectorAll('.asc-step'));
    var els = {
      kicker: board.querySelector('.asc-kicker'),
      title: board.querySelector('.asc-title'),
      copy: board.querySelector('.asc-copy'),
      evidence: board.querySelector('.asc-evidence'),
      next: board.querySelector('.asc-next-copy'),
      meter: board.querySelector('.asc-meter-fill'),
      altitude: board.querySelector('.asc-altitude-value'),
      commits: board.querySelector('.asc-commits-value'),
      link: board.querySelector('.asc-link'),
      panel: board.querySelector('.asc-panel'),
      status: board.querySelector('.asc-status')
    };
    var current = 'nexa';
    var countRaf = 0;

    function countTo(target, suffix) {
      cancelAnimationFrame(countRaf);
      if (reduced) { els.commits.textContent = target + suffix; return; }
      var start = null;
      function frame(ts) {
        if (!start) start = ts;
        var t = Math.min(1, (ts - start) / 750);
        els.commits.textContent = countValue(target, t) + suffix;
        if (t < 1) countRaf = requestAnimationFrame(frame);
      }
      countRaf = requestAnimationFrame(frame);
    }

    function select(key, focus) {
      if (!isValidBuild(key)) key = 'nexa';
      current = key;
      var b = buildFor(key);
      board.setAttribute('data-build', key);
      steps.forEach(function (s) {
        var on = s.getAttribute('data-build') === key;
        s.setAttribute('aria-pressed', on ? 'true' : 'false');
        s.classList.toggle('is-on', on);
        if (on && focus) s.focus();
      });
      els.kicker.textContent = b.step + ' · ' + b.name.toUpperCase();
      els.title.textContent = b.title;
      els.copy.textContent = b.copy;
      while (els.evidence.firstChild) els.evidence.removeChild(els.evidence.firstChild);
      b.evidence.forEach(function (item) {
        var li = document.createElement('li');
        li.textContent = item;
        els.evidence.appendChild(li);
      });
      els.next.textContent = b.next;
      els.meter.style.width = altitudeFor(key) + '%';
      els.altitude.textContent = altitudeFor(key) + '%';
      els.link.setAttribute('href', b.href);
      els.link.textContent = b.link + ' ↗';
      els.status.textContent = b.name + ' selected. ' + b.next;
      countTo(b.commits, b.suffix);
      if (!reduced) {
        els.panel.classList.remove('asc-swap');
        void els.panel.offsetWidth;
        els.panel.classList.add('asc-swap');
      }
    }

    steps.forEach(function (s, i) {
      s.addEventListener('click', function () { select(s.getAttribute('data-build')); });
      s.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 :
          e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        select(ORDER[(i + d + ORDER.length) % ORDER.length], true);
      });
    });

    var copyBtn = board.querySelector('.asc-copy-btn');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var line = ascentLine(current);
      function done(ok) {
        els.status.textContent = ok ? 'Ascent line copied.' : line;
        copyBtn.textContent = ok ? 'Copied ✓' : 'Copy the ascent line';
        setTimeout(function () { copyBtn.textContent = 'Copy the ascent line'; }, 2200);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(line).then(function () { done(true); }, function () { done(false); });
      } else done(false);
    });

    /* Flip-in reveals */
    var revealEls = board.querySelectorAll('.asc-reveal');
    if (reduced || !('IntersectionObserver' in window)) {
      revealEls.forEach(function (el) { el.classList.add('is-in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
        });
      }, { threshold: 0.18 });
      revealEls.forEach(function (el) { io.observe(el); });
    }

    /* Spring tilt on the staircase scene; pauses offscreen/hidden. */
    var scene = board.querySelector('.asc-scene');
    if (scene && fine && !reduced) {
      var tx = 0, ty = 0, cx = 0, cy = 0, raf = 0, visible = true;
      function loop() {
        cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
        var t = tiltFor(cx, cy, 5);
        scene.style.setProperty('--asc-rx', t.rx + 'deg');
        scene.style.setProperty('--asc-ry', t.ry + 'deg');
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

    select('nexa');
  }

  return {
    BUILDS: BUILDS, ORDER: ORDER, isValidBuild: isValidBuild, buildFor: buildFor,
    altitudeFor: altitudeFor, tiltFor: tiltFor, countValue: countValue,
    ascentLine: ascentLine, init: init
  };
});
