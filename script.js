(() => {
  'use strict';
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  // Hybrid theme switch: dark is the default; remember the visitor's choice.
  const themeToggle = $('#themeToggle');
  const themeMeta = $('#themeColorMeta');
  const savedTheme = (() => {
    try { return localStorage.getItem('portfolio-theme'); } catch { return null; }
  })();
  const applyTheme = theme => {
    const light = theme === 'light';
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    themeToggle?.setAttribute('aria-pressed', String(light));
    themeToggle?.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
    const label = $('.theme-label', themeToggle || document);
    const icon = $('.theme-icon', themeToggle || document);
    if (label) label.textContent = light ? 'DARK' : 'LIGHT';
    if (icon) icon.textContent = light ? '☾' : '☼';
    themeMeta?.setAttribute('content', light ? '#f4f7fb' : '#080b12');
  };
  applyTheme(savedTheme === 'light' ? 'light' : 'dark');
  themeToggle?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    applyTheme(next);
    try { localStorage.setItem('portfolio-theme', next); } catch { /* Storage may be unavailable. */ }
  });

  // Current year in the footer.
  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();

  // Accessible mobile navigation.
  const menuToggle = $('#menuToggle');
  const navLinks = $('#navLinks');
  const closeMenu = () => {
    menuToggle?.setAttribute('aria-expanded', 'false');
    menuLinksClose();
    document.body.classList.remove('menu-open');
  };
  function menuLinksClose() { navLinks?.classList.remove('open'); }
  menuToggle?.addEventListener('click', () => {
    const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
    menuToggle.setAttribute('aria-expanded', String(!isOpen));
    navLinks?.classList.toggle('open', !isOpen);
    document.body.classList.toggle('menu-open', !isOpen);
  });
  $$('#navLinks a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
  window.addEventListener('resize', () => { if (window.innerWidth > 700) closeMenu(); });

  // Lightweight typewriter for the hero.
  const typed = $('#typedRole');
  const roles = ['Artificial Intelligence', 'Software Engineering', 'Computer Systems', 'Electrical Engineering'];
  let roleIndex = 0, charIndex = roles[0].length, deleting = false;
  if (typed && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const type = () => {
      const current = roles[roleIndex];
      typed.textContent = current.slice(0, charIndex);
      let delay = deleting ? 35 : 75;
      if (!deleting && charIndex === current.length) { deleting = true; delay = 1500; }
      else if (deleting && charIndex === 0) { deleting = false; roleIndex = (roleIndex + 1) % roles.length; delay = 350; }
      charIndex += deleting ? -1 : 1;
      window.setTimeout(type, delay);
    };
    window.setTimeout(type, 1700);
  }

  // Reveal sections as they enter the viewport.
  const revealTargets = $$('.section-heading, .about-statement, .about-copy, .principle, .expertise-card, .project-card, .project-note, .github-callout, .journey-intro, .timeline-item, .contact-card, .contact-layout > div');
  revealTargets.forEach(el => el.classList.add('reveal'));
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -35px 0px' });
    revealTargets.forEach(el => observer.observe(el));
  } else {
    revealTargets.forEach(el => el.classList.add('in-view'));
  }

  // Project category filters.
  const filterButtons = $$('.filter-btn');
  const projectCards = $$('.project-card');
  filterButtons.forEach(button => button.addEventListener('click', () => {
    const filter = button.dataset.filter;
    filterButtons.forEach(item => {
      const active = item === button;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    projectCards.forEach(card => {
      const show = filter === 'all' || card.dataset.category === filter;
      card.classList.toggle('is-hidden', !show);
    });
  }));
  filterButtons.forEach(button => button.setAttribute('aria-pressed', String(button.classList.contains('active'))));

  // Reading progress and back-to-top visibility.
  const progress = $('#scrollProgress');
  const backToTop = $('#backToTop');
  let ticking = false;
  const updateScrollUI = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const percent = max > 0 ? (window.scrollY / max) * 100 : 0;
    if (progress) progress.style.width = percent + '%';
    backToTop?.classList.toggle('visible', window.scrollY > 550);
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { window.requestAnimationFrame(updateScrollUI); ticking = true; }
  }, { passive: true });
  updateScrollUI();
  backToTop?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
})();