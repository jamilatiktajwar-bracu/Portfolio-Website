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
