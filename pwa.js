(() => {
  'use strict';
  if ('serviceWorker' in navigator &&
      (window.isSecureContext || location.hostname === 'localhost')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
        // Progressive enhancement: the site remains usable without offline support.
      });
    }, { once: true });
  }

  const footer = document.querySelector('.footer-main');
  if (!footer || window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return;

  let installPrompt = null;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'install-app-button';
  button.textContent = 'INSTALL APP ↧';
  button.setAttribute('aria-label', 'Install this portfolio on your device');
  button.hidden = true;
  footer.insertBefore(button, footer.querySelector('.footer-top-link'));

  button.addEventListener('click', async () => {
    if (!installPrompt) return;
    const prompt = installPrompt;
    installPrompt = null;
    button.disabled = true;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice?.outcome === 'accepted') button.textContent = 'APP INSTALLED';
      button.hidden = true;
    } catch {
      button.hidden = true;
    } finally {
      button.disabled = false;
    }
  });

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    button.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    button.hidden = true;
  });
})();
