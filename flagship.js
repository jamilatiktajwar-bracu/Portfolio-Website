/* Architecture city tier deck — edge, api, services, data. */
(() => {
  'use strict';
  const deck = document.querySelector('.sysblue');
  if (!deck) return;
  const tiers = {
    edge: ['The edge, <em>where the world arrives.</em>', 'CDN spires serve the world close to home — cached, compressed and fast before a request ever travels inland.'],
    api: ['The gateway, <em>one door, guarded well.</em>', 'Every request enters through the API gateway: authentication, rate limits and routing decided once, at the door. StorySpace enforces BCrypt credentials, rotating refresh tokens and per-route limits here — fail closed, never fail open.'],
    services: ['Services, <em>independent modules.</em>', 'Microservice towers each own one job; the message-queue bridge carries work between them asynchronously, so a slow module never blocks the city.'],
    data: ['Data, <em>durable state.</em>', 'The cache dome answers in microseconds, the database vault keeps the truth. Nexa Machine applies the same discipline one level down: per-process memory limits and quotas, accounted honestly.']
  };
  const title = deck.querySelector('#sysDetailTitle');
  const body = deck.querySelector('#sysDetailBody');
  const buttons = [...deck.querySelectorAll('.sys-layer')];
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
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { deck.classList.add('is-in'); io.disconnect(); }
    }), { threshold: .15 });
    io.observe(deck);
  }
})();
