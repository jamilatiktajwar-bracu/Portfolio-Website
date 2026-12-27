/* The Service Manual — deep-dive callouts + read stamps.
   Pure core is exported for Node tests; DOM wiring is guarded. */
(function () {
  'use strict';
  var CHAPTERS = ['nexa', 'storyspace', 'mac'];
  var STORAGE_KEY = 'jt-manual-read-v1';

  function sanitiseRead(value) {
    if (!Array.isArray(value)) return [];
    var seen = {};
    return value.filter(function (item) {
      if (CHAPTERS.indexOf(item) === -1 || seen[item]) return false;
      seen[item] = true;
      return true;
    });
  }

  function toggleRead(read, chapter) {
    var clean = sanitiseRead(read);
    if (CHAPTERS.indexOf(chapter) === -1) return clean;
    return clean.indexOf(chapter) === -1
      ? clean.concat(chapter)
      : clean.filter(function (item) { return item !== chapter; });
  }

  /* "nexa-3" -> "step-nexa-3"; anything malformed -> null. */
  function calloutTarget(callout) {
    var match = /^(nexa|storyspace|mac)-([1-9])$/.exec(String(callout || ''));
    return match ? 'step-' + match[1] + '-' + match[2] : null;
  }

  function readingMinutes(words) {
    var count = Math.max(0, Number(words) || 0);
    return Math.max(1, Math.ceil(count / 200));
  }

  function progressLine(read) {
    var done = sanitiseRead(read).length;
    if (done === 0) return 'No chapters stamped yet. Start with Chapter 01.';
    if (done === CHAPTERS.length) return 'Manual complete — all three chapters stamped. Torque verified.';
    return done + ' of ' + CHAPTERS.length + ' chapters stamped.';
  }

  var core = {
    CHAPTERS: CHAPTERS,
    sanitiseRead: sanitiseRead,
    toggleRead: toggleRead,
    calloutTarget: calloutTarget,
    readingMinutes: readingMinutes,
    progressLine: progressLine
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  if (typeof document === 'undefined') return;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var status = document.getElementById('manualStatus');
  var progress = document.getElementById('manualProgress');

  function loadRead() {
    try { return sanitiseRead(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')); }
    catch (error) { return []; }
  }
  function saveRead(read) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(read)); } catch (error) { /* private mode */ }
  }
  function paintRead(read) {
    CHAPTERS.forEach(function (chapter) {
      var done = read.indexOf(chapter) !== -1;
      var button = document.querySelector('[data-stamp="' + chapter + '"]');
      var stamp = document.querySelector('[data-stamp-mark="' + chapter + '"]');
      if (button) {
        button.setAttribute('aria-pressed', String(done));
        button.textContent = done ? 'Stamped ✓ — tap to clear' : 'Stamp chapter read';
      }
      if (stamp) stamp.classList.toggle('is-stamped', done);
    });
    if (progress) progress.textContent = progressLine(read);
  }
  paintRead(loadRead());

  document.querySelectorAll('[data-stamp]').forEach(function (button) {
    button.addEventListener('click', function () {
      var read = toggleRead(loadRead(), button.getAttribute('data-stamp'));
      saveRead(read);
      paintRead(read);
    });
  });

  /* Numbered diagram callouts light up their procedure step. */
  document.querySelectorAll('[data-callout]').forEach(function (button) {
    button.addEventListener('click', function () {
      var targetId = calloutTarget(button.getAttribute('data-callout'));
      var step = targetId && document.getElementById(targetId);
      if (!step) return;
      var chapter = button.closest('.man-chapter');
      chapter.querySelectorAll('[data-callout]').forEach(function (other) {
        other.setAttribute('aria-pressed', String(other === button));
      });
      chapter.querySelectorAll('.man-step').forEach(function (other) {
        other.classList.toggle('is-lit', other === step);
      });
      if (status) status.textContent = 'Callout ' + button.textContent.trim() + ' — ' + step.querySelector('b').textContent;
      step.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    });
  });

  var printButton = document.getElementById('manualPrint');
  if (printButton) printButton.addEventListener('click', function () { window.print(); });
})();
