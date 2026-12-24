(() => {
  'use strict';

  const $ = selector => document.querySelector(selector);
  const STORAGE_KEY = 'jt-engineering-workbench-v1';
  const PRESETS = [15, 25, 50];
  const PROJECTS = ['General', 'Nexa Machine', 'StorySpace', 'MAC', 'Portfolio', 'Learning'];
  const PRIORITIES = ['low', 'normal', 'high'];

  let tasks = [];
  let filter = 'all';
  let searchQuery = '';
  let projectFilter = 'all';
  let taskSort = 'added';
  let minutes = 25;
  let remainingMs = minutes * 60 * 1000;
  let endsAt = null;
  let tick = null;
  let total = 0;
  let focusState = 'idle';

  const stopTick = () => {
    if (tick !== null) window.clearTimeout(tick);
    tick = null;
  };

  const remainingTime = () => focusState === 'running' && Number.isFinite(endsAt)
    ? Math.max(0, endsAt - Date.now())
    : Math.max(0, remainingMs);

  const isDateOnly = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(value + 'T00:00:00.000Z');
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  };

  const localDateKey = (date = new Date()) => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');

  const shiftDateKey = (key, amount) => {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day + amount)).toISOString().slice(0, 10);
  };

  const save = () => {
    const focus = {
      minutes,
      status: focusState,
      remainingMs: Math.ceil(remainingTime()),
      endsAt: focusState === 'running' ? endsAt : null
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, tasks, total, focus }));
    } catch {
      const status = $('#timerStatus');
      if (status) status.textContent = 'Browser storage is unavailable; changes may not persist.';
    }
  };

  const load = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (Array.isArray(saved.tasks)) {
        tasks = saved.tasks
          .filter(task => task && typeof task.title === 'string' && String(task.id ?? '').length > 0)
          .slice(0, 300)
          .map(task => ({
            id: String(task.id).slice(0, 100),
            title: task.title.trim().slice(0, 100),
            project: PROJECTS.includes(task.project) ? task.project : 'General',
            priority: PRIORITIES.includes(task.priority) ? task.priority : 'normal',
            done: Boolean(task.done),
            dueDate: isDateOnly(task.dueDate) ? task.dueDate : '',
            completedAt: task.done && typeof task.completedAt === 'string' && Number.isFinite(Date.parse(task.completedAt))
              ? new Date(task.completedAt).toISOString()
              : null
          }))
          .filter(task => task.title.length > 0);
      }
      total = Number.isFinite(Number(saved.total)) ? Math.max(0, Math.floor(Number(saved.total))) : 0;

      const focus = saved.focus && typeof saved.focus === 'object' ? saved.focus : {};
      const savedMinutes = Number(focus.minutes);
      if (PRESETS.includes(savedMinutes)) minutes = savedMinutes;
      const fullDuration = minutes * 60 * 1000;

      if (focus.status === 'running' && Number.isFinite(focus.endsAt)) {
        focusState = 'running';
        endsAt = focus.endsAt;
        remainingMs = Math.max(0, endsAt - Date.now());
      } else if (focus.status === 'paused') {
        focusState = 'paused';
        remainingMs = Math.min(fullDuration, Math.max(0, Number(focus.remainingMs) || 0));
      } else {
        focusState = 'idle';
        remainingMs = fullDuration;
      }
    } catch {
      tasks = [];
      total = 0;
      focusState = 'idle';
      remainingMs = minutes * 60 * 1000;
    }
  };

  const updateStats = () => {
    const completed = tasks.filter(task => task.done).length;
    const now = Date.now();
    const weekStart = now - 7 * 24 * 60 * 60 * 1000;
    const today = localDateKey();
    const weekEnd = shiftDateKey(today, 7);
    const completedThisWeek = tasks.filter(task =>
      task.done && task.completedAt && Date.parse(task.completedAt) >= weekStart &&
      Date.parse(task.completedAt) <= now
    ).length;
    const overdue = tasks.filter(task => !task.done && task.dueDate && task.dueDate < today).length;
    const dueSoon = tasks.filter(task =>
      !task.done && task.dueDate && task.dueDate >= today && task.dueDate <= weekEnd
    ).length;

    $('#openCount').textContent = tasks.length - completed;
    $('#doneCount').textContent = completed;
    $('#focusCount').textContent = total;
    $('#progressPercent').textContent = (tasks.length ? Math.round(completed / tasks.length * 100) : 0) + '%';
    $('#weeklyCompleted').textContent = completedThisWeek;
    $('#dueSoonCount').textContent = dueSoon;
    $('#overdueCount').textContent = overdue;
  };

  const updateTimerDisplay = () => {
    const left = remainingTime();
    const seconds = Math.ceil(left / 1000);
    const elapsed = Math.max(0, minutes * 60 * 1000 - left);
    const progress = Math.min(100, Math.max(0, elapsed / (minutes * 60 * 1000) * 100));
    const display = $('#timerDisplay');
    const progressTrack = $('#timerProgress');
    const progressFill = $('#timerProgressFill');

    display.textContent = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' +
      String(seconds % 60).padStart(2, '0');
    display.setAttribute('aria-label', Math.floor(seconds / 60) + ' minutes ' +
      (seconds % 60) + ' seconds remaining');
    progressTrack?.setAttribute('aria-valuenow', String(Math.round(progress)));
    if (progressFill) progressFill.style.width = progress + '%';
  };

  const editTask = (task, item) => {
    const form = document.createElement('form');
    const title = document.createElement('input');
    const project = document.createElement('select');
    const priority = document.createElement('select');
    const dueDate = document.createElement('input');
    const saveButton = document.createElement('button');
    const cancelButton = document.createElement('button');

    form.className = 'wb-edit-form';
    title.type = 'text';
    title.value = task.title;
    title.maxLength = 100;
    title.required = true;
    title.setAttribute('aria-label', 'Edit task title');

    const addOptions = (select, values, selected) => {
      values.forEach(value => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = value;
        option.selected = value === selected;
        select.append(option);
      });
    };
    addOptions(project, PROJECTS, task.project);
    addOptions(priority, PRIORITIES, task.priority);
    dueDate.type = 'date';
    dueDate.value = task.dueDate || '';
    dueDate.setAttribute('aria-label', 'Edit task due date');
    project.setAttribute('aria-label', 'Edit task project');
    priority.setAttribute('aria-label', 'Edit task priority');

    saveButton.type = 'submit';
    saveButton.textContent = 'Save';
    saveButton.className = 'wb-edit-save';
    cancelButton.type = 'button';
    cancelButton.textContent = 'Cancel';
    cancelButton.className = 'wb-edit-cancel';
    cancelButton.addEventListener('click', render);

    form.addEventListener('submit', event => {
      event.preventDefault();
      const nextTitle = title.value.trim();
      if (!nextTitle) {
        title.setCustomValidity('Enter a task title.');
        title.reportValidity();
        return;
      }
      task.title = nextTitle.slice(0, 100);
      task.project = project.value;
      task.priority = priority.value;
      task.dueDate = dueDate.value;
      save();
      render();
    });
    title.addEventListener('input', () => title.setCustomValidity(''));
    form.append(title, project, priority, dueDate, saveButton, cancelButton);
    item.replaceChildren(form);
    title.focus();
    title.select();
  };

  const render = () => {
    const list = $('#taskList');
    list.replaceChildren();
    const query = searchQuery.trim().toLocaleLowerCase();
    let visible = tasks.filter(task => {
      const statusMatches = filter === 'all' || (filter === 'done' ? task.done : !task.done);
      const projectMatches = projectFilter === 'all' || task.project === projectFilter;
      const searchMatches = !query || [task.title, task.project, task.priority]
        .some(value => value.toLocaleLowerCase().includes(query));
      return statusMatches && projectMatches && searchMatches;
    });
    if (taskSort === 'priority') {
      const rank = { high: 0, normal: 1, low: 2 };
      visible = visible.slice().sort((first, second) => rank[first.priority] - rank[second.priority]);
    } else if (taskSort === 'due') {
      visible = visible.slice().sort((first, second) =>
        (first.dueDate || '9999-12-31').localeCompare(second.dueDate || '9999-12-31')
      );
    }

    if (!visible.length) {
      const item = document.createElement('li');
      item.textContent = tasks.length
        ? 'No tasks match these filters. Clear the search or change the project and status filters.'
        : 'Your queue is clear. Add one next action above.';
      list.append(item);
    }

    visible.forEach(task => {
      const item = document.createElement('li');
      const checkbox = document.createElement('input');
      const content = document.createElement('div');
      const title = document.createElement('span');
      const meta = document.createElement('small');
      const edit = document.createElement('button');
      const remove = document.createElement('button');

      checkbox.type = 'checkbox';
      checkbox.checked = task.done;
      checkbox.setAttribute('aria-label', 'Toggle ' + task.title);
      checkbox.addEventListener('change', () => {
        task.done = checkbox.checked;
        task.completedAt = checkbox.checked ? new Date().toISOString() : null;
        save();
        render();
      });

      title.textContent = task.title;
      const dueLabel = task.dueDate
        ? ' · Due ' + task.dueDate + (!task.done && task.dueDate < localDateKey() ? ' · OVERDUE' : '')
        : '';
      meta.textContent = task.project + ' · ' + task.priority + ' priority' + dueLabel;
      content.append(title, meta);
      if (task.done) item.classList.add('done');

      edit.type = 'button';
      edit.textContent = 'Edit';
      edit.className = 'wb-task-edit';
      edit.setAttribute('aria-label', 'Edit ' + task.title);
      edit.addEventListener('click', () => editTask(task, item));

      remove.type = 'button';
      remove.textContent = 'Remove';
      remove.className = 'wb-task-remove';
      remove.setAttribute('aria-label', 'Remove ' + task.title);
      remove.addEventListener('click', () => {
        tasks = tasks.filter(candidate => candidate.id !== task.id);
        save();
        render();
      });

      item.append(checkbox, content, edit, remove);
      list.append(item);
    });

    updateStats();
  };

  const completeSession = () => {
    stopTick();
    focusState = 'idle';
    endsAt = null;
    remainingMs = minutes * 60 * 1000;
    total += minutes;
    save();
    updateStats();
    updateTimerDisplay();
    $('#timerStart').textContent = 'Start another session';
    $('#timerStatus').textContent =
      'Session complete. ' + minutes + ' focus minutes added. Take a short break, then note what moved forward.';
  };

  const runTick = () => {
    if (focusState !== 'running') return;
    remainingMs = remainingTime();
    updateTimerDisplay();
    if (remainingMs <= 0) {
      completeSession();
      return;
    }
    tick = window.setTimeout(runTick, 250);
  };

  const startTick = () => {
    stopTick();
    runTick();
  };

  const pauseFocus = () => {
    remainingMs = remainingTime();
    if (remainingMs <= 0) {
      completeSession();
      return;
    }
    stopTick();
    focusState = 'paused';
    endsAt = null;
    save();
    updateTimerDisplay();
    $('#timerStart').textContent = 'Resume focus';
    $('#timerStatus').textContent = 'Session paused. Your remaining time is saved in this browser.';
  };

  const startFocus = () => {
    if (remainingMs <= 0) remainingMs = minutes * 60 * 1000;
    focusState = 'running';
    endsAt = Date.now() + remainingMs;
    save();
    $('#timerStart').textContent = 'Pause focus';
    $('#timerStatus').textContent = 'Focus session running. Time stays accurate when this tab is in the background.';
    startTick();
  };

  $('#taskForm').addEventListener('submit', event => {
    event.preventDefault();
    const input = $('#taskTitle');
    const title = input.value.trim();
    if (!title) return;
    if (tasks.length >= 300) {
      $('#backupStatus').textContent = 'The board is full. Export a backup or remove tasks before adding more.';
      $('#backupStatus').dataset.state = 'error';
      return;
    }
    tasks.unshift({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      title: title.slice(0, 100),
      project: $('#taskProject').value,
      priority: $('#taskPriority').value,
      done: false,
      dueDate: $('#taskDueDate').value,
      completedAt: null
    });
    input.value = '';
    save();
    render();
    input.focus();
  });

  document.querySelectorAll('[data-filter]').forEach(button => {
    button.addEventListener('click', () => {
      filter = button.dataset.filter;
      document.querySelectorAll('[data-filter]').forEach(item =>
        item.setAttribute('aria-pressed', String(item === button))
      );
      render();
    });
  });

  $('#clearDone').addEventListener('click', () => {
    tasks = tasks.filter(task => !task.done);
    save();
    render();
  });

  $('#taskSearch').addEventListener('input', event => {
    searchQuery = event.target.value;
    render();
  });
  $('#projectFilter').addEventListener('change', event => {
    projectFilter = event.target.value;
    render();
  });
  $('#taskSort').addEventListener('change', event => {
    taskSort = event.target.value;
    render();
  });

  $('#timerStart').addEventListener('click', () => {
    if (focusState === 'running') pauseFocus();
    else startFocus();
  });

  $('#timerReset').addEventListener('click', () => {
    stopTick();
    focusState = 'idle';
    endsAt = null;
    remainingMs = minutes * 60 * 1000;
    save();
    updateTimerDisplay();
    $('#timerStart').textContent = 'Start focus';
    $('#timerStatus').textContent = 'Timer reset. Choose a task and begin when you are ready.';
  });

  document.querySelectorAll('[data-minutes]').forEach(button => {
    button.addEventListener('click', () => {
      const nextMinutes = Number(button.dataset.minutes);
      if (!PRESETS.includes(nextMinutes)) return;
      stopTick();
      minutes = nextMinutes;
      focusState = 'idle';
      endsAt = null;
      remainingMs = minutes * 60 * 1000;
      document.querySelectorAll('[data-minutes]').forEach(item =>
        item.setAttribute('aria-pressed', String(item === button))
      );
      save();
      updateTimerDisplay();
      $('#timerStart').textContent = 'Start focus';
      $('#timerStatus').textContent = minutes + '-minute session ready.';
    });
  });

  $('#exportTasks').addEventListener('click', () => {
    try {
      const backup = window.WorkbenchData.createBackup({
        tasks,
        total,
        focus: {
          minutes,
          status: focusState,
          remainingMs: Math.ceil(remainingTime()),
          endsAt: focusState === 'running' ? endsAt : null
        }
      });
      const link = document.createElement('a');
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json'
      }));
      link.href = url;
      link.download = 'engineering-workbench-backup.json';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      $('#backupStatus').textContent = 'Backup exported. Keep the JSON file somewhere safe.';
      $('#backupStatus').dataset.state = 'success';
    } catch {
      $('#backupStatus').textContent = 'The backup could not be created. Check the board data and try again.';
      $('#backupStatus').dataset.state = 'error';
    }
  });

  const importButton = $('#importTasks');
  const importFile = $('#importFile');

  importButton.addEventListener('click', () => importFile.click());
  importFile.addEventListener('change', async () => {
    const file = importFile.files && importFile.files[0];
    if (!file) return;
    importFile.value = '';

    if (file.size > 262144) {
      $('#backupStatus').textContent = 'That backup is too large. Choose a JSON file smaller than 256 KB.';
      $('#backupStatus').dataset.state = 'error';
      return;
    }

    try {
      const parsed = window.WorkbenchData.parseBackup(await file.text());
      if (!window.confirm('Replace this browser’s current tasks and focus session with the backup?')) return;

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          schemaVersion: 1,
          tasks: parsed.tasks,
          total: parsed.total,
          focus: parsed.focus
        }));
      } catch {
        $('#backupStatus').textContent = 'The backup could not be restored because browser storage is unavailable.';
        $('#backupStatus').dataset.state = 'error';
        return;
      }

      stopTick();
      tasks = parsed.tasks;
      total = parsed.total;
      minutes = parsed.focus.minutes;
      focusState = parsed.focus.status;
      remainingMs = parsed.focus.remainingMs;
      endsAt = parsed.focus.endsAt;

      document.querySelectorAll('[data-minutes]').forEach(button => {
        button.setAttribute('aria-pressed', String(Number(button.dataset.minutes) === minutes));
      });
      render();
      updateTimerDisplay();

      if (focusState === 'running') {
        if (remainingTime() <= 0) {
          completeSession();
        } else {
          $('#timerStart').textContent = 'Pause focus';
          $('#timerStatus').textContent = 'Restored running focus session from backup.';
          startTick();
        }
      } else if (focusState === 'paused') {
        $('#timerStart').textContent = 'Resume focus';
        $('#timerStatus').textContent = 'Restored paused focus session from backup.';
      } else {
        $('#timerStart').textContent = 'Start focus';
        $('#timerStatus').textContent = 'Workbench backup restored.';
      }

      save();
      $('#backupStatus').textContent = 'Backup restored: ' + tasks.length + ' task(s) and ' + total + ' focus minute(s).';
      $('#backupStatus').dataset.state = 'success';
    } catch (error) {
      $('#backupStatus').textContent = error instanceof Error ? error.message : 'The backup could not be read.';
      $('#backupStatus').dataset.state = 'error';
    }
  });

  $('#resetBoard').addEventListener('click', () => {
    if (!window.confirm('Clear all tasks and focus totals saved in this browser?')) return;
    stopTick();
    tasks = [];
    total = 0;
    focusState = 'idle';
    endsAt = null;
    remainingMs = minutes * 60 * 1000;
    save();
    render();
    updateTimerDisplay();
    $('#timerStart').textContent = 'Start focus';
    $('#timerStatus').textContent = 'Local board reset.';
  });

  load();
  render();
  updateTimerDisplay();

  if (focusState === 'running') {
    if (remainingMs <= 0) {
      completeSession();
    } else {
      $('#timerStart').textContent = 'Pause focus';
      $('#timerStatus').textContent = 'Focus session restored. The countdown uses real elapsed time, even after a refresh or background tab suspension.';
      startTick();
    }
  } else if (focusState === 'paused') {
    $('#timerStart').textContent = 'Resume focus';
    $('#timerStatus').textContent = 'Paused session restored. Your remaining time is saved in this browser.';
  }

  document.addEventListener('visibilitychange', () => {
    if (focusState === 'running') {
      remainingMs = remainingTime();
      updateTimerDisplay();
      if (tick === null) startTick();
    }
  });
  window.addEventListener('pagehide', save);
})();
