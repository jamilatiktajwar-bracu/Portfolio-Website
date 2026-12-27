/* Contact 3D — The Transmission Chamber. Pure core (Node-testable) + DOM
   wiring: channel selector synced both ways with the composer intent
   radios, orbiting signal core with spring tilt (paused offscreen),
   flip-in channel plates, live signal meter fed by the composer message,
   copyable opener per channel. Text nodes only; no dynamic code. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.TransmissionChamber = api;
  if (typeof document !== 'undefined') api.init();
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  var CHANNELS = {
    freelance: {
      kicker: 'CHANNEL 01 — FREELANCE BUILD',
      title: 'A build with a finish line.',
      copy: 'Web apps, Spring Boot backends, ML features, systems work — designed, built and proven, not pitched. The proof already shipped: a C++20 virtual machine, a platform with BCrypt auth, a CI-verified Debian ISO, a 3D Dhaka Metro runner.',
      checklist: [
        'What you are building, in plain words',
        'What done looks like — the finish line',
        'When it needs to ship'
      ],
      tag: 'Systems · Platforms · ML features',
      opener: 'Hi Jamil — I am building [the thing]. Done looks like [the finish line], and it needs to ship by [when]. The hard part is [the hard part].'
    },
    research: {
      kicker: 'CHANNEL 02 — RESEARCH COLLABORATION',
      title: 'A question with teeth.',
      copy: 'AI/ML and systems design are the direction; recommendation systems, virtual machines and operating-system internals are the evidence. BRAC University CSE, class of 2030, registered for CSE Research Day 2026 — bring the problem, I bring the build.',
      checklist: [
        'The question you want answered',
        'What evidence would settle it',
        'Where my systems or ML work fits'
      ],
      tag: 'AI/ML direction · Systems depth',
      opener: 'Hi Jamil — I am working on [the question]. Evidence that would settle it: [the evidence]. Your [Nexa Machine / StorySpace / labs] work connects because [why].'
    },
    question: {
      kicker: 'CHANNEL 03 — TECHNICAL QUESTION',
      title: 'Ask it straight.',
      copy: 'Demand paging, IPC quotas, Spring auth, ISO pipelines, sorting races, hash collisions — the labs and case studies on this site are the receipts. Ask about any of it and the answer comes with the trade-off, not the brochure.',
      checklist: [
        'The exact thing that is unclear',
        'What you already tried or read',
        'Which project or lab it touches'
      ],
      tag: 'VMs · Kernels · Backends · Labs',
      opener: 'Hi Jamil — in [project or lab], I do not understand [the exact thing]. I already tried [what you tried]. What is the trade-off here?'
    }
  };

  function isValidChannel(key) {
    return key === 'freelance' || key === 'research' || key === 'question';
  }
  function channelFor(key) { return CHANNELS[isValidChannel(key) ? key : 'freelance']; }
  function openerFor(key) { return channelFor(key).opener; }

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function tiltFor(nx, ny, max) {
    var m = typeof max === 'number' ? max : 9;
    return { rx: clamp(-ny, -1, 1) * m, ry: clamp(nx, -1, 1) * m };
  }
  function staggerDelay(i) { return clamp(i, 0, 12) * 120; }

  /* Signal strength from the composer draft: length carries, a name helps. */
  function signalFor(length, hasName) {
    var len = Math.max(0, Number(length) || 0);
    var level = clamp(len / 320, 0, 1) * 0.88 + (hasName ? 0.12 : 0);
    level = clamp(level, 0, 1);
    var label;
    if (len === 0) label = 'No signal yet — the composer below is listening.';
    else if (len < 10) label = 'Faint signal — add at least 10 characters to send.';
    else if (len < 90) label = 'Signal forming — plain words, keep going.';
    else if (len < 240) label = 'Clear signal — this reads like a real brief.';
    else label = 'Full strength — hard problem, plainly stated.';
    return { level: level, label: label, sendable: len >= 10 };
  }

  function init() {
    var board = document.querySelector('.tx-board');
    if (!board) return;
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia('(pointer: fine)').matches;
    board.classList.add('tx-js');
    if (!reduced) board.classList.add('tx-arm');

    var status = board.querySelector('.tx-status');
    function say(msg) { if (status) status.textContent = msg; }

    var kicker = board.querySelector('.tx-kicker');
    var title = board.querySelector('.tx-title');
    var copy = board.querySelector('.tx-copy');
    var checklist = board.querySelector('.tx-checklist');
    var brief = board.querySelector('.tx-brief');
    var plates = Array.prototype.slice.call(board.querySelectorAll('.tx-plate[data-channel]'));
    var chips = Array.prototype.slice.call(board.querySelectorAll('.tx-orbit-chip[data-channel]'));
    var radios = Array.prototype.slice.call(document.querySelectorAll('input[name="composerIntent"]'));
    var current = 'freelance';

    function setChannel(key, announce, syncComposer) {
      var channel = isValidChannel(key) ? key : 'freelance';
      var data = channelFor(channel);
      current = channel;
      board.setAttribute('data-channel', channel);
      plates.concat(chips).forEach(function (el) {
        el.setAttribute('aria-pressed', el.getAttribute('data-channel') === channel ? 'true' : 'false');
      });
      if (kicker) kicker.textContent = data.kicker;
      if (title) title.textContent = data.title;
      if (copy) copy.textContent = data.copy;
      if (checklist) {
        while (checklist.firstChild) checklist.removeChild(checklist.firstChild);
        data.checklist.forEach(function (item) {
          var li = document.createElement('li');
          li.textContent = item;
          checklist.appendChild(li);
        });
      }
      if (brief && !reduced) {
        brief.classList.remove('tx-swap');
        void brief.offsetWidth;
        brief.classList.add('tx-swap');
      }
      if (syncComposer) {
        radios.forEach(function (radio) {
          if (radio.value === channel && !radio.checked) {
            radio.checked = true;
            radio.dispatchEvent(new Event('change', { bubbles: true }));
          }
        });
      }
      if (announce) say(data.kicker + ' — composer armed below.');
    }

    plates.concat(chips).forEach(function (el) {
      el.addEventListener('click', function () {
        setChannel(el.getAttribute('data-channel'), true, true);
      });
    });
    radios.forEach(function (radio) {
      radio.addEventListener('change', function () {
        if (radio.checked && radio.value !== current) setChannel(radio.value, false, false);
      });
    });
    var checked = radios.filter(function (r) { return r.checked; })[0];
    setChannel(checked ? checked.value : 'freelance', false, false);

    /* Open composer: scroll to it and put the cursor in the message. */
    var openBtn = board.querySelector('.tx-open');
    if (openBtn) {
      openBtn.addEventListener('click', function () {
        var target = document.getElementById('compose');
        var message = document.getElementById('composerMessage');
        if (target) target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        if (message) window.setTimeout(function () { message.focus({ preventScroll: true }); }, reduced ? 0 : 550);
        say(channelFor(current).kicker + ' — write it plainly.');
      });
    }

    /* Copyable opener */
    var copyBtn = board.querySelector('.tx-copy-opener');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var text = openerFor(current);
        function done() { say('Opener copied — fill the brackets, send the signal.'); }
        function fallback() {
          var area = document.createElement('textarea');
          area.value = text;
          area.setAttribute('readonly', '');
          area.style.position = 'absolute';
          area.style.left = '-9999px';
          document.body.appendChild(area);
          area.select();
          try { document.execCommand('copy'); done(); }
          catch (e) { say('Copy blocked — the opener is in the checklist above.'); }
          document.body.removeChild(area);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, fallback);
        } else fallback();
      });
    }

    /* Live signal meter from the composer draft */
    var meterFill = board.querySelector('.tx-meter-fill');
    var meterStatus = board.querySelector('.tx-meter-status');
    var nameInput = document.getElementById('composerName');
    var messageInput = document.getElementById('composerMessage');
    function updateSignal() {
      var signal = signalFor(messageInput ? messageInput.value.trim().length : 0,
        !!(nameInput && nameInput.value.trim()));
      if (meterFill) meterFill.style.setProperty('--tx-signal', String(signal.level));
      if (meterStatus) meterStatus.textContent = signal.label;
    }
    if (messageInput) messageInput.addEventListener('input', updateSignal);
    if (nameInput) nameInput.addEventListener('input', updateSignal);
    updateSignal();

    /* Flip-in plates + pause the orbit offscreen or when hidden */
    var visible = true;
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          visible = entry.isIntersecting;
          board.classList.toggle('tx-paused', !visible || document.hidden);
          if (entry.isIntersecting) {
            plates.forEach(function (plate, i) {
              plate.style.setProperty('--i', String(i));
              plate.classList.add('tx-in');
            });
          }
        });
      }, { threshold: 0.12 });
      io.observe(board);
    } else {
      plates.forEach(function (plate) { plate.classList.add('tx-in'); });
    }
    document.addEventListener('visibilitychange', function () {
      board.classList.toggle('tx-paused', !visible || document.hidden);
    });

    /* Spring tilt: scene core + plate spotlight, fine pointers only */
    if (fine && !reduced) {
      var scene = board.querySelector('.tx-scene');
      var target = { rx: 0, ry: 0 };
      var now = { rx: 0, ry: 0 };
      var raf = null;
      function tick() {
        now.rx += (target.rx - now.rx) * 0.09;
        now.ry += (target.ry - now.ry) * 0.09;
        if (scene) {
          scene.style.setProperty('--txrx', now.rx.toFixed(2) + 'deg');
          scene.style.setProperty('--txry', now.ry.toFixed(2) + 'deg');
        }
        if (Math.abs(target.rx - now.rx) > 0.02 || Math.abs(target.ry - now.ry) > 0.02) {
          raf = window.requestAnimationFrame(tick);
        } else raf = null;
      }
      function kick() { if (!raf) raf = window.requestAnimationFrame(tick); }
      if (scene) {
        scene.addEventListener('pointermove', function (event) {
          var rect = scene.getBoundingClientRect();
          var nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
          var ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
          var tilt = tiltFor(nx, ny, 11);
          target.rx = tilt.rx; target.ry = tilt.ry;
          kick();
        });
        scene.addEventListener('pointerleave', function () {
          target.rx = 0; target.ry = 0; kick();
        });
      }
      plates.forEach(function (plate) {
        plate.addEventListener('pointermove', function (event) {
          var rect = plate.getBoundingClientRect();
          var nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
          var ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
          var tilt = tiltFor(nx, ny, 7);
          plate.style.setProperty('--prx', tilt.rx.toFixed(2) + 'deg');
          plate.style.setProperty('--pry', tilt.ry.toFixed(2) + 'deg');
          plate.style.setProperty('--mx', ((nx + 1) * 50) + '%');
          plate.style.setProperty('--my', ((ny + 1) * 50) + '%');
        });
        plate.addEventListener('pointerleave', function () {
          plate.style.setProperty('--prx', '0deg');
          plate.style.setProperty('--pry', '0deg');
        });
      });
    }
  }

  return {
    CHANNELS: CHANNELS,
    isValidChannel: isValidChannel,
    channelFor: channelFor,
    openerFor: openerFor,
    tiltFor: tiltFor,
    staggerDelay: staggerDelay,
    signalFor: signalFor,
    init: init
  };
});
