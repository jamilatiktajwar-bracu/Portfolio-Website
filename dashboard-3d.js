/* Dashboard 3D — The Telemetry Dome. Pure core (Node-testable) + DOM
   wiring: five build channels orbit one glowing core; picking a channel
   re-lights the dome, swaps the evidence panel and drives the commits
   meter. Count-up stats, spring tilt, flip-in cards. Text nodes only. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.TelemetryDome = api;
  if (typeof document !== 'undefined') api.init();
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  var CHANNELS = {
    nexa: {
      ch: 'CH1', commits: 100, commitsLabel: '100+',
      kicker: 'CH1 · SYSTEMS · CI VERIFIED',
      title: 'Nexa Machine — a kernel you can interrogate.',
      copy: 'A C++20 virtual machine and OS-kernel simulator: demand paging, IPC quotas, scheduler, per-process memory limits and a C ABI, with frontends for desktop, Android and iOS. Honest limit: signed releases and physical-device proof are still next.',
      stamp: 'SIGNAL · CI VERIFIED',
      evidence: ['100+ public commits · C++20 core behind a C ABI', 'Demand paging · TLB · swap · IPC mailbox quotas', 'CI across Linux, Windows, macOS, iOS and Android'],
      href: 'nexa-machine.html', link: 'See Nexa Machine ↗'
    },
    story: {
      ch: 'CH2', commits: 100, commitsLabel: '100+',
      kicker: 'CH2 · APPLICATION · PROTOTYPE',
      title: 'StorySpace — discovery that adapts.',
      copy: 'An adaptive story-discovery platform heading toward streaming: Spring Boot backend, BCrypt auth, PostgreSQL with Flyway migrations, diversity-aware recommendations and an Android APK. Honest limit: real content delivery and production hosting are not connected yet.',
      stamp: 'SIGNAL · PROTOTYPE, LABELLED',
      evidence: ['100+ public commits · Java 17 · Spring Boot API', 'BCrypt hashing · signed bearer tokens · admin metrics', 'PostgreSQL migrations · Android debug APK built in CI'],
      href: 'storyspace.html', link: 'See StorySpace ↗'
    },
    mac: {
      ch: 'CH3', commits: 100, commitsLabel: '100+',
      kicker: 'CH3 · DESKTOP · EXPERIMENTAL',
      title: 'MAC — a desktop, rebuilt in the open.',
      copy: 'A Debian 13 / GNOME desktop experiment: GTK4/libadwaita utilities, PipeWire audio, the Orca accessibility stack, and a CI-verified 1.8 GB live ISO with SHA-256 checks. Honest limit: physical-hardware boot is not yet proven.',
      stamp: 'SIGNAL · ISO CHECKSUM-VERIFIED',
      evidence: ['100+ public commits · Debian 13 · GNOME/Wayland', '1,806,630,912-byte ISO · SHA-256 checked in CI', 'PipeWire audio · Orca / AT-SPI accessibility stack'],
      href: 'mac-os.html', link: 'See MAC ↗'
    },
    metro: {
      ch: 'CH4', commits: 45, commitsLabel: '45',
      kicker: 'CH4 · GAME · PLAYABLE',
      title: 'Metro Dash 3D — Dhaka, at full speed.',
      copy: 'A Three.js endless runner through a procedural Dhaka: trains, coins, four power-ups, a day–night cycle and a Node leaderboard. Honest limit: leaderboard scores live in memory, so a restart clears them.',
      stamp: 'SIGNAL · PLAYABLE NOW',
      evidence: ['45 public commits · Three.js procedural city', '4 power-ups · 3 environments · day–night cycle', 'Node leaderboard API · keyboard, swipe and touch'],
      href: 'metro-dash.html', link: 'See Metro Dash 3D ↗'
    },
    portfolio: {
      ch: 'CH5', commits: 100, commitsLabel: '100+',
      kicker: 'CH5 · THIS SITE · SHIPPING DAILY',
      title: 'The portfolio — proof, published.',
      copy: 'This site is a build too: 31 pages, 11 runnable labs, a tiny computer you can execute in the browser, and a validator with 3,600+ checks guarding every push. No tracking scripts. Honest limit: it proves craft, not credentials.',
      stamp: 'SIGNAL · VALIDATED EVERY PUSH',
      evidence: ['100+ public commits · vanilla HTML, CSS and JS', '31 pages · 11 labs · 3,600+ validator checks', 'Offline-ready PWA · zero tracking scripts'],
      href: 'gallery.html', link: 'See the specimen cabinet ↗'
    }
  };
  var ORDER = ['nexa', 'story', 'mac', 'metro', 'portfolio'];

  function isValidChannel(key) { return Object.prototype.hasOwnProperty.call(CHANNELS, key); }
  function channelFor(key) { return isValidChannel(key) ? CHANNELS[key] : CHANNELS.nexa; }
  function meterPercent(key) {
    var max = 0;
    ORDER.forEach(function (k) { if (CHANNELS[k].commits > max) max = CHANNELS[k].commits; });
    return Math.round((channelFor(key).commits / max) * 100);
  }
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
  function formatCount(n, suffix) {
    var s = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return s + (suffix || '');
  }
  function telemetryLine(key) {
    var c = channelFor(key);
    return 'Jamil Atik Tajwar — AI/ML & systems designer, BRAC CSE 2030, Dhaka. ' +
      c.ch + ' telemetry: ' + c.title + ' ' + c.commitsLabel +
      ' public commits on record. Proof, not promises.';
  }

  function init() {
    var board = document.getElementById('telemetry-dome');
    if (!board) return;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    var tabs = Array.prototype.slice.call(board.querySelectorAll('.dome-tab'));
    var panel = board.querySelector('.dome-panel');
    var els = {
      kicker: board.querySelector('.dome-kicker'),
      title: board.querySelector('.dome-panel h3'),
      copy: board.querySelector('.dome-copy'),
      stamp: board.querySelector('.dome-stamp'),
      evidence: board.querySelectorAll('.dome-evidence li'),
      meterFill: board.querySelector('.dome-meter-fill'),
      meterValue: board.querySelector('.dome-meter-value'),
      link: board.querySelector('.dome-link'),
      status: board.querySelector('.dome-status')
    };
    var current = 'nexa';

    function select(key, focusTab) {
      if (!isValidChannel(key)) key = 'nexa';
      current = key;
      var c = CHANNELS[key];
      board.setAttribute('data-channel', key);
      tabs.forEach(function (tab) {
        var on = tab.getAttribute('data-channel') === key;
        tab.classList.toggle('is-on', on);
        tab.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on && focusTab) tab.focus();
      });
      els.kicker.textContent = c.kicker;
      els.title.textContent = c.title;
      els.copy.textContent = c.copy;
      els.stamp.textContent = c.stamp;
      Array.prototype.forEach.call(els.evidence, function (li, i) { li.textContent = c.evidence[i] || ''; });
      els.meterFill.style.width = meterPercent(key) + '%';
      els.meterValue.textContent = c.commitsLabel + ' COMMITS';
      els.link.setAttribute('href', c.href);
      els.link.textContent = c.link;
      els.status.textContent = c.kicker + ' — ' + c.commitsLabel + ' public commits on record. Open the case study and check it against the code.';
      if (!reduced && panel) {
        panel.classList.remove('is-swap');
        void panel.offsetWidth;
        panel.classList.add('is-swap');
      }
    }

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () { select(tab.getAttribute('data-channel'), false); });
      tab.addEventListener('keydown', function (ev) {
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') { ev.preventDefault(); select(nextKey(current, 1), true); }
        if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') { ev.preventDefault(); select(nextKey(current, -1), true); }
      });
    });

    var copyBtn = board.querySelector('.dome-copy-btn');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var line = telemetryLine(current);
      function done(ok) { els.status.textContent = ok ? 'Telemetry line copied — paste it anywhere.' : line; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(line).then(function () { done(true); }, function () { done(false); });
      } else done(false);
    });

    /* Spring tilt on the dome, paused offscreen / hidden. */
    var stage = board.querySelector('.dome-stage');
    var visible = true, tx = 0, ty = 0, cx = 0, cy = 0, raf = null;
    function loop() {
      cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
      var t = tiltFor(cx, cy);
      board.style.setProperty('--dome-rx', t.rx);
      board.style.setProperty('--dome-ry', t.ry);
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
    var stats = board.querySelectorAll('.dome-stat b');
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
    var cards = document.querySelectorAll('.dashboard-project, .dashboard-metric');
    if ('IntersectionObserver' in window && !reduced) {
      Array.prototype.forEach.call(cards, function (c) { c.classList.add('dome-flip'); });
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            if (e.target === board) { visible = true; countUp(); }
            e.target.classList.add('dome-in');
            io.unobserve(e.target);
          } else if (e.target === board) visible = false;
        });
      }, { threshold: 0.12 });
      io.observe(board);
      Array.prototype.forEach.call(cards, function (c) { io.observe(c); });
    } else countUp();

    select('nexa', false);
    els.status.textContent = 'Five channels in orbit around one core. Pick a build — every signal here is public and checkable.';
  }

  return {
    CHANNELS: CHANNELS, ORDER: ORDER, isValidChannel: isValidChannel, channelFor: channelFor,
    meterPercent: meterPercent, nextKey: nextKey, tiltFor: tiltFor,
    countValue: countValue, formatCount: formatCount, telemetryLine: telemetryLine, init: init
  };
});
