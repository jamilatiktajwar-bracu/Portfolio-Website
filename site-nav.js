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
