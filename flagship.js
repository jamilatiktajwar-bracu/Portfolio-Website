/* System-design blueprint tier deck. Real tiers, real shipped facts. */
(() => {
  'use strict';
  const deck = document.querySelector('.sysblue');
  if (!deck) return;
  const tiers = {
    edge: ['The edge, <em>where latency dies.</em>', 'Clients meet the system at the edge: TLS, caching and abuse filtering before a request ever touches a service. StorySpace ships web, Android and TV shells against one backend — the edge is where that promise is kept fast.'],
    api: ['The gateway, <em>one door, guarded.</em>', 'Every request passes one guarded door: authentication, rate limits, routing. StorySpace enforces BCrypt credentials, rotating refresh tokens and per-route limits here — fail closed, never fail open.'],
    services: ['Services, <em>each with one job.</em>', 'Auth, catalog, recommendations and the media pipeline scale and fail independently. StorySpace runs them as one Spring Boot platform with clear boundaries: upload, transcode to HLS, signed playback, mood-aware discovery.'],
    data: ['Data, <em>where truth lives.</em>', 'Queues absorb spikes, caches serve hot reads, Postgres holds the truth, object storage holds the media. Nexa Machine applies the same discipline one level down: paging, swap and quotas, accounted honestly.']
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
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { deck.classList.add('is-in'); io.disconnect(); }
    }), { threshold: .15 });
    io.observe(deck);
  }
})();
