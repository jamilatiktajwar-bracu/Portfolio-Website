(() => {
  'use strict';

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
  applyTheme(readTheme() === 'light' ? 'light' : 'dark');
  themeToggle?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    applyTheme(next);
    saveTheme(next);
  });

  // Mobile navigation with Escape and outside-link dismissal.
  const menuButton = $('#menuButton');
  const navMenu = $('#navMenu');
  const closeMenu = () => {
    menuButton?.setAttribute('aria-expanded', 'false');
    menuButton?.setAttribute('aria-label', 'Open navigation');
    navMenu?.classList.remove('open');
    document.body.classList.remove('menu-open');
  };
  menuButton?.addEventListener('click', () => {
    const opening = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(opening));
    menuButton.setAttribute('aria-label', opening ? 'Close navigation' : 'Open navigation');
    navMenu?.classList.toggle('open', opening);
    document.body.classList.toggle('menu-open', opening);
  });
  $$('#navMenu a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeMenu();
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 720) closeMenu();
  });

  // Typewriter role rotation.
  const typedRole = $('#typedRole');
  const roles = ['Artificial Intelligence', 'Software Engineering', 'Computer Systems', 'Electrical Engineering'];
  if (typedRole && !reduceMotion) {
    let roleIndex = 0;
    let charIndex = roles[0].length;
    let deleting = false;
    const typeNext = () => {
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
      window.setTimeout(typeNext, delay);
    };
    window.setTimeout(typeNext, 1500);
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
  filterButtons.forEach(button => {
    button.addEventListener('click', () => {
      const category = button.dataset.filter;
      filterButtons.forEach(item => {
        const active = item === button;
        item.classList.toggle('active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      projectCards.forEach(card => {
        const visible = category === 'all' || card.dataset.category === category;
        card.classList.toggle('is-hidden', !visible);
      });
    });
  });

  // Reading progress and back-to-top affordance.
  const readingLine = $('#readingLine');
  const backTop = $('#backTop');
  let scrollQueued = false;
  const updateScrollUI = () => {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollable > 0 ? Math.min(100, (window.scrollY / scrollable) * 100) : 0;
    if (readingLine) readingLine.style.width = progress + '%';
    backTop?.classList.toggle('visible', window.scrollY > 560);
    scrollQueued = false;
  };
  window.addEventListener('scroll', () => {
    if (!scrollQueued) {
      window.requestAnimationFrame(updateScrollUI);
      scrollQueued = true;
    }
  }, { passive: true });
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
})();