/* Interactive personal roadmap for the Journey page. */
(() => {
  'use strict';
  const root = document.querySelector('[data-milestone-tracker]');
  if (!root) return;

  const storageKey = 'jt-portfolio-milestones-v1';
  const validStates = new Set(['planned', 'in-progress', 'verified']);
  const cards = Array.from(root.querySelectorAll('[data-milestone-card]'));
  const projectButtons = Array.from(root.querySelectorAll('[data-tracker-project]'));
  const statusFilter = root.querySelector('#trackerStatusFilter');
  const resetButton = root.querySelector('#trackerReset');
  const exportButton = root.querySelector('#trackerExport');
  const importInput = root.querySelector('#trackerImport');
  const emptyState = root.querySelector('#trackerEmpty');
  const saveStatus = root.querySelector('#trackerSaveStatus');
  const resultCount = root.querySelector('#trackerResultCount');
  const progress = root.querySelector('#trackerProgress');
  const progressText = root.querySelector('#trackerProgressText');
  const counters = {
    planned: root.querySelector('#trackerPlanned'),
    'in-progress': root.querySelector('#trackerInProgress'),
    verified: root.querySelector('#trackerVerified')
  };
  const visibleCounter = root.querySelector('#trackerVisible');
  let activeProject = 'all';
  let storageAvailable = true;

  const readSavedStates = () => {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(storageKey) || '{}');
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      return parsed;
    } catch {
      storageAvailable = false;
      return {};
    }
  };

  const savedStates = readSavedStates();
  cards.forEach((card) => {
    const state = savedStates[card.dataset.milestone];
    const select = card.querySelector('[data-milestone-state]');
    select.value = validStates.has(state) ? state : 'planned';
    card.dataset.status = select.value;
  });

  const currentStates = () => Object.fromEntries(cards.map((card) => [
    card.dataset.milestone,
    card.querySelector('[data-milestone-state]').value
  ]));

  const render = () => {
    const selectedStatus = statusFilter?.value || 'all';
    const totals = {planned: 0, 'in-progress': 0, verified: 0};
    let visible = 0;
    cards.forEach((card) => {
      const state = card.querySelector('[data-milestone-state]').value;
      card.dataset.status = state;
      totals[state] += 1;
      const matchesProject = activeProject === 'all' || card.dataset.project === activeProject;
      const matchesStatus = selectedStatus === 'all' || state === selectedStatus;
      card.hidden = !(matchesProject && matchesStatus);
      if (!card.hidden) visible += 1;
    });
    Object.entries(counters).forEach(([state, node]) => {
      if (node) node.textContent = String(totals[state]);
    });
    if (visibleCounter) visibleCounter.textContent = visible + ' / ' + cards.length;
    if (resultCount) resultCount.textContent = 'Showing ' + visible + ' of ' + cards.length + ' milestones';
    if (emptyState) emptyState.hidden = visible !== 0;
    if (progress) progress.value = totals.verified;
    if (progressText) progressText.textContent = totals.verified + ' of ' + cards.length + ' marked verified';
  
  const exportProgress = () => {
    const payload = {
      format: 'jt-portfolio-milestones',
      version: 1,
      exportedAt: new Date().toISOString(),
      milestones: currentStates()
    };
    const blob = new Blob([JSON.stringify(payload, null, 2) + '\\n'], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'portfolio-milestone-progress.json';
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (saveStatus) saveStatus.textContent = 'Progress exported as a JSON backup.';
  };

  const importProgress = async (file) => {
    if (!file) return;
    if (file.size > 65536) {
      if (saveStatus) saveStatus.textContent = 'Import rejected: the progress file is larger than 64 KB.';
      return;
    }
    try {
      const payload = JSON.parse(await file.text());
      if (!payload || payload.format !== 'jt-portfolio-milestones' || payload.version !== 1 ||
          !payload.milestones || typeof payload.milestones !== 'object' || Array.isArray(payload.milestones)) {
        throw new Error('This is not a supported portfolio progress file.');
      }
      const knownIds = new Set(cards.map((card) => card.dataset.milestone));
      const imported = payload.milestones;
      if (Object.keys(imported).some((id) => !knownIds.has(id)) ||
          Object.values(imported).some((state) => !validStates.has(state))) {
        throw new Error('The file contains unknown milestones or unsupported status values.');
      }
      cards.forEach((card) => {
        const state = imported[card.dataset.milestone];
        card.querySelector('[data-milestone-state]').value = validStates.has(state) ? state : 'planned';
      });
      persist('Progress imported and saved in this browser.');
      render();
    } catch (error) {
      if (saveStatus) saveStatus.textContent = error instanceof Error
        ? 'Import failed: ' + error.message
        : 'Import failed: the file could not be read.';
    } finally {
      if (importInput) importInput.value = '';
    }
  };

  exportButton?.addEventListener('click', exportProgress);
  importInput?.addEventListener('change', () => {
    const file = importInput.files?.[0];
    void importProgress(file);
  });

  projectButtons.forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.trackerProject === activeProject));
    });
  };

  const persist = (message) => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(currentStates()));
      storageAvailable = true;
      if (saveStatus) saveStatus.textContent = message || 'Saved in this browser. Repository files are unchanged.';
    } catch {
      storageAvailable = false;
      if (saveStatus) saveStatus.textContent = 'This browser blocked local saving; changes remain until this page is closed.';
    }
  };

  projectButtons.forEach((button) => {
    button.addEventListener('click', () => {
      activeProject = button.dataset.trackerProject || 'all';
      render();
    });
  });
  statusFilter?.addEventListener('change', render);
  cards.forEach((card) => {
    card.querySelector('[data-milestone-state]').addEventListener('change', () => {
      persist('Milestone updated and saved in this browser.');
      render();
    });
  });
  resetButton?.addEventListener('click', () => {
    cards.forEach((card) => { card.querySelector('[data-milestone-state]').value = 'planned'; });
    persist('All milestones reset to Planned and saved in this browser.');
    render();
  });

  window.addEventListener('storage', (event) => {
    if (event.key !== storageKey && event.key !== null) return;
    const updated = readSavedStates();
    cards.forEach((card) => {
      const state = updated[card.dataset.milestone];
      card.querySelector('[data-milestone-state]').value = validStates.has(state) ? state : 'planned';
    });
    if (saveStatus) saveStatus.textContent = 'Milestones refreshed from another open portfolio tab.';
    render();
  });

  if (saveStatus && !storageAvailable) {
    saveStatus.textContent = 'Local storage is unavailable; changes will last for this visit only.';
  }
  render();
})();
