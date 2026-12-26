/* Homepage-only interactions; CPU execution is delegated to the shared engine. */
(() => {
  'use strict';
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const core = window.NexaCpuCore;

  const editor = $('#homeProgramEditor');
  const runButton = $('#homeRunProgram');
  const stepButton = $('#homeStepProgram');
  const resetButton = $('#homeResetProgram');
  const status = $('#homeCpuStatus');

  if (core && editor && runButton && stepButton && resetButton) {
    const examples = {
      sum: 'LOAD A, 10\nLOAD B, 5\nADD A, B\nOUT A\nHALT',
      countdown: 'LOAD A, 3\nLOOP:\nOUT A\nSUB A, 1\nJNZ LOOP\nHALT',
      memory: 'LOAD A, 42\nSTORE A, 4\nLOAD A, 0\nREAD A, 4\nOUT A\nHALT'
    };
    const examplePicker = $('#homeProgramExample');
    const shareButton = $('#homeShareProgram');
    let compiled = null;
    let sourceSnapshot = '';
    let cpu = core.createState();

    // A shared CPU link carries only the editable assembly source in the URL fragment.
    try {
      const sharedSource = new URLSearchParams(window.location.hash.slice(1)).get('cpu');
      if (sharedSource && sharedSource.length <= 1200) editor.value = sharedSource;
    } catch {
      // Ignore malformed or unsupported shared fragments and keep the default program.
    }

    const setStatus = (message, kind = '') => {
      if (!status) return;
      status.textContent = message;
      status.dataset.state = kind;
    };

    const render = () => {
      const a = $('#homeRegisterA');
      const b = $('#homeRegisterB');
      const pc = $('#homeProgramCounter');
      const steps = $('#homeStepCount');
      const state = $('#homeCpuState');
      const output = $('#homeConsoleOutput');
      const current = $('#homeSourceLine');
      if (a) a.textContent = core.byteHex(cpu.a);
      if (b) b.textContent = core.byteHex(cpu.b);
      if (pc) pc.textContent = core.byteHex(cpu.pc);
      if (steps) steps.textContent = String(cpu.steps);
      if (state) state.textContent = cpu.halted ? 'HALTED' : cpu.steps ? 'RUNNING' : 'READY';
      if (output) output.textContent = cpu.output.length ? cpu.output.join('\n') : 'No output yet.';
      if (current) current.textContent = cpu.currentLine
        ? 'Line ' + cpu.currentLine + ' · ' + cpu.lastInstruction
        : 'No instruction executed';
      runButton.disabled = cpu.halted;
      stepButton.disabled = cpu.halted;
    };

    const assemble = () => {
      try {
        compiled = core.compileProgram(editor.value);
        sourceSnapshot = editor.value;
        cpu = core.createState();
        editor.removeAttribute('aria-invalid');
        setStatus('Assembled ' + compiled.instructions.length + ' instructions. Ready to execute.', 'success');
        render();
        return true;
      } catch (error) {
        compiled = null;
        sourceSnapshot = editor.value;
        cpu = core.createState();
        editor.setAttribute('aria-invalid', 'true');
        setStatus(error.message || 'Could not assemble this program.', 'error');
        render();
        return false;
      }
    };

    const ensureCurrentProgram = () => {
      if (!compiled || sourceSnapshot !== editor.value) return assemble();
      return true;
    };

    runButton.addEventListener('click', () => {
      if (!ensureCurrentProgram()) return;
      const result = core.run(compiled, cpu, 1000);
      render();
      if (result.halted) setStatus('Program halted after ' + cpu.steps + ' instruction(s).', 'success');
      else setStatus('Paused at the 1,000-instruction safety limit. Step or reset the program.', 'error');
    });

    stepButton.addEventListener('click', () => {
      if (!ensureCurrentProgram()) return;
      const executed = core.executeOne(compiled, cpu);
      render();
      if (!executed || cpu.halted) setStatus('Program halted after ' + cpu.steps + ' instruction(s).', 'success');
      else setStatus('Executed one instruction · ' + cpu.steps + ' total.', 'success');
    });

    resetButton.addEventListener('click', () => {
      if (!ensureCurrentProgram()) return;
      cpu = core.createState();
      render();
      setStatus('CPU reset. The program is ready at instruction 00.');
    });

    editor.addEventListener('input', () => {
      if (sourceSnapshot === editor.value) return;
      setStatus('Source changed. It will be assembled when you Run or Step.');
      runButton.disabled = false;
      stepButton.disabled = false;
    });
    editor.addEventListener('keydown', event => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        runButton.click();
      }
    });

    if (examplePicker) {
      const initialExample = Object.keys(examples).find(key => examples[key] === editor.value);
      examplePicker.value = initialExample || 'sum';
      examplePicker.addEventListener('change', () => {
        const sample = examples[examplePicker.value];
        if (!sample) return;
        editor.value = sample;
        assemble();
        editor.focus();
      });
    }

    if (shareButton) {
      shareButton.addEventListener('click', async () => {
        if (editor.value.length > 1200) {
          setStatus('This program is too long to share as a link. Keep it under 1,200 characters.', 'error');
          return;
        }
        if (!ensureCurrentProgram()) return;
        const shareUrl = new URL(window.location.href);
        shareUrl.hash = 'cpu=' + encodeURIComponent(editor.value);
        try {
          await navigator.clipboard.writeText(shareUrl.href);
          setStatus('Share link copied. It opens this exact program in the CPU demo.', 'success');
        } catch {
          setStatus('Clipboard access is unavailable here. Copy the page URL after loading your program.', 'error');
        }
      });
    }

    if (editor.value.trim()) assemble();
  }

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
