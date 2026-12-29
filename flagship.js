/* Architecture city tier deck + living-city request journey — edge, api, services, data. */
(() => {
  'use strict';
  const deck = document.querySelector('.sysblue');
  if (!deck) return;
  const tiers = {
    edge: ['The edge, <em>where the world arrives.</em>', 'CDN spires serve the world close to home — cached, compressed and fast before a request ever travels inland.', 'PROOF — this page itself: static, cached, offline-ready (PWA shell).'],
    api: ['The gateway, <em>one door, guarded well.</em>', 'Every request enters through the API gateway: authentication, rate limits and routing decided once, at the door. StorySpace enforces BCrypt credentials, rotating refresh tokens and per-route limits here — fail closed, never fail open.', 'PROOF — StorySpace: BCrypt auth, rotating refresh tokens, per-route limits.'],
    services: ['Services, <em>independent modules.</em>', 'Microservice towers each own one job; the message-queue bridge carries work between them asynchronously, so a slow module never blocks the city.', 'PROOF — StorySpace modules + Nexa subsystems, each owning one job.'],
    data: ['Data, <em>durable state.</em>', 'The cache dome answers in microseconds, the database vault keeps the truth. Nexa Machine applies the same discipline one level down: per-process memory limits and quotas, accounted honestly.', 'PROOF — Nexa Machine: per-process memory quotas, accounted honestly.']
  };
  const title = deck.querySelector('#sysDetailTitle');
  const body = deck.querySelector('#sysDetailBody');
  const buttons = [...deck.querySelectorAll('.sys-layer')];
  const proof = deck.querySelector('#sysProof');
  const step = deck.querySelector('#sysStep');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function activate(name, focus) {
    if (!tiers[name]) return;
    deck.dataset.active = name;
    buttons.forEach(b => {
      const on = b.dataset.tier === name;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    title.innerHTML = tiers[name][0];
    body.textContent = tiers[name][1];
    if (proof) proof.textContent = tiers[name][2] || '';
  }
  buttons.forEach((b, i) => {
    b.addEventListener('click', () => activate(b.dataset.tier));
    b.addEventListener('mouseenter', () => { if (!reduced) activate(b.dataset.tier); });
    b.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const next = buttons[(i + (e.key === 'ArrowRight' ? 1 : buttons.length - 1)) % buttons.length];
      activate(next.dataset.tier, true);
    });
  });
  if (!reduced && matchMedia('(pointer:fine)').matches) {
    deck.addEventListener('mousemove', e => {
      const r = deck.getBoundingClientRect();
      deck.style.setProperty('--px', ((e.clientX - r.left) / r.width - .5).toFixed(3));
      deck.style.setProperty('--py', ((e.clientY - r.top) / r.height - .5).toFixed(3));
    });
    deck.addEventListener('mouseleave', () => { deck.style.setProperty('--px', 0); deck.style.setProperty('--py', 0); });
  }

  /* Living city: send one request Edge -> API -> Services -> Data. */
  const journeyBtn = deck.querySelector('#sysJourney');
  const packet = deck.querySelector('#sysPacket');
  const motion = deck.querySelector('#sysPacketMotion');
  const route = ['edge', 'api', 'services', 'data'];
  const routeText = {
    edge: 'STEP 1/4 · EDGE — the request lands at the CDN spires.',
    api: 'STEP 2/4 · API — the gateway checks identity and limits.',
    services: 'STEP 3/4 · SERVICES — towers do the work, the queue bridge carries the rest.',
    data: 'STEP 4/4 · DATA — cache answers first, the vault keeps the truth. Delivered ✓'
  };
  let journeyTimers = [];
  function runJourney() {
    journeyTimers.forEach(clearTimeout); journeyTimers = [];
    if (journeyBtn) { journeyBtn.disabled = true; journeyBtn.textContent = '● REQUEST IN FLIGHT…'; }
    if (packet && motion && !reduced) {
      packet.setAttribute('opacity', '1');
      try { motion.beginElement(); } catch (e) { /* SMIL unsupported: steps still narrate */ }
    }
    route.forEach((name, i) => {
      journeyTimers.push(setTimeout(() => {
        activate(name);
        if (step) step.textContent = routeText[name];
        if (i === route.length - 1) {
          journeyTimers.push(setTimeout(() => {
            if (packet) packet.setAttribute('opacity', '0');
            if (journeyBtn) { journeyBtn.disabled = false; journeyBtn.textContent = '▶ SEND ANOTHER REQUEST'; }
          }, reduced ? 60 : 900));
        }
      }, reduced ? i * 60 : i * 1600));
    });
  }
  if (journeyBtn) journeyBtn.addEventListener('click', runJourney);
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { deck.classList.add('is-in'); io.disconnect(); }
    }), { threshold: .15 });
    io.observe(deck);
  }
})();

/* Rush Hour: city load simulation (labelled MODEL — illustrative, not live infra). */
(() => {
  'use strict';
  const deck = document.querySelector('.sysblue');
  if (!deck) return;
  const loads = {
    calm: { packets: 0, dur: 16, req: 120, cache: 94, p95: 38 },
    rush: { packets: 8, dur: 9, req: 850, cache: 91, p95: 64 },
    peak: { packets: 18, dur: 5.5, req: 2400, cache: 87, p95: 112 }
  };
  const buttons = [...deck.querySelectorAll('.sys-load')];
  const flow = deck.querySelector('#sysFlow');
  const reqEl = deck.querySelector('#sysMeterReq');
  const cacheEl = deck.querySelector('#sysMeterCache');
  const p95El = deck.querySelector('#sysMeterP95');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  let shown = { req: 120, cache: 94, p95: 38 };
  let raf = null;
  function renderMeter(v) {
    if (reqEl) reqEl.textContent = Math.round(v.req).toLocaleString('en-US') + ' req/s';
    if (cacheEl) cacheEl.textContent = Math.round(v.cache) + '% cache hit';
    if (p95El) p95El.textContent = 'p95 ' + Math.round(v.p95) + ' ms';
  }
  function tweenMeter(target) {
    if (raf) cancelAnimationFrame(raf);
    if (reduced) { shown = { ...target }; renderMeter(shown); return; }
    const from = { ...shown }; const t0 = performance.now();
    const tick = now => {
      const k = Math.min(1, (now - t0) / 900);
      const e = 1 - Math.pow(1 - k, 3);
      shown = { req: from.req + (target.req - from.req) * e, cache: from.cache + (target.cache - from.cache) * e, p95: from.p95 + (target.p95 - from.p95) * e };
      renderMeter(shown);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  function buildFlow(cfg) {
    if (!flow) return;
    flow.textContent = '';
    if (reduced) return;
    for (let i = 0; i < cfg.packets; i++) {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('r', (2.4 + (i % 3) * .7).toFixed(1));
      c.setAttribute('class', 'sys-flow-packet' + (i % 3 === 1 ? ' alt' : i % 3 === 2 ? ' violet' : ''));
      const m = document.createElementNS(NS, 'animateMotion');
      m.setAttribute('dur', (cfg.dur + (i % 4) * 1.3).toFixed(1) + 's');
      m.setAttribute('begin', (-(i * cfg.dur) / Math.max(1, cfg.packets)).toFixed(2) + 's');
      m.setAttribute('repeatCount', 'indefinite');
      const mp = document.createElementNS(NS, 'mpath');
      mp.setAttribute('href', '#sysRoute');
      m.appendChild(mp); c.appendChild(m); flow.appendChild(c);
    }
  }
  function setLoad(name) {
    const cfg = loads[name]; if (!cfg) return;
    deck.dataset.load = name;
    buttons.forEach(b => {
      const on = b.dataset.load === name;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    buildFlow(cfg);
    tweenMeter(cfg);
  }
  buttons.forEach(b => b.addEventListener('click', () => setLoad(b.dataset.load)));
  deck.dataset.load = 'calm';
})();

/* City Sky + Dhaka Time (2026-12-29): AUTO sky follows the real Asia/Dhaka
   clock — dawn at first/golden light, blueprint through the working day,
   midnight after dark. A celestial orb rides a 24h arc over the city and a
   live clock ticks in the dock. Manual sky buttons override AUTO. */
(() => {
  'use strict';
  const deck = document.querySelector('.sysblue');
  if (!deck) return;
  const buttons = [...deck.querySelectorAll('.sys-sky')];
  const clockEl = deck.querySelector('#sysClockTime');
  const phaseEl = deck.querySelector('#sysClockPhase');
  const orb = deck.querySelector('#sysOrb');
  /* Phone/tablet: default MIDNIGHT reference sky (Jamil 2026-12-29) —
     AUTO blueprint daytime read flat and ugly on his phone. */
  let auto = false;
  {
    deck.dataset.sky = 'midnight';
    buttons.forEach(x => {
      const on = x.dataset.sky === 'midnight';
      x.classList.toggle('is-active', on);
      x.setAttribute('aria-pressed', String(on));
    });
  }
  function phaseFor(h) {
    if (h >= 5 && h < 7.5) return ['dawn', 'FIRST LIGHT over Dhaka'];
    if (h >= 7.5 && h < 16.5) return ['blueprint', 'DHAKA DAY · blueprint hours'];
    if (h >= 16.5 && h < 19) return ['dawn', 'GOLDEN HOUR over Dhaka'];
    if (h >= 19 && h < 23) return ['midnight', 'CITY LIGHTS · Dhaka evening'];
    return ['midnight', 'DEEP NIGHT in Dhaka'];
  }
  function dhakaNow() {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date());
      const get = t => Number(parts.find(p => p.type === t).value) % 24;
      return { h: get('hour'), m: get('minute'), s: get('second') };
    } catch (e) { const d = new Date(); return { h: d.getHours(), m: d.getMinutes(), s: d.getSeconds() }; }
  }
  const pad = n => String(n).padStart(2, '0');
  function tick() {
    const t = dhakaNow();
    const hours = t.h + t.m / 60 + t.s / 3600;
    const [sky, phase] = phaseFor(hours);
    if (clockEl) clockEl.textContent = pad(t.h) + ':' + pad(t.m) + ':' + pad(t.s) + ' BST';
    if (phaseEl) phaseEl.textContent = phase + (auto ? ' · sky on AUTO' : ' · sky manual');
    if (orb) {
      const k = hours / 24;
      const x = 520 + 960 * k, y = 640 - Math.sin(Math.PI * k) * 550;
      orb.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')');
      orb.classList.toggle('is-sun', hours >= 5 && hours < 19);
    }
    if (auto) deck.dataset.sky = sky;
  }
  buttons.forEach(b => b.addEventListener('click', () => {
    auto = b.dataset.sky === 'auto';
    if (!auto) deck.dataset.sky = b.dataset.sky;
    buttons.forEach(x => {
      const on = x === b;
      x.classList.toggle('is-active', on);
      x.setAttribute('aria-pressed', String(on));
    });
    tick();
  }));
  tick();
  setInterval(tick, 1000);
})();

/* City Camera (2026-12-28): fly the viewBox camera into each district.
   Tier click flies there; DISTRICT TOUR auto-flies Edge->API->Services->Data;
   the request journey camera follows the packet, then returns to overview. */
(() => {
  'use strict';
  const deck = document.querySelector('.sysblue');
  if (!deck) return;
  const svg = deck.querySelector('.sys-svg');
  const readout = deck.querySelector('#sysCamReadout');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const smallScreen = matchMedia('(max-width: 1024px)').matches;
  const views = {
    overview: smallScreen ? [220, 90, 1380, 640] : [0, 0, 1600, 900], edge: [800, 170, 800, 450],
    api: [240, 160, 800, 450], services: [490, 250, 800, 450], data: [800, 290, 800, 450]
  };
  const labels = { overview: '● CAM 01 · OVERVIEW', edge: '● CAM 02 · EDGE — CDN SPIRES', api: '● CAM 03 · API GATEWAY', services: '● CAM 04 · MICROSERVICES', data: '● CAM 05 · CACHE + DATABASE' };
  let cur = [...views.overview], raf = null, tourTimers = [], touring = false;
  const camBtns = [...deck.querySelectorAll('.sys-cam')];
  function setCamUI(name) {
    deck.dataset.cam = name;
    if (readout) readout.textContent = labels[name] || labels.overview;
    camBtns.forEach(b => {
      const on = b.dataset.cam === (touring ? 'tour' : 'overview') && (touring || name === 'overview');
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  function flyTo(name) {
    const target = views[name]; if (!target || !svg) return;
    if (raf) cancelAnimationFrame(raf);
    setCamUI(name);
    if (reduced) { cur = [...target]; svg.setAttribute('viewBox', cur.join(' ')); return; }
    const from = [...cur], t0 = performance.now(), dur = 1500;
    const tick = now => {
      const k = Math.min(1, (now - t0) / dur);
      const e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      cur = from.map((v, i) => v + (target[i] - v) * e);
      svg.setAttribute('viewBox', cur.map(v => v.toFixed(1)).join(' '));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  function stopTour() {
    tourTimers.forEach(clearTimeout); tourTimers = []; touring = false;
    const t = camBtns.find(b => b.dataset.cam === 'tour');
    if (t) t.textContent = '▶ DISTRICT TOUR';
  }
  deck.querySelectorAll('.sys-layer').forEach(b =>
    b.addEventListener('click', () => { if (!touring) flyTo(b.dataset.tier); }));
  camBtns.forEach(b => b.addEventListener('click', () => {
    if (b.dataset.cam === 'overview') { stopTour(); flyTo('overview'); return; }
    if (touring) { stopTour(); flyTo('overview'); return; }
    touring = true; b.textContent = '■ STOP TOUR'; setCamUI('edge');
    ['edge', 'api', 'services', 'data'].forEach((name, i) => {
      tourTimers.push(setTimeout(() => {
        const layer = deck.querySelector('.sys-layer[data-tier="' + name + '"]');
        if (layer) layer.click();
        flyTo(name);
        if (i === 3) tourTimers.push(setTimeout(() => { stopTour(); flyTo('overview'); }, 2600));
      }, reduced ? i * 120 : i * 2400));
    });
  }));
  const journeyBtn = deck.querySelector('#sysJourney');
  if (journeyBtn && !reduced) journeyBtn.addEventListener('click', () => {
    stopTour();
    ['edge', 'api', 'services', 'data'].forEach((name, i) =>
      setTimeout(() => flyTo(name), i * 1600));
    setTimeout(() => flyTo('overview'), 4 * 1600 + 1400);
  });
  deck.dataset.cam = 'overview';
  if (smallScreen && svg) { cur = [...views.overview]; svg.setAttribute('viewBox', cur.join(' ')); }
})();

/* City Weather (2026-12-29): Clear / Dhaka Monsoon / River Mist. */
(() => {
  'use strict';
  const deck = document.querySelector('.sysblue');
  if (!deck) return;
  const buttons = [...deck.querySelectorAll('.sys-weather')];
  buttons.forEach(b => b.addEventListener('click', () => {
    deck.dataset.weather = b.dataset.weather;
    buttons.forEach(x => {
      const on = x === b;
      x.classList.toggle('is-active', on);
      x.setAttribute('aria-pressed', String(on));
    });
  }));
  deck.dataset.weather = 'clear';
})();

/* City Lights (2026-12-29): Everyday / Festival string lights / Fireworks. */
(() => {
  'use strict';
  const deck = document.querySelector('.sysblue');
  if (!deck) return;
  const buttons = [...deck.querySelectorAll('.sys-lights')];
  buttons.forEach(b => b.addEventListener('click', () => {
    deck.dataset.lights = b.dataset.lights;
    buttons.forEach(x => {
      const on = x === b;
      x.classList.toggle('is-active', on);
      x.setAttribute('aria-pressed', String(on));
    });
  }));
  deck.dataset.lights = 'everyday';
})();

/* City Controls collapse (2026-12-29): one compact dock; the seven control
   bars live in a sheet opened by the CITY CONTROLS toggle. */
(() => {
  'use strict';
  const deck = document.querySelector('.sysblue');
  const toggle = deck && deck.querySelector('.sys-toggle');
  if (!deck || !toggle) return;
  toggle.addEventListener('click', () => {
    const open = deck.classList.toggle('controls-open');
    toggle.setAttribute('aria-expanded', String(open));
  });
})();
