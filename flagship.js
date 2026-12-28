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

/* City Sky: Midnight / Dawn / Blueprint over Architecture City. */
(() => {
  'use strict';
  const deck = document.querySelector('.sysblue');
  if (!deck) return;
  const buttons = [...deck.querySelectorAll('.sys-sky')];
  buttons.forEach(b => b.addEventListener('click', () => {
    deck.dataset.sky = b.dataset.sky;
    buttons.forEach(x => {
      const on = x === b;
      x.classList.toggle('is-active', on);
      x.setAttribute('aria-pressed', String(on));
    });
  }));
  deck.dataset.sky = 'midnight';
})();
