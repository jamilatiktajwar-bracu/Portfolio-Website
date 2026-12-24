(() => {
  'use strict';
  const input = document.getElementById('projectSearch');
  const filters = Array.from(document.querySelectorAll('[data-project-filter]'));
  const cards = Array.from(document.querySelectorAll('[data-project-category]'));
  const count = document.getElementById('projectResultCount');
  const reset = document.getElementById('projectReset');
  const emptyState = document.getElementById('projectEmptyState');
  const saveButtons = Array.from(document.querySelectorAll('[data-project-save]'));
  const savedCount = document.getElementById('savedProjectCount');
  const saveStatus = document.getElementById('projectSaveStatus');
  const exportButton = document.getElementById('exportSavedProjects');
  const importButton = document.getElementById('openSavedProjectsImport');
  const importInput = document.getElementById('importSavedProjectsFile');
  const savedKey = 'jt-portfolio-saved-projects-v1';

  if (!input || !filters.length || !cards.length || !count || !reset || !emptyState || !savedCount || !saveStatus || !exportButton || !importButton || !importInput) return;

  const validIds = new Set(cards.map(card => card.id).filter(Boolean));
  const categories = new Set(filters.map(button => button.dataset.projectFilter));
  const readSaved = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(savedKey) || '[]');
      return new Set(Array.isArray(parsed) ? parsed.filter(id => validIds.has(id)) : []);
    } catch {
      return new Set();
    }
  };

  let saved = readSaved();
  let active = 'all';

  const setActive = category => {
    active = categories.has(category) ? category : 'all';
    filters.forEach(button => {
      const selected = button.dataset.projectFilter === active;
      button.classList.toggle('is-active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
  };

  const updateSavedControls = () => {
    saveButtons.forEach(button => {
      const id = button.dataset.projectSave;
      const isSaved = saved.has(id);
      const card = cards.find(item => item.id === id);
      const name = card?.querySelector('h3')?.textContent.trim() || 'project';
      button.textContent = isSaved ? 'Saved' : 'Save project';
      button.classList.toggle('is-saved', isSaved);
      button.setAttribute('aria-pressed', String(isSaved));
      button.setAttribute('aria-label', (isSaved ? 'Remove ' : 'Save ') + name + (isSaved ? ' from saved projects' : ' to saved projects'));
    });
    savedCount.textContent = String(saved.size);
  };

  const readUrlState = () => {
    const params = new URLSearchParams(window.location.search);
    input.value = (params.get('q') || '').slice(0, 80);
    setActive(params.get('category'));
  };

  const writeUrlState = () => {
    const url = new URL(window.location.href);
    const query = input.value.trim();
    if (query) url.searchParams.set('q', query);
    else url.searchParams.delete('q');
    if (active === 'all') url.searchParams.delete('category');
    else url.searchParams.set('category', active);
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  };

  const update = (syncUrl = true) => {
    const query = input.value.trim().toLocaleLowerCase();
    let shown = 0;
    cards.forEach(card => {
      const matchesCategory = active === 'saved'
        ? saved.has(card.id)
        : active === 'all' || card.dataset.projectCategory === active;
      const searchable = (card.dataset.projectSearch + ' ' + card.textContent).toLocaleLowerCase();
      const visible = matchesCategory && (!query || searchable.includes(query));
      card.hidden = !visible;
      if (visible) shown += 1;
    });

    if (shown === cards.length && !query && active === 'all') {
      count.textContent = 'Showing all ' + cards.length + ' projects';
    } else if (shown === 0) {
      count.textContent = 'No matching projects · 0 of ' + cards.length;
    } else {
      count.textContent = 'Showing ' + shown + ' of ' + cards.length + ' projects';
    }

    emptyState.textContent = active === 'saved' && saved.size === 0
      ? 'No saved projects yet. Use the Save project action on any card to keep it here.'
      : 'No projects match this search and category. Try another term or reset the filters above.';
    emptyState.hidden = shown !== 0;
    reset.disabled = !input.value.trim() && active === 'all';
    updateSavedControls();
    if (syncUrl) writeUrlState();
  };

  filters.forEach(button => button.addEventListener('click', () => {
    setActive(button.dataset.projectFilter);
    update();
  }));
  input.addEventListener('input', () => update());
  reset.addEventListener('click', () => {
    input.value = '';
    setActive('all');
    update();
    input.focus();
  });

  saveButtons.forEach(button => button.addEventListener('click', () => {
    const id = button.dataset.projectSave;
    if (!validIds.has(id)) return;
    const wasSaved = saved.has(id);
    if (wasSaved) saved.delete(id);
    else saved.add(id);

    let persisted = true;
    try {
      localStorage.setItem(savedKey, JSON.stringify(Array.from(saved)));
    } catch {
      persisted = false;
    }

    const card = cards.find(item => item.id === id);
    const name = card?.querySelector('h3')?.textContent.trim() || 'Project';
    saveStatus.textContent = persisted
      ? (wasSaved ? name + ' removed from saved projects.' : name + ' saved in this browser.')
      : (wasSaved ? name + ' removed for this session; browser storage is unavailable.' : name + ' saved for this session; browser storage is unavailable.');
    update();
  }));

  window.addEventListener('storage', event => {
    if (event.key !== savedKey) return;
    saved = readSaved();
    update(false);
  });
  exportButton.addEventListener('click', () => {
    try {
      const backup = {
        format: 'jamil-portfolio-saved-projects',
        version: 1,
        exportedAt: new Date().toISOString(),
        projects: Array.from(saved).sort()
      };
      const fileUrl = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
      const download = document.createElement('a');
      download.href = fileUrl;
      download.download = 'portfolio-saved-projects.json';
      document.body.append(download);
      download.click();
      download.remove();
      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
      saveStatus.textContent = 'Exported ' + saved.size + ' saved project(s) to a JSON backup.';
    } catch {
      saveStatus.textContent = 'The saved-project backup could not be created in this browser.';
    }
  });

  importButton.addEventListener('click', () => importInput.click());

  importInput.addEventListener('change', async () => {
    const selectedFile = importInput.files && importInput.files[0];
    if (!selectedFile) return;
    try {
      if (selectedFile.size > 65536) throw new Error('That backup is too large to import.');
      const backup = JSON.parse(await selectedFile.text());
      if (!backup || backup.format !== 'jamil-portfolio-saved-projects' || backup.version !== 1 || !Array.isArray(backup.projects)) {
        throw new Error('This file is not a supported saved-project backup.');
      }
      if (backup.projects.length > validIds.size || backup.projects.some(id => typeof id !== 'string' || !validIds.has(id))) {
        throw new Error('The backup contains an unknown project ID. Nothing was imported.');
      }

      const previousCount = saved.size;
      saved = new Set([...saved, ...backup.projects]);
      let persisted = true;
      try {
        localStorage.setItem(savedKey, JSON.stringify(Array.from(saved)));
      } catch {
        persisted = false;
      }
      update(false);
      const added = saved.size - previousCount;
      saveStatus.textContent = persisted
        ? (added ? 'Imported ' + added + ' new saved project(s). Existing bookmarks were kept.' : 'Backup checked. All its projects were already saved.')
        : (added ? 'Imported ' + added + ' project(s) for this session only; browser storage is unavailable.' : 'Backup checked. All its projects were already saved.');
    } catch (error) {
      saveStatus.textContent = error instanceof Error ? error.message : 'The saved-project backup could not be read.';
    } finally {
      importInput.value = '';
    }
  });


  window.addEventListener('popstate', () => {
    readUrlState();
    update(false);
  });

  document.addEventListener('keydown', event => {
    const target = event.target;
    const editing = target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
    if (event.key === '/' && !editing && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      input.focus();
    } else if (event.key === 'Escape' && document.activeElement === input && input.value) {
      input.value = '';
      update();
    }
  });

  readUrlState();
  update();
})();
