(() => {
  'use strict';

  let noticeTimer = 0;
  const getNotice = () => {
    let notice = document.querySelector('.connection-notice');
    if (notice) return notice;

    notice = document.createElement('aside');
    notice.className = 'connection-notice';
    notice.hidden = true;
    notice.setAttribute('role', 'status');
    notice.setAttribute('aria-live', 'polite');
    notice.setAttribute('aria-atomic', 'true');

    const copy = document.createElement('p');
    copy.className = 'connection-notice-copy';
    const actions = document.createElement('div');
    actions.className = 'connection-notice-actions';

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'connection-notice-dismiss';
    close.textContent = 'Dismiss';
    close.setAttribute('aria-label', 'Dismiss connection message');
    close.addEventListener('click', () => {
      window.clearTimeout(noticeTimer);
      notice.hidden = true;
    });

    actions.append(close);
    notice.append(copy, actions);
    document.body.append(notice);
    return notice;
  };

  const showNotice = (message, actionLabel = '', action = null, persistent = false) => {
    const notice = getNotice();
    const copy = notice.querySelector('.connection-notice-copy');
    const actions = notice.querySelector('.connection-notice-actions');
    const dismiss = actions.querySelector('.connection-notice-dismiss');

    window.clearTimeout(noticeTimer);
    copy.textContent = message;
    actions.replaceChildren();

    if (actionLabel && typeof action === 'function') {
      const actionButton = document.createElement('button');
      actionButton.type = 'button';
      actionButton.className = 'connection-notice-action';
      actionButton.textContent = actionLabel;
      actionButton.addEventListener('click', action, { once: true });
      actions.append(actionButton);
    }
    actions.append(dismiss);
    notice.hidden = false;

    if (!persistent) {
      noticeTimer = window.setTimeout(() => { notice.hidden = true; }, 6500);
    }
  };

  window.addEventListener('offline', () => {
    showNotice('You’re offline. Cached pages and local learning labs remain available.', '', null, true);
  });
  window.addEventListener('online', () => {
    showNotice('Connection restored. Live GitHub-powered sections can reconnect.');
  });
  if (!navigator.onLine) {
    showNotice('You’re offline. Cached pages and local learning labs remain available.', '', null, true);
  }

  if ('serviceWorker' in navigator &&
      (window.isSecureContext || location.hostname === 'localhost')) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    if (hadController) {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        showNotice('A new portfolio version is ready.', 'Refresh',
          () => window.location.reload(), true);
      }, { once: true });
    }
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
