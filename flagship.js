/* System-design blueprint tier deck. Real tiers, real shipped facts. */
(() => {
  'use strict';
  const deck = document.querySelector('.sysblue');
  if (!deck) return;
  const tiers = {
    edge: ['The perimeter, <em>where threats are seen first.</em>', 'Threat intelligence watches the horizon and the firewall filters at the wall — TLS, WAF rules and abuse checks before anything touches a service. No single wall is trusted; this is only layer one.'],
    api: ['Zero trust, <em>verify every request.</em>', 'Inside the wall nothing is trusted by default: every request proves identity, carries a scoped token and passes rate limits. StorySpace enforces BCrypt credentials, rotating refresh tokens with replay detection and per-route limits here — fail closed, never fail open.'],
    services: ['Protect, <em>identity, encryption, eyes open.</em>', 'Identity and access decide who may act, encryption seals data in transit and at rest, SIEM monitoring watches logs for the anomaly, and incident response is rehearsed before it is needed: detect, contain, recover.'],
    data: ['The vault, <em>where truth is sealed.</em>', 'Rate limits blunt abuse, the audit trail records who did what and when, secure data rests encrypted, and backups are snapshots you can actually restore. Nexa Machine applies the same discipline one level down: per-process limits and quotas, accounted honestly.']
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
