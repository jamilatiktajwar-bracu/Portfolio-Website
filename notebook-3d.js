/* Notebook 3D — The Glass Folio. Pure core (Node-testable) + DOM wiring:
   five build tabs re-ink the open glass manuscript, turn its page, swap
   the reading panel and drive the notes meter; count-up manuscript stats;
   spring tilt on the folio; flip-in reveals incl. the margin entries.
   Text nodes only; no dynamic code. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NotebookFolio = api;
  if (typeof document !== 'undefined') api.init();
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  var BUILDS = {
    nexa: {
      kicker: 'FOLIO 01 · NEXA MACHINE · 3 ENTRIES',
      title: 'Boundaries first, features second.',
      copy: 'The VM, assembler, virtual memory, scheduler, VFS and guest ABI stay in a portable C++20 core; Qt, Android/JNI and iOS/C-ABI frontends adapt the host without touching guest semantics.',
      decision: 'Keep guest behaviour separate from the host.',
      cost: 'Demand paging needs observable failure paths: per-process quotas, page-fault counters and OOM telemetry. Snapshot guarantees stay distinct — a transaction journal on mobile, in-process rollback in the Qt bundle, never implied power-loss safety everywhere.',
      margin: '“failure paths are features too”',
      stamp: 'IN THE CODE',
      evidence: [
        'C++20 core · host adapters · versioned guest format',
        'VM accounting · memlimit · oomstat · recovery telemetry',
        'Snapshot bundle · transaction journal · recovery tests'
      ],
      notes: 3, href: '#nexa-notes', link: 'Read the Nexa entries',
      line: 'House rule from Jamil Atik Tajwar’s notebook: “If a claim can’t survive its own margin note, it doesn’t go on the page.” Nexa Machine edition — boundaries first, failure paths are features too.'
    },
    storyspace: {
      kicker: 'FOLIO 02 · STORYSPACE · 2 ENTRIES',
      title: 'Discovery is not a licence.',
      copy: 'Preference-led discovery, search, saved libraries and playback progress — demonstrated on a fictional seed catalogue with sample preview media, without implying licensed delivery, DRM or transcoding.',
      decision: 'Separate discovery from licensed delivery.',
      cost: 'Guest preferences live in browser storage; signed-in library and progress data use the API. That split drives sync, privacy and export/import rules — two kinds of state, two sets of rules.',
      margin: '“demo ≠ licence — say so plainly”',
      stamp: 'IN THE CODE',
      evidence: [
        'Personalised feed · sample catalogue · media boundaries',
        'Local guest data · account API · library sync',
        'Spring Boot platform · BCrypt auth · PostgreSQL'
      ],
      notes: 2, href: '#storyspace-notes', link: 'Read the StorySpace entries',
      line: 'House rule from Jamil Atik Tajwar’s notebook: “If a claim can’t survive its own margin note, it doesn’t go on the page.” StorySpace edition — demo is not a licence, say so plainly.'
    },
    mac: {
      kicker: 'FOLIO 03 · MAC OS · 1 ENTRY',
      title: 'Use the base, don’t hide it.',
      copy: 'MAC is a desktop layer on Debian 13 and GNOME — shell customisation, settings and utilities above an existing Linux system. No new kernel, no new compositor, and the boundary is the identity.',
      decision: 'MAC is a desktop layer on Debian and GNOME.',
      cost: 'The browser prototype tests interaction ideas, but simulated windows cannot prove live GNOME integration or hardware compatibility. The note names that gap instead of papering over it.',
      margin: '“a prototype can’t prove hardware”',
      stamp: 'IN THE CODE',
      evidence: [
        'Debian 13 · GNOME Shell · GTK4 / libadwaita',
        '1.8 GB SHA-256 live ISO · PipeWire · Orca stack',
        'Runtime validation gaps named, not hidden'
      ],
      notes: 1, href: '#mac-notes', link: 'Read the MAC entry',
      line: 'House rule from Jamil Atik Tajwar’s notebook: “If a claim can’t survive its own margin note, it doesn’t go on the page.” MAC edition — a prototype can’t prove hardware.'
    },
    metro: {
      kicker: 'FOLIO 04 · METRO DASH 3D · 1 ENTRY',
      title: 'Ship the game, label the shortcut.',
      copy: 'A playable Three.js runner through Dhaka, shipped fast with one deliberate loan: the leaderboard scores live in memory on a small Node API, and a restart clears them.',
      decision: 'An in-memory leaderboard is a labelled loan.',
      cost: 'That trade was right for shipping a playable game fast and wrong to hide — the case study states the limit plainly and names durable storage as the next step, so the build is judged on what it actually is.',
      margin: '“temporary is fine — silent isn’t”',
      stamp: 'IN THE CODE',
      evidence: [
        'Three.js · Node leaderboard · in-memory scores',
        'Durable storage named as the next step',
        'Playable build, honest boundary'
      ],
      notes: 1, href: '#metro-notes', link: 'Read the Metro Dash entry',
      line: 'House rule from Jamil Atik Tajwar’s notebook: “If a claim can’t survive its own margin note, it doesn’t go on the page.” Metro Dash 3D edition — temporary is fine, silent isn’t.'
    },
    portfolio: {
      kicker: 'FOLIO 05 · THIS SITE · 1 ENTRY',
      title: 'Proof you can check.',
      copy: 'Every claim on this site sits one click from its source: case studies link summary, source and status, and a Python validator guards the structure on every change.',
      decision: 'Each case study links summary, source and status.',
      cost: 'CI success is recorded as CI evidence, not as proof of every browser or device experience. Shared HTML/CSS/JavaScript keeps navigation consistent; the validator catches broken links and regressions.',
      margin: '“CI green ≠ every device proven”',
      stamp: 'IN THE REPOSITORY',
      evidence: [
        'HTML · style.css · script.js · validate_site.py',
        '3,600+ automated checks across 31 pages',
        'Check the work, not the adjectives'
      ],
      notes: 1, href: '#portfolio-notes', link: 'Read the portfolio entry',
      line: 'House rule from Jamil Atik Tajwar’s notebook: “If a claim can’t survive its own margin note, it doesn’t go on the page.” Portfolio edition — CI green is not every device proven.'
    }
  };
  var ORDER = ['nexa', 'storyspace', 'mac', 'metro', 'portfolio'];
  var TOTAL_NOTES = 8;

  function isValidBuild(key) { return ORDER.indexOf(key) !== -1; }
  function buildFor(key) { return isValidBuild(key) ? BUILDS[key] : BUILDS.nexa; }
  function notesPercent(key) {
    return Math.round((buildFor(key).notes / TOTAL_NOTES) * 100);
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
  function formatCount(value) {
    return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function houseLine(key) { return buildFor(key).line; }

  function init() {
    var board = document.querySelector('.folio-board');
    if (!board) return;
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var tabs = Array.prototype.slice.call(board.querySelectorAll('.folio-tab'));
    var els = {
      kicker: board.querySelector('.folio-kicker'),
      title: board.querySelector('.folio-title'),
      copy: board.querySelector('.folio-copy'),
      decision: board.querySelector('.folio-decision'),
      cost: board.querySelector('.folio-cost'),
      margin: board.querySelector('.folio-margin'),
      stamp: board.querySelector('.folio-stamp'),
      evidence: board.querySelector('.folio-evidence'),
      meter: board.querySelector('.folio-meter-fill'),
      notes: board.querySelector('.folio-notes-value'),
      link: board.querySelector('.folio-link'),
      panel: board.querySelector('.folio-panel'),
      book: board.querySelector('.folio-book'),
      status: board.querySelector('.folio-status')
    };
    var current = 'nexa';

    function select(key, focus, turn) {
      if (!isValidBuild(key)) key = 'nexa';
      current = key;
      var build = buildFor(key);
      board.setAttribute('data-build', key);
      tabs.forEach(function (tab) {
        var on = tab.getAttribute('data-build') === key;
        tab.setAttribute('aria-pressed', on ? 'true' : 'false');
        tab.classList.toggle('is-on', on);
        if (on && focus) tab.focus();
      });
      els.kicker.textContent = build.kicker;
      els.title.textContent = build.title;
      els.copy.textContent = build.copy;
      els.decision.textContent = build.decision;
      els.cost.textContent = build.cost;
      els.margin.textContent = build.margin;
      els.stamp.textContent = build.stamp;
      while (els.evidence.firstChild) els.evidence.removeChild(els.evidence.firstChild);
      build.evidence.forEach(function (item) {
        var li = document.createElement('li');
        li.textContent = item;
        els.evidence.appendChild(li);
      });
      els.meter.style.width = notesPercent(key) + '%';
      els.notes.textContent = build.notes + ' / ' + TOTAL_NOTES;
      els.link.setAttribute('href', build.href);
      els.link.textContent = build.link + ' ↓';
      els.status.textContent = build.title + ' ' + build.notes + ' of ' +
        TOTAL_NOTES + ' entries.';
      if (!reduced) {
        els.panel.classList.remove('folio-swap');
        void els.panel.offsetWidth;
        els.panel.classList.add('folio-swap');
        if (turn && els.book) {
          els.book.classList.remove('is-turning');
          void els.book.offsetWidth;
          els.book.classList.add('is-turning');
        }
      }
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () {
        select(tab.getAttribute('data-build'), false, true);
      });
      tab.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 :
          e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        select(ORDER[(i + d + ORDER.length) % ORDER.length], true, true);
      });
    });

    var copyBtn = board.querySelector('.folio-copy-btn');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var line = houseLine(current);
      function done(ok) {
        els.status.textContent = ok ? 'House-rule line copied.' : line;
        copyBtn.textContent = ok ? 'Copied ✓' : 'Copy the house rule';
        setTimeout(function () { copyBtn.textContent = 'Copy the house rule'; }, 2200);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(line).then(function () { done(true); }, function () { done(false); });
      } else done(false);
    });

    /* Count-up manuscript stats, once, when the folio scrolls into view. */
    var stats = Array.prototype.slice.call(board.querySelectorAll('.folio-stat b'));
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

    /* Flip-in reveals: board pieces plus the margin entries below. */
    var revealEls = Array.prototype.slice.call(
      document.querySelectorAll('.folio-reveal, .nb-entry'));
    revealEls.forEach(function (el) { el.classList.add('folio-reveal'); });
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

    /* Spring tilt on the folio; pauses offscreen/hidden. */
    var scene = board.querySelector('.folio-scene');
    if (scene && fine && !reduced) {
      var tx = 0, ty = 0, cx = 0, cy = 0, raf = 0, visible = true;
      function loop() {
        cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
        var t = tiltFor(cx, cy, 6);
        scene.style.setProperty('--folio-rx', t.rx + 'deg');
        scene.style.setProperty('--folio-ry', t.ry + 'deg');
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
    BUILDS: BUILDS, ORDER: ORDER, isValidBuild: isValidBuild,
    buildFor: buildFor, notesPercent: notesPercent, tiltFor: tiltFor,
    countValue: countValue, formatCount: formatCount,
    houseLine: houseLine, init: init
  };
});
