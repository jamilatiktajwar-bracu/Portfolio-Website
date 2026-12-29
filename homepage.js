/* Homepage-only interactions: spotlight, project explorer, discipline deck. */
(() => {
  'use strict';
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  // Pointer-tracking spotlight: cards glow where the cursor travels.
  // Mouse and pen only (never touch), and never under reduced motion.
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!reducedMotion.matches) {
    const spotlightSelector = '.home-lab-card, .evidence-card, .notebook-item, .discipline-node, .evidence-item';
    let spotlightFrame = 0;
    let spotlightEvent = null;
    document.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      spotlightEvent = event;
      if (spotlightFrame) return;
      spotlightFrame = window.requestAnimationFrame(() => {
        spotlightFrame = 0;
        const card = spotlightEvent.target.closest?.(spotlightSelector);
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--spot-x', ((spotlightEvent.clientX - rect.left) / rect.width * 100).toFixed(1) + '%');
        card.style.setProperty('--spot-y', ((spotlightEvent.clientY - rect.top) / rect.height * 100).toFixed(1) + '%');
      });
    }, { passive: true });
  }

  const projectTabs = $$('.project-tab');
  const projectPanels = $$('.project-panel');
  const writeExplorerSelection = (key, value) => {
    const url = new URL(window.location.href);
    if (url.searchParams.get(key) === value) return;
    url.searchParams.set(key, value);
    window.history.pushState({ portfolioExplorer: true }, '', url);
  };
  const activateProject = (tab, updateAddress = false) => {
    const key = tab.dataset.project;
    projectTabs.forEach(item => {
      const active = item === tab;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-selected', String(active));
      item.tabIndex = active ? 0 : -1;
    });
    projectPanels.forEach(panel => {
      panel.hidden = panel.dataset.projectPanel !== key;
    });
    if (updateAddress) writeExplorerSelection('project', key);
  };
  projectTabs.forEach(tab => {
    tab.addEventListener('click', () => activateProject(tab, true));
    tab.addEventListener('keydown', event => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const current = projectTabs.indexOf(tab);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? projectTabs.length - 1
        : (current + (event.key === 'ArrowRight' ? 1 : -1) + projectTabs.length) % projectTabs.length;
      projectTabs[next].focus();
      activateProject(projectTabs[next], true);
    });
  });

  const disciplineContent = {
    systems: {
      title: 'Computer systems & operating systems',
      description: 'Page faults, schedulers, IPC quotas. I build the machinery other software stands on — then test it in CI on five platforms.',
      focus: 'Nexa Machine · CPU Playground · Architecture Explorer',
      href: 'nexa-machine.html',
      label: 'Read the Nexa case study'
    },
    software: {
      title: 'Software & application engineering',
      description: 'Spring Boot backends, auth done properly, data boundaries that hold. StorySpace is the proof of shape.',
      focus: 'StorySpace · Java · Spring Boot · responsive web',
      href: 'storyspace.html',
      label: 'Read the StorySpace case study'
    },
    algorithms: {
      title: 'Algorithms & data structures',
      description: 'The fundamentals, weaponised: trace every operation, compare every approach, know the cost before you ship.',
      focus: 'Algorithms Lab · Data Structures Lab',
      href: 'algorithms.html',
      label: 'Open the algorithms lab'
    },
    intelligence: {
      title: 'Artificial intelligence & machine learning',
      description: 'My direction of travel: recommendation systems today, serious ML next. The labs show the foundations being laid in public.',
      focus: 'Machine Learning Lab · Neural Network Lab',
      href: 'ml-lab.html',
      label: 'Run the ML lab'
    },
    interface: {
      title: 'Interface design & accessibility',
      description: 'Interfaces people can actually use — including screen-reader users. Accessibility is a requirement, not a theme.',
      focus: 'MAC · GNOME · Contrast Studio',
      href: 'mac-os.html',
      label: 'Read the MAC case study'
    }
  };
  const disciplineButtons = $$('[data-discipline]');
  const disciplineTitle = $('#disciplineTitle');
  const disciplineEyebrow = $('#disciplineEyebrow');
  const disciplineDescription = $('#disciplineDescription');
  const disciplineFocus = $('#disciplineFocus');
  const disciplineLink = $('#disciplineLink');
  const activateDiscipline = (button, updateAddress = false) => {
    const item = disciplineContent[button.dataset.discipline];
    if (!item) return;
    disciplineButtons.forEach(other => {
      const active = other === button;
      other.classList.toggle('is-active', active);
      other.setAttribute('aria-pressed', String(active));
      other.tabIndex = active ? 0 : -1;
    });
    if (disciplineEyebrow) disciplineEyebrow.textContent = 'SELECTED DISCIPLINE / 0' + (disciplineButtons.indexOf(button) + 1);
    if (disciplineTitle) disciplineTitle.textContent = item.title;
    if (disciplineDescription) disciplineDescription.textContent = item.description;
    if (disciplineFocus) disciplineFocus.textContent = item.focus;
    if (disciplineLink) {
      disciplineLink.href = item.href;
      disciplineLink.textContent = item.label + ' ↗';
    }
    if (updateAddress) writeExplorerSelection('discipline', button.dataset.discipline);
  };
  disciplineButtons.forEach(button => {
    button.tabIndex = button.getAttribute('aria-pressed') === 'true' ? 0 : -1;
    button.addEventListener('click', () => activateDiscipline(button, true));
    button.addEventListener('keydown', event => {
      if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const current = disciplineButtons.indexOf(button);
      const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? disciplineButtons.length - 1
        : (current + (forward ? 1 : -1) + disciplineButtons.length) % disciplineButtons.length;
      disciplineButtons[next].focus();
      activateDiscipline(disciplineButtons[next], true);
    });
  });

  const restoreHomepageExplorers = () => {
    const params = new URLSearchParams(window.location.search);
    const project = projectTabs.find(tab => tab.dataset.project === params.get('project'));
    const discipline = disciplineButtons.find(button => button.dataset.discipline === params.get('discipline'));
    if (projectTabs.length) activateProject(project || projectTabs[0]);
    if (disciplineButtons.length) activateDiscipline(discipline || disciplineButtons[0]);
  };
  restoreHomepageExplorers();
  window.addEventListener('popstate', restoreHomepageExplorers);
})();
