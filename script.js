(() => {
  'use strict';

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const mediaMatches = query => {
    try { return typeof window.matchMedia === 'function' && window.matchMedia(query).matches; }
    catch { return false; }
  };
  const reduceMotion = mediaMatches('(prefers-reduced-motion: reduce)');
  const finePointer = mediaMatches('(hover: hover) and (pointer: fine)');

  // Mark the current standalone page in the shared navigation.
  const pathSegment = window.location.pathname.split('/').pop() || '';
  const currentPage = pathSegment.endsWith('.html') ? pathSegment : 'index.html';
  $$( '#navMenu a[href]' ).forEach(link => {
    if (link.getAttribute('href') === currentPage) link.setAttribute('aria-current', 'page');
  });

  // Footer year and consistent page identity. 
  document.documentElement.classList.add('js-enabled');

  // Footer year.
  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();

  // Theme switch: dark is the default; save the visitor's preference when possible.
  const themeToggle = $('#themeToggle');
  const themeMeta = $('#themeColorMeta');
  const readTheme = () => {
    try { return localStorage.getItem('portfolio-theme'); }
    catch { return null; }
  };
  const saveTheme = value => {
    try { localStorage.setItem('portfolio-theme', value); }
    catch { /* Private browsing or storage restrictions should not break the page. */ }
  };
  const applyTheme = value => {
    const light = value === 'light';
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    themeToggle?.setAttribute('aria-pressed', String(light));
    themeToggle?.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
    const glyph = $('.theme-glyph', themeToggle || document);
    const word = $('.theme-word', themeToggle || document);
    if (glyph) glyph.textContent = light ? '☾' : '☼';
    if (word) word.textContent = light ? 'DARK' : 'LIGHT';
    themeMeta?.setAttribute('content', light ? '#f4f7fa' : '#080d16');
  };
  const preferredTheme = () => mediaMatches('(prefers-color-scheme: light)') ? 'light' : 'dark';
  const storedTheme = readTheme();
  applyTheme(storedTheme === 'light' || storedTheme === 'dark' ? storedTheme : preferredTheme());
  window.addEventListener('storage', event => {
    if (event.key !== 'portfolio-theme') return;
    applyTheme(event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : preferredTheme());
  });
  const colorScheme = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: light)')
    : null;
  const syncSystemTheme = () => {
    if (!readTheme()) applyTheme(preferredTheme());
  };
  if (colorScheme?.addEventListener) colorScheme.addEventListener('change', syncSystemTheme);
  else colorScheme?.addListener?.(syncSystemTheme);
  themeToggle?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    applyTheme(next);
    saveTheme(next);
  });

  // Mobile navigation with Escape and outside-link dismissal.
  const menuButton = $('#menuButton');
  const navMenu = $('#navMenu');
  const menuFocusables = () => navMenu
    ? $$('a[href], button:not([disabled])', navMenu).filter(item => item.getClientRects().length)
    : [];
  const closeMenu = (restoreFocus = false) => {
    const wasOpen = menuButton?.getAttribute('aria-expanded') === 'true';
    menuButton?.setAttribute('aria-expanded', 'false');
    menuButton?.setAttribute('aria-label', 'Open navigation');
    navMenu?.classList.remove('open');
    document.body.classList.remove('menu-open');
    if (restoreFocus && wasOpen) menuButton?.focus({ preventScroll: true });
  };
  menuButton?.addEventListener('click', () => {
    const opening = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(opening));
    menuButton.setAttribute('aria-label', opening ? 'Close navigation' : 'Open navigation');
    navMenu?.classList.toggle('open', opening);
    document.body.classList.toggle('menu-open', opening);
    if (opening) menuFocusables()[0]?.focus({ preventScroll: true });
    else menuButton.focus({ preventScroll: true });
  });
  $$('#navMenu a').forEach(link => link.addEventListener('click', () => closeMenu()));
  document.addEventListener('click', event => {
    if (!navMenu || !menuButton || menuButton.getAttribute('aria-expanded') !== 'true') return;
    const target = event.target instanceof Element ? event.target : null;
    if (target && !navMenu.contains(target) && !menuButton.contains(target)) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (menuButton?.getAttribute('aria-expanded') !== 'true') return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if (event.key !== 'Tab') return;
    const focusables = [menuButton, ...menuFocusables()];
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 720) closeMenu();
  }, { passive: true });

  // Typewriter role rotation.
  const typedRole = $('#typedRole');
  const roles = ['Artificial Intelligence', 'Software Engineering', 'Computer Systems', 'Electrical Engineering'];
  if (typedRole && !reduceMotion) {
    let roleIndex = 0;
    let charIndex = roles[0].length;
    let deleting = false;
    let typeTimer = 0;
    const typeNext = () => {
      if (document.hidden) return;
      const phrase = roles[roleIndex];
      typedRole.textContent = phrase.slice(0, charIndex);
      let delay = deleting ? 34 : 72;
      if (!deleting && charIndex >= phrase.length) {
        deleting = true;
        delay = 1450;
      } else if (deleting && charIndex <= 0) {
        deleting = false;
        roleIndex = (roleIndex + 1) % roles.length;
        delay = 320;
      }
      charIndex += deleting ? -1 : 1;
      typeTimer = window.setTimeout(typeNext, delay);
    };
    typeTimer = window.setTimeout(typeNext, 1500);
    document.addEventListener('visibilitychange', () => {
      window.clearTimeout(typeTimer);
      if (!document.hidden) typeTimer = window.setTimeout(typeNext, 450);
    });
    window.addEventListener('pagehide', () => window.clearTimeout(typeTimer), { once: true });
  }

  // Scroll reveal; fall back to visible content on older browsers.
  const revealItems = $$('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -28px 0px' });
    revealItems.forEach(item => revealObserver.observe(item));
  } else {
    revealItems.forEach(item => item.classList.add('in-view'));
  }

  // Project category filters.
  const filterButtons = $$('.filter-button');
  const projectCards = $$('.project-card');
  const filterStatus = $('#filterStatus');
  const applyProjectFilter = activeButton => {
    const category = activeButton.dataset.filter || 'all';
    let visibleCount = 0;
    filterButtons.forEach(button => {
      const active = button === activeButton;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    projectCards.forEach(card => {
      const visible = category === 'all' || card.dataset.category === category;
      card.classList.toggle('is-hidden', !visible);
      card.setAttribute('aria-hidden', String(!visible));
      if (visible) visibleCount++;
    });
    if (filterStatus) {
      const label = activeButton.textContent.trim();
      filterStatus.textContent = visibleCount
        ? `Showing ${visibleCount} of ${projectCards.length} entries · ${label}.`
        : `No entries in “${label}” yet — more explorations will appear here.`;
    }
  };
  filterButtons.forEach(button => button.addEventListener('click', () => applyProjectFilter(button)));

  // Reading progress and back-to-top affordance.
  const readingLine = $('#readingLine');
  const backTop = $('#backTop');
  const header = $('.header');
  let scrollQueued = false;
  const updateScrollUI = () => {
    const scrollable = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const scrollY = Math.max(0, window.scrollY || window.pageYOffset || 0);
    const progress = scrollable > 0 ? Math.min(100, (scrollY / scrollable) * 100) : 0;
    if (readingLine) readingLine.style.width = progress + '%';
    backTop?.classList.toggle('visible', scrollY > 560);
    header?.classList.toggle('is-scrolled', scrollY > 18);
    scrollQueued = false;
  };
  const queueScrollUI = () => {
    if (scrollQueued) return;
    scrollQueued = true;
    window.requestAnimationFrame(updateScrollUI);
  };
  window.addEventListener('scroll', queueScrollUI, { passive: true });
  window.addEventListener('resize', queueScrollUI, { passive: true });
  updateScrollUI();
  backTop?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  // Highlight the current section in the navigation.
  const navAnchors = $$('#navMenu a[href^="#"]');
  const sectionTargets = navAnchors
    .map(anchor => $(anchor.getAttribute('href')))
    .filter(Boolean);
  if ('IntersectionObserver' in window) {
    const sectionObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        navAnchors.forEach(anchor => {
          const selected = anchor.getAttribute('href') === '#' + entry.target.id;
          if (selected) anchor.setAttribute('aria-current', 'location');
          else anchor.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    sectionTargets.forEach(section => sectionObserver.observe(section));
  }

  // Lightweight animated constellation in the hero. It pauses for reduced-motion users.
  const ambientCanvas = $('#ambientCanvas');
  if (ambientCanvas && !reduceMotion) {
    let ctx = null;
    try { ctx = ambientCanvas.getContext('2d'); } catch { /* Static hero remains useful without canvas. */ }
    if (ctx) {
    let points = [];
    let frame = 0;
    let width = 0;
    let height = 0;
    const resizeCanvas = () => {
      const rect = ambientCanvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      ambientCanvas.width = Math.round(width * dpr);
      ambientCanvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const mobileCanvas = mediaMatches('(max-width: 720px)');
      const count = Math.max(mobileCanvas ? 14 : 22, Math.min(mobileCanvas ? 28 : 58, Math.round(width / (mobileCanvas ? 26 : 20))));
      points = Array.from({ length: count }, () => ({
        x: Math.random() * width, y: Math.random() * height,
        vx: (Math.random() - .5) * .22, vy: (Math.random() - .5) * .22,
        r: Math.random() * 1.4 + .5
      }));
    };
    let lastFrameAt = 0;
    const drawConstellation = (timestamp = 0) => {
      if (document.hidden) { frame = 0; return; }
      if (timestamp - lastFrameAt < 1000 / 30) {
        frame = window.requestAnimationFrame(drawConstellation);
        return;
      }
      lastFrameAt = timestamp;
      ctx.clearRect(0, 0, width, height);
      const light = document.documentElement.dataset.theme === 'light';
      const lineColor = light ? '8,125,103' : '166,242,209';
      points.forEach((p, i) => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${lineColor},.55)`;
        ctx.fill();
        for (let j = i + 1; j < points.length; j++) {
          const q = points[j];
          const dx = p.x - q.x, dy = p.y - q.y;
          const distance = Math.hypot(dx, dy);
          if (distance < 115) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = `rgba(${lineColor},${(1 - distance / 115) * .13})`;
            ctx.lineWidth = .7; ctx.stroke();
          }
        }
      });
      frame = window.requestAnimationFrame(drawConstellation);
    };
    resizeCanvas();
    drawConstellation();
    let canvasResizeFrame = 0;
    const queueCanvasResize = () => {
      if (canvasResizeFrame) cancelAnimationFrame(canvasResizeFrame);
      canvasResizeFrame = window.requestAnimationFrame(() => {
        canvasResizeFrame = 0;
        resizeCanvas();
      });
    };
    window.addEventListener('resize', queueCanvasResize, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
      else if (!frame) drawConstellation();
    });
    window.addEventListener('pagehide', () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(canvasResizeFrame);
      frame = 0;
      canvasResizeFrame = 0;
    }, { once: true });
    }
  }

  // Interactive engineering workflow tabs.
  const workflowContent = {
    question: {
      title: 'Ask a better question.',
      text: 'Every meaningful build starts by understanding the problem. Define what matters, who it helps and what a useful outcome could look like.',
      note: 'Clarity before complexity.',
      symbol: '?', kicker: 'THE FIRST PRINCIPLE / 01'
    },
    explore: {
      title: 'Understand the system.',
      text: 'Break the challenge into smaller pieces. Research the fundamentals, compare possible approaches and identify what you still need to learn.',
      note: 'Curiosity creates direction.',
      symbol: '⌕', kicker: 'THE DISCOVERY / 02'
    },
    prototype: {
      title: 'Make an idea tangible.',
      text: 'Build the smallest useful experiment. Test assumptions early, observe what happens and let evidence guide the next step.',
      note: 'Small experiments teach quickly.',
      symbol: '↗', kicker: 'THE FIRST BUILD / 03'
    },
    refine: {
      title: 'Learn, improve, repeat.',
      text: 'Review the result, find weak points and make thoughtful improvements. Good engineering is an ongoing cycle, not a one-time event.',
      note: 'Progress is built through iteration.',
      symbol: '∞', kicker: 'THE ITERATION / 04'
    }
  };
  const workflowTabs = $$('.workflow-step');
  const workflowPanel = $('#workflowPanel');
  workflowTabs.forEach((tab, index) => { tab.tabIndex = index === 0 ? 0 : -1; });
  workflowTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const item = workflowContent[tab.dataset.step];
      if (!item) return;
      workflowTabs.forEach(other => {
        const active = other === tab;
        other.classList.toggle('active', active);
        other.setAttribute('aria-selected', String(active));
        other.tabIndex = active ? 0 : -1;
      });
      workflowPanel?.setAttribute('aria-labelledby', tab.id);
      const title = $('#workflowTitle');
      const text = $('#workflowText');
      const note = $('#workflowNote');
      const symbol = $('.workflow-orbit > span');
      const kicker = $('.workflow-kicker');
      if (title) title.textContent = item.title;
      if (text) text.textContent = item.text;
      if (note) note.textContent = item.note;
      if (symbol) symbol.textContent = item.symbol;
      if (kicker) kicker.textContent = item.kicker;
    });
  });
  workflowTabs.forEach((tab, index) => {
    tab.addEventListener('keydown', event => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? workflowTabs.length - 1 :
        (index + (event.key === 'ArrowRight' ? 1 : -1) + workflowTabs.length) % workflowTabs.length;
      workflowTabs[next].focus();
      workflowTabs[next].click();
    });
  });

  // Subtle pointer parallax gives the hero artwork depth without moving page content.
  const heroVisual = $('.hero-visual');
  if (heroVisual && !reduceMotion && finePointer) {
    let pointerFrame = 0;
    heroVisual.addEventListener('pointermove', event => {
      const rect = heroVisual.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      if (pointerFrame) cancelAnimationFrame(pointerFrame);
      pointerFrame = requestAnimationFrame(() => {
        heroVisual.style.setProperty('--pointer-x', (x * 9).toFixed(2) + 'px');
        heroVisual.style.setProperty('--pointer-y', (y * 9).toFixed(2) + 'px');
      });
    });
    heroVisual.addEventListener('pointerleave', () => {
      if (pointerFrame) cancelAnimationFrame(pointerFrame);
      heroVisual.style.setProperty('--pointer-x', '0px');
      heroVisual.style.setProperty('--pointer-y', '0px');
    });
  }

  // One-click email copy with graceful fallback feedback.
  const copyEmail = $('#copyEmail');
  const copyFeedback = $('#copyFeedback');
  copyEmail?.addEventListener('click', async () => {
    const address = 'jamiltajwar2007@gmail.com';
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
      await navigator.clipboard.writeText(address);
      copyFeedback.textContent = 'EMAIL COPIED TO CLIPBOARD';
    } catch {
      copyFeedback.textContent = 'COPY UNAVAILABLE — USE THE EMAIL LINK ABOVE';
    }
  });


  // Keyboard command palette: quick navigation without leaving the keyboard.
  const commandOverlay = $('#commandOverlay');
  const commandInput = $('#commandInput');
  const commandItems = $$('.command-item', commandOverlay || document);
  const commandTheme = $('#commandTheme');
  let commandReturnFocus = null;
  let commandIndex = 0;
  const commandResults = $('.command-results', commandOverlay || document);
  const commandEmpty = document.createElement('p');
  commandEmpty.className = 'command-empty';
  commandEmpty.setAttribute('role', 'status');
  commandEmpty.textContent = 'No matching destinations. Try another keyword.';
  commandEmpty.hidden = true;
  commandResults?.append(commandEmpty);
  const visibleCommandItems = () => commandItems.filter(item => !item.hidden);
  const paintCommandSelection = () => {
    const visible = visibleCommandItems();
    commandIndex = visible.length ? Math.max(0, Math.min(commandIndex, visible.length - 1)) : 0;
    commandItems.forEach(item => {
      const selected = visible[commandIndex] === item;
      item.classList.toggle('selected', selected);
      if (selected) item.scrollIntoView?.({ block: 'nearest' });
    });
    commandEmpty.hidden = visible.length > 0;
  };
  const closeCommandPalette = () => {
    if (!commandOverlay || commandOverlay.hidden) return;
    commandOverlay.hidden = true;
    document.body.classList.remove('command-open');
    commandReturnFocus?.focus?.();
  };
  const openCommandPalette = () => {
    if (!commandOverlay) return;
    const returnTarget = document.activeElement;
    const menuWasOpen = menuButton?.getAttribute('aria-expanded') === 'true';
    if (menuWasOpen) closeMenu(true);
    commandReturnFocus = menuWasOpen ? menuButton : returnTarget;
    commandOverlay.hidden = false;
    document.body.classList.add('command-open');
    if (commandInput) commandInput.value = '';
    commandItems.forEach(item => { item.hidden = false; });
    commandIndex = 0;
    paintCommandSelection();
    commandInput?.focus();
  };
  commandInput?.addEventListener('input', () => {
    const query = commandInput.value.trim().toLowerCase();
    commandItems.forEach(item => {
      item.hidden = !((item.textContent + ' ' + (item.dataset.command || '')).toLowerCase().includes(query));
    });
    commandIndex = 0;
    paintCommandSelection();
  });
  commandItems.forEach(item => {
    item.addEventListener('mouseenter', () => {
      const index = visibleCommandItems().indexOf(item);
      if (index >= 0) { commandIndex = index; paintCommandSelection(); }
    });
    if (item.tagName === 'A') item.addEventListener('click', closeCommandPalette);
  });
  commandTheme?.addEventListener('click', () => {
    themeToggle?.click();
    closeCommandPalette();
  });
  commandOverlay?.addEventListener('click', event => {
    if (event.target === commandOverlay) closeCommandPalette();
  });
  document.addEventListener('keydown', event => {
    const shortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
    if (shortcut) {
      event.preventDefault();
      if (commandOverlay?.hidden) openCommandPalette();
      else closeCommandPalette();
      return;
    }
    if (!commandOverlay || commandOverlay.hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); closeCommandPalette(); }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const count = visibleCommandItems().length;
      if (!count) return;
      commandIndex = (commandIndex + (event.key === 'ArrowDown' ? 1 : -1) + count) % count;
      paintCommandSelection();
    }
    if (event.key === 'Enter') {
      const selected = visibleCommandItems()[commandIndex];
      if (selected) { event.preventDefault(); selected.click(); }
    }
    if (event.key === 'Tab') {
      const focusable = [commandInput, ...visibleCommandItems()].filter(Boolean);
      const first = focusable[0], last = focusable[focusable.length - 1];
      const activeIndex = focusable.indexOf(document.activeElement);
      if (event.shiftKey && (activeIndex <= 0)) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && (activeIndex === -1 || activeIndex === focusable.length - 1)) {
        event.preventDefault();
        first?.focus();
      }
    }
  });


  // Header depth is updated in the same animation-frame scroll pass above.

  // Fine pointer tilt and a soft cursor spotlight on project cards.
  if (!reduceMotion && finePointer) {
    $$( '.project-card' ).forEach(card => {
      let tiltFrame = 0;
      card.addEventListener('pointermove', event => {
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;
        if (tiltFrame) cancelAnimationFrame(tiltFrame);
        tiltFrame = requestAnimationFrame(() => {
          card.style.setProperty('--spot-x', (x * 100).toFixed(1) + '%');
          card.style.setProperty('--spot-y', (y * 100).toFixed(1) + '%');
          card.style.setProperty('--tilt-y', ((x - .5) * 2.2).toFixed(2) + 'deg');
          card.style.setProperty('--tilt-x', ((.5 - y) * 2.2).toFixed(2) + 'deg');
        });
      });
      card.addEventListener('pointerleave', () => {
        if (tiltFrame) cancelAnimationFrame(tiltFrame);
        card.style.setProperty('--spot-x', '50%');
        card.style.setProperty('--spot-y', '50%');
        card.style.setProperty('--tilt-x', '0deg');
        card.style.setProperty('--tilt-y', '0deg');
      });
    });
  }

  // Smooth same-site page transitions; preserve browser-native modified clicks and hash links.
  let navigationTimer = 0;
  if (!reduceMotion) {
    document.addEventListener('click', event => {
      const clickOrigin = event.target instanceof Element ? event.target : event.target?.parentElement;
      const link = clickOrigin?.closest('a[href]');
      if (!link || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
          link.target || link.hasAttribute('download')) return;
      const destination = new URL(link.href, window.location.href);
      if (destination.origin !== window.location.origin ||
          destination.pathname === window.location.pathname ||
          document.body.classList.contains('page-leaving')) return;
      if (!/\.html?$/.test(destination.pathname) &&
          destination.pathname !== '/' && !destination.pathname.endsWith('/')) return;
      event.preventDefault();
      document.body.classList.add('page-leaving');
      navigationTimer = window.setTimeout(() => {
        window.location.href = destination.href;
      }, 150);
    });
  }

  // Keep copy feedback helpful but temporary, and avoid stale status messages.
  let copyFeedbackTimer = 0;
  copyEmail?.addEventListener('click', () => {
    window.clearTimeout(copyFeedbackTimer);
    copyFeedbackTimer = window.setTimeout(() => {
      if (copyFeedback) copyFeedback.textContent = '';
    }, 3200);
  });



  // Premium pointer treatment and magnetic CTAs (fine-pointer devices only).
  if (!reduceMotion && finePointer) {
    const halo = document.createElement('span');
    const core = document.createElement('span');
    halo.className = 'cursor-halo';
    core.className = 'cursor-core';
    halo.setAttribute('aria-hidden', 'true');
    core.setAttribute('aria-hidden', 'true');
    document.body.append(halo, core);
    document.body.classList.add('has-custom-cursor');
    let pointerX = -100, pointerY = -100, cursorFrame = 0;
    const paintCursor = () => {
      halo.style.transform = `translate3d(${pointerX - 17}px,${pointerY - 17}px,0)`;
      core.style.transform = `translate3d(${pointerX - 2.5}px,${pointerY - 2.5}px,0)`;
      cursorFrame = 0;
    };
    window.addEventListener('pointermove', event => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (!cursorFrame) cursorFrame = requestAnimationFrame(paintCursor);
    }, { passive: true });
    document.addEventListener('pointerover', event => {
      const origin = event.target instanceof Element ? event.target : event.target?.parentElement;
      const target = origin?.closest('a,button,[role="button"],input,textarea,select');
      document.body.classList.toggle('cursor-hover', Boolean(target));
    });
    document.addEventListener('pointerleave', () => document.body.classList.remove('cursor-hover'));
    document.addEventListener('pointerdown', () => halo.classList.add('is-pressed'));
    document.addEventListener('pointerup', () => halo.classList.remove('is-pressed'));

    $$('.button,.nav-cta').forEach(button => {
      button.classList.add('magnetic');
      let frame = 0;
      button.addEventListener('pointermove', event => {
        const rect = button.getBoundingClientRect();
        const dx = (event.clientX - rect.left - rect.width / 2) / rect.width;
        const dy = (event.clientY - rect.top - rect.height / 2) / rect.height;
        if (frame) cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          button.style.transform = `translate3d(${dx * 5}px,${dy * 5}px,0)`;
        });
      });
      button.addEventListener('pointerleave', () => {
        if (frame) cancelAnimationFrame(frame);
        button.style.transform = '';
      });
    });
    window.addEventListener('pagehide', () => {
      if (cursorFrame) cancelAnimationFrame(cursorFrame);
    }, { once: true });
  }

  // Make standalone page headings enter gently without delaying their content.
  const pageIntro = $('.page-intro');
  if (pageIntro && !reduceMotion) {
    pageIntro.classList.add('intro-ready');
    requestAnimationFrame(() => pageIntro.classList.add('intro-visible'));
  }

  // Homepage artwork responds gently to pointer movement; never affects touch layouts.
  const homeArt = $('.home-page .home-art');
  if (homeArt && !reduceMotion && finePointer) {
    let artFrame = 0;
    homeArt.addEventListener('pointermove', event => {
      const rect = homeArt.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      if (artFrame) cancelAnimationFrame(artFrame);
      artFrame = requestAnimationFrame(() => {
        homeArt.style.setProperty('--art-x', (x * 7).toFixed(2) + 'px');
        homeArt.style.setProperty('--art-y', (y * 7).toFixed(2) + 'px');
      });
    }, { passive: true });
    homeArt.addEventListener('pointerleave', () => {
      if (artFrame) cancelAnimationFrame(artFrame);
      homeArt.style.setProperty('--art-x', '0px');
      homeArt.style.setProperty('--art-y', '0px');
    });
  }

})();
