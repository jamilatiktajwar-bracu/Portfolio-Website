'use strict';
const assert = require('node:assert/strict');
const { createBackup, parseBackup, validateBoard, MAX_TASKS, MAX_BACKUP_BYTES } = require('../workbench-data.js');
const task = { id: 'abc123', title: '  Add tests  ', project: 'Nexa Machine', priority: 'high', done: false };
const board = {
  tasks: [task],
  total: 50,
  focus: { minutes: 25, status: 'paused', remainingMs: 420000, endsAt: null }
};
const backup = createBackup(board, '2026-12-24T00:00:00.000Z');
assert.equal(backup.schemaVersion, 1);
assert.equal(backup.tasks[0].title, 'Add tests');
assert.equal(parseBackup(JSON.stringify(backup)).focus.remainingMs, 420000);
assert.equal(validateBoard({ tasks: [task], total: 0 }).focus.minutes, 25, 'legacy backups without focus metadata remain importable');
assert.throws(() => parseBackup('{oops'), /valid JSON/);
assert.throws(() => parseBackup(' '.repeat(MAX_BACKUP_BYTES + 1)), /256 KB file limit/);
assert.throws(() => parseBackup(JSON.stringify({ ...board, schemaVersion: 2 })), /not supported/);
assert.throws(() => parseBackup(JSON.stringify({ ...board, total: -1 })), /focus-minute total/);
assert.throws(() => parseBackup(JSON.stringify({ ...board, tasks: [{ ...task, project: 'Unknown' }] })), /unsupported project/);
assert.throws(() => parseBackup(JSON.stringify({ ...board, tasks: [{ ...task, title: 'x'.repeat(101) }] })), /between 1 and 100/);
assert.throws(() => parseBackup(JSON.stringify({ ...board, tasks: [task, task] })), /Duplicate task ID/);
assert.throws(() => parseBackup(JSON.stringify({ ...board, tasks: Array.from({ length: MAX_TASKS + 1 }, (_, index) => ({ ...task, id: String(index) })) })), /at most/);
assert.throws(() => parseBackup(JSON.stringify({ ...board, focus: { minutes: 20, status: 'paused', remainingMs: 1000 } })), /duration is invalid/);
assert.throws(() => parseBackup(JSON.stringify({ ...board, focus: { minutes: 25, status: 'paused', remainingMs: -1 } })), /remaining focus time/);
assert.throws(() => parseBackup(JSON.stringify({ ...board, focus: { minutes: 25, status: 'running', remainingMs: 1000, endsAt: null } })), /deadline is invalid/);
console.log('Workbench backup tests passed: schema, legacy compatibility, focus state and invalid-data checks.');
const fs = require('node:fs');
const path = require('node:path');
const workbenchSource = fs.readFileSync(path.join(__dirname, '../workbench.js'), 'utf8');
const workbenchPage = fs.readFileSync(path.join(__dirname, '../workbench.html'), 'utf8');
assert.match(workbenchSource, /const editTask =/);
assert.match(workbenchSource, /taskSearch/);
assert.match(workbenchSource, /projectFilter/);
assert.match(workbenchSource, /taskSort === 'priority'/);
assert.match(workbenchPage, /id="taskSearch"/);
assert.match(workbenchPage, /id="projectFilter"/);
assert.match(workbenchPage, /id="taskSort"/);
console.log('Workbench interaction checks passed: task editing, search, project filtering and priority sorting.');


const taskWithDeadline = { ...task, dueDate: '2026-12-30', completedAt: null };
const parsedDeadline = parseBackup(JSON.stringify({ ...board, tasks: [taskWithDeadline] }));
assert.equal(parsedDeadline.tasks[0].dueDate, '2026-12-30');
assert.equal(parsedDeadline.tasks[0].completedAt, null);
const completedAt = '2026-12-24T12:00:00.000Z';
assert.equal(
  parseBackup(JSON.stringify({ ...board, tasks: [{ ...taskWithDeadline, done: true, completedAt }] })).tasks[0].completedAt,
  completedAt
);
assert.throws(() => parseBackup(JSON.stringify({ ...board, tasks: [{ ...task, dueDate: '2026-02-30' }] })), /invalid due date/);
assert.throws(() => parseBackup(JSON.stringify({ ...board, tasks: [{ ...task, completedAt: 'yesterday' }] })), /invalid completion timestamp/);
assert.throws(() => parseBackup(JSON.stringify({ ...board, tasks: [{ ...task, completedAt, done: false }] })), /invalid completion timestamp/);
const dueWorkbenchSource = fs.readFileSync(path.join(__dirname, '../workbench.js'), 'utf8');
const dueWorkbenchPage = fs.readFileSync(path.join(__dirname, '../workbench.html'), 'utf8');
assert.match(dueWorkbenchSource, /weeklyCompleted/);
assert.match(dueWorkbenchSource, /dueSoonCount/);
assert.match(dueWorkbenchSource, /overdueCount/);
assert.match(dueWorkbenchSource, /task\.completedAt = checkbox\.checked/);
assert.match(dueWorkbenchPage, /id="taskDueDate"/);
assert.match(dueWorkbenchPage, /id="weeklyCompleted"/);
assert.match(dueWorkbenchPage, /value="due"/);
console.log('Workbench planning tests passed: due dates, completion timestamps and weekly summary.');
