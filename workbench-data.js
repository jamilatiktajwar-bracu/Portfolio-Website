(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WorkbenchData = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const PROJECTS = new Set(['General', 'Nexa Machine', 'StorySpace', 'MAC', 'Portfolio', 'Learning']);
  const PRIORITIES = new Set(['low', 'normal', 'high']);
  const PRESETS = new Set([15, 25, 50]);
  const MAX_TASKS = 300;
  const MAX_BACKUP_BYTES = 256 * 1024;
  const MAX_FOCUS_MINUTES = 1000000;

  function isRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function validateBoard(value) {
    if (!isRecord(value)) throw new TypeError('The backup must contain a JSON object.');
    if (value.schemaVersion !== undefined && value.schemaVersion !== 1) throw new TypeError('This backup version is not supported.');
    if (!Array.isArray(value.tasks)) throw new TypeError('The backup is missing its task list.');
    if (value.tasks.length > MAX_TASKS) throw new TypeError(`A backup can contain at most ${MAX_TASKS} tasks.`);
    if (typeof value.total !== 'number' || !Number.isSafeInteger(value.total) || value.total < 0 || value.total > MAX_FOCUS_MINUTES) {
      throw new TypeError('The focus-minute total is invalid.');
    }

    const ids = new Set();
    const tasks = value.tasks.map((task, index) => {
      if (!isRecord(task)) throw new TypeError(`Task ${index + 1} must be an object.`);
      if (typeof task.id !== 'string' || !task.id || task.id.length > 100) throw new TypeError(`Task ${index + 1} has an invalid ID.`);
      if (typeof task.title !== 'string' || !task.title.trim() || task.title.trim().length > 100) throw new TypeError(`Task ${index + 1} must have a title between 1 and 100 characters.`);
      if (typeof task.project !== 'string' || !PROJECTS.has(task.project)) throw new TypeError(`Task ${index + 1} has an unsupported project.`);
      if (typeof task.priority !== 'string' || !PRIORITIES.has(task.priority)) throw new TypeError(`Task ${index + 1} has an unsupported priority.`);
      if (typeof task.done !== 'boolean') throw new TypeError(`Task ${index + 1} has an invalid completion state.`);
      if (ids.has(task.id)) throw new TypeError(`Duplicate task ID: ${task.id}.`);
      ids.add(task.id);
      return { id: task.id, title: task.title.trim(), project: task.project, priority: task.priority, done: task.done };
    });

    const focusValue = value.focus === undefined ? {} : value.focus;
    if (!isRecord(focusValue)) throw new TypeError('The focus session data is invalid.');
    const minutes = focusValue.minutes === undefined ? 25 : focusValue.minutes;
    const status = focusValue.status === undefined ? 'idle' : focusValue.status;
    if (!PRESETS.has(minutes)) throw new TypeError('The focus session duration is invalid.');
    if (!['idle', 'paused', 'running'].includes(status)) throw new TypeError('The focus session status is invalid.');
    const fullDuration = minutes * 60 * 1000;
    const remainingMs = focusValue.remainingMs === undefined ? fullDuration : focusValue.remainingMs;
    if (!Number.isSafeInteger(remainingMs) || remainingMs < 0 || remainingMs > fullDuration) throw new TypeError('The remaining focus time is invalid.');
    const endsAt = status === 'running' ? focusValue.endsAt : null;
    if (status === 'running' && (!Number.isSafeInteger(endsAt) || endsAt < 0)) throw new TypeError('The running focus session deadline is invalid.');

    return {
      schemaVersion: 1,
      tasks,
      total: value.total,
      focus: { minutes, status, remainingMs, endsAt }
    };
  }

  function parseBackup(source) {
    if (typeof source !== 'string') throw new TypeError('The backup file must be text.');
    if (new TextEncoder().encode(source).byteLength > MAX_BACKUP_BYTES) {
      throw new TypeError('The backup exceeds the 256 KB file limit.');
    }
    let parsed;
    try { parsed = JSON.parse(source); }
    catch { throw new TypeError('The backup file is not valid JSON.'); }
    return validateBoard(parsed);
  }

  function createBackup(value, exportedAt = new Date().toISOString()) {
    return { ...validateBoard(value), exportedAt };
  }

  return Object.freeze({ createBackup, parseBackup, validateBoard, MAX_TASKS, MAX_BACKUP_BYTES });
});
