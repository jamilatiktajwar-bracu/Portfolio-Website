(() => {
  'use strict';

  let noticeTimer = 0;
  let waitingWorker = null;
  let updateRequested = false;

  const getNotice = () => {
    let notice = document.querySelector('.connection-notice');
    if (notice) return notice;

    notice = document.createElement('aside');
    notice.className = 'connection-notice';
    notice.hidden = true;
    notice.setAttribute('role', 'status');
    notice.setAttribute('aria-live', 'polite');
    notice.setAttribute('aria-atomic', 'true');

    const signal = document.createElement('div');
    signal.className = 'connection-notice-signal';
    signal.setAttribute('aria-hidden', 'true');
    signal.innerHTML = '<span class="notice-lamp"></span><span class="notice-bars"><i></i><i></i><i></i><i></i><i></i></span>';
    const body = document.createElement('div');
    body.className = 'connection-notice-body';
    const title = document.createElement('strong');
    title.className = 'connection-notice-title';
    const copy = document.createElement('p');
    copy.className = 'connection-notice-copy';
    body.append(title, copy);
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
    notice.append(signal, body, actions);
    document.body.append(notice);
    return notice;
  };

  const TITLES = { offline: 'NO SIGNAL — STILL ON AIR', online: 'SIGNAL RESTORED', update: 'NEW BROADCAST READY', applying: 'TUNING…' };
  const showNotice = (message, actionLabel = '', action = null, persistent = false, kind = 'online') => {
    const notice = getNotice();
    notice.style.left = (document.documentElement.clientWidth / 2) + 'px';
    const copy = notice.querySelector('.connection-notice-copy');
    const actions = notice.querySelector('.connection-notice-actions');
    const dismiss = actions.querySelector('.connection-notice-dismiss');

    window.clearTimeout(noticeTimer);
    notice.dataset.kind = kind;
    notice.querySelector('.connection-notice-title').textContent = TITLES[kind] || TITLES.online;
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

  const showUpdateNotice = worker => {
    if (!worker || updateRequested) return;
    waitingWorker = worker;
    showNotice(
      'A new portfolio version is ready. Update when you are ready to reload.',
      'Update now',
      () => {
        if (!waitingWorker || updateRequested) return;
        updateRequested = true;
        showNotice('Applying the portfolio update…', '', null, true, 'applying');
        try {
          waitingWorker.postMessage({ type: 'SKIP_WAITING' });
        } catch {
          updateRequested = false;
          showUpdateNotice(waitingWorker);
        }
      },
      true,
      'update'
    );
  };

  window.addEventListener('offline', () => {
    if (waitingWorker) {
      showUpdateNotice(waitingWorker);
      return;
    }
    showNotice('You’re offline. Cached pages and local learning labs remain available.', '', null, true, 'offline');
  });

  window.addEventListener('online', () => {
    if (waitingWorker) {
      showUpdateNotice(waitingWorker);
      return;
    }
    showNotice('Connection restored. Live GitHub-powered sections can reconnect.');
  });

  if (!navigator.onLine) {
    showNotice('You’re offline. Cached pages and local learning labs remain available.', '', null, true, 'offline');
  }

  if ('serviceWorker' in navigator &&
      (window.isSecureContext || location.hostname === 'localhost')) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!updateRequested) return;
      updateRequested = false;
      window.location.reload();
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).then(registration => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          showUpdateNotice(registration.waiting);
        }

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;

          installing.addEventListener('statechange', () => {
            if (installing.state !== 'installed' || !navigator.serviceWorker.controller) return;
            showUpdateNotice(registration.waiting || installing);
          });
        });
      }).catch(() => {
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
