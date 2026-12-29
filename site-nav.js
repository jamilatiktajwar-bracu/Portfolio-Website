/* Fancy flawless navigation helpers: stagger indices + inert sync so a
   closed site map can never trap focus or clicks, and an open one is
   always fully interactive. Core open/close lives in script.js. */
(() => {
  'use strict';
  const menu = document.querySelector('#navMenu');
  if (!menu) return;
  menu.querySelectorAll('.nav-group a').forEach((a, i) => a.style.setProperty('--i', String(i)));
  const sync = () => {
    const open = menu.classList.contains('open');
    menu.toggleAttribute('inert', !open);
    menu.setAttribute('aria-hidden', String(!open));
  };
  sync();
  new MutationObserver(sync).observe(menu, { attributes: true, attributeFilter: ['class'] });
})();

/* Aurora Atlas: pointer spotlight follows across the MAP territories,
   and a tapped destination flashes its group hue before navigation. */
(() => {
  'use strict';
  const menu = document.querySelector('#navMenu');
  if (!menu) return;
  menu.addEventListener('pointermove', (event) => {
    const rect = menu.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    menu.style.setProperty('--atlas-x', (((event.clientX - rect.left) / rect.width) * 100).toFixed(1) + '%');
    menu.style.setProperty('--atlas-y', (((event.clientY - rect.top) / rect.height) * 100).toFixed(1) + '%');
  }, { passive: true });
  menu.querySelectorAll('.nav-group a').forEach((link) => {
    link.addEventListener('pointerdown', () => link.classList.add('is-tapped'), { passive: true });
  });
})();
