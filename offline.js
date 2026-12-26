/* The Signal Station — offline receiver logic. Pure core is Node-testable. */
(function (root, factory) {
  'use strict';
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  root.SignalStation = core;
  if (typeof document !== 'undefined') core.init(document, window);
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const PRESETS = [
    { freq: '88.1', name: 'Portfolio home', href: 'index.html', band: 'mint' },
    { freq: '89.7', name: 'Projects', href: 'projects.html', band: 'violet' },
    { freq: '91.3', name: 'Labs observatory', href: 'labs.html', band: 'cyan' },
    { freq: '92.9', name: 'Tiny computer', href: 'playground.html', band: 'mint' },
    { freq: '94.5', name: 'ML lab', href: 'ml-lab.html', band: 'cyan' },
    { freq: '96.1', name: 'Neural lab', href: 'neural-lab.html', band: 'violet' },
    { freq: '97.7', name: 'Algorithms', href: 'algorithms.html', band: 'amber' },
    { freq: '99.3', name: 'Architecture', href: 'architecture.html', band: 'cyan' },
    { freq: '100.9', name: 'Dashboard', href: 'dashboard.html', band: 'amber' },
    { freq: '102.5', name: 'Notebook', href: 'notebook.html', band: 'violet' },
    { freq: '104.1', name: 'Resume', href: 'resume.html', band: 'mint' },
    { freq: '105.7', name: 'Contact', href: 'contact.html', band: 'coral' }
  ];
  const statusFor = online => online
    ? { lamp: 'on', title: 'SIGNAL RESTORED', line: 'The network is back. Reload to fetch the page you asked for.' }
    : { lamp: 'off', title: 'NO SIGNAL — STILL ON AIR', line: 'That page is not saved on this device yet. Every preset below is cached and runs without a network.' };
  const inventoryLine = count => Number.isFinite(count) && count > 0
    ? count + ' files saved on this device — pages, labs and styles, ready offline.'
    : 'Saved pages and labs on this device remain available offline.';
  function init(doc, win) {
    const status = doc.getElementById('stationStatus');
    const title = doc.getElementById('stationStatusTitle');
    const line = doc.getElementById('stationStatusLine');
    const reload = doc.getElementById('stationReload');
    const inventory = doc.getElementById('stationInventory');
    if (!status || !title || !line) return;
    const render = () => {
      const s = statusFor(win.navigator.onLine);
      status.dataset.lamp = s.lamp;
      title.textContent = s.title;
      line.textContent = s.line;
      if (reload) reload.hidden = !win.navigator.onLine;
    };
    render();
    win.addEventListener('online', render);
    win.addEventListener('offline', render);
    if (reload) reload.addEventListener('click', () => win.location.reload());
    if (inventory && 'caches' in win) {
      win.caches.keys().then(async keys => {
        let count = 0;
        for (const key of keys.filter(k => k.startsWith('jt-portfolio-shell-'))) {
          const cache = await win.caches.open(key);
          count += (await cache.keys()).length;
        }
        inventory.textContent = inventoryLine(count);
      }).catch(() => { inventory.textContent = inventoryLine(0); });
    }
  }
  return { PRESETS, statusFor, inventoryLine, init };
});
