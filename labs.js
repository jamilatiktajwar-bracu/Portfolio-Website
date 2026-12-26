/* The Observatory — lab chart filtering, visited stamps and star sync.
   Pure core is UMD so Node can unit-test it; DOM wiring is guarded. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.JtLabs = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var WINGS = ['all', 'systems', 'ai', 'algorithms', 'design', 'practice'];

  function normaliseWing(wing) {
    return WINGS.indexOf(wing) >= 0 ? wing : 'all';
  }
  function matchesLab(lab, wing, query) {
    var w = normaliseWing(wing);
    if (w !== 'all' && lab.wing !== w) return false;
    var q = String(query || '').trim().toLowerCase();
    if (!q) return true;
    var haystack = (lab.title + ' ' + lab.wing + ' ' + (lab.search || '')).toLowerCase();
    return q.split(/\s+/).every(function (term) { return haystack.indexOf(term) >= 0; });
  }
  function filterLabs(labs, wing, query) {
    return labs.filter(function (lab) { return matchesLab(lab, wing, query); });
  }
  function pickRandom(labs, random) {
    if (!labs.length) return null;
    var roll = typeof random === 'function' ? random() : Math.random();
    var index = Math.min(labs.length - 1, Math.max(0, Math.floor(roll * labs.length)));
    return labs[index];
  }
  function sanitiseVisited(value, knownIds) {
    if (!Array.isArray(value)) return [];
    var seen = {};
    return value.filter(function (id) {
      if (typeof id !== 'string' || seen[id]) return false;
      if (knownIds && knownIds.indexOf(id) < 0) return false;
      seen[id] = true;
      return true;
    });
  }

  var api = {
    WINGS: WINGS,
    normaliseWing: normaliseWing,
    matchesLab: matchesLab,
    filterLabs: filterLabs,
    pickRandom: pickRandom,
    sanitiseVisited: sanitiseVisited
  };

  if (typeof document === 'undefined') return api;

  var STORAGE_KEY = 'jt-labs-visited-v1';
  var controls = document.getElementById('obsControls');
  var cards = Array.prototype.slice.call(document.querySelectorAll('.obs-card[data-lab]'));
  if (!controls || !cards.length) return api;
  var search = document.getElementById('obsSearch');
  var count = document.getElementById('obsCount');
  var empty = document.getElementById('obsEmpty');
  var wingButtons = Array.prototype.slice.call(controls.querySelectorAll('.obs-wing[data-wing]'));
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var labs = cards.map(function (card) {
    return {
      id: card.getAttribute('data-lab'),
      wing: card.getAttribute('data-wing'),
      title: (card.querySelector('.obs-card-title') || {}).textContent || '',
      search: card.getAttribute('data-search') || '',
      card: card
    };
  });
  var knownIds = labs.map(function (lab) { return lab.id; });

  function readVisited() {
    try { return sanitiseVisited(JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]'), knownIds); }
    catch (error) { return []; }
  }
  function writeVisited(visited) {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(visited)); } catch (error) { /* private mode */ }
  }
  var visited = readVisited();

  function paintVisited() {
    labs.forEach(function (lab) {
      var stamp = lab.card.querySelector('.obs-visited');
      if (stamp) stamp.hidden = visited.indexOf(lab.id) < 0;
    });
    var label = document.getElementById('obsProgressLabel');
    var fill = document.getElementById('obsProgressFill');
    if (label) label.textContent = visited.length + ' of ' + labs.length + ' visited' + (visited.length === labs.length ? ' — full chart ✦' : '');
    if (fill) fill.style.width = Math.round((visited.length / labs.length) * 100) + '%';
  }

  var state = { wing: 'all', query: '' };
  try {
    var params = new URLSearchParams(window.location.search);
    state.wing = normaliseWing(params.get('wing') || 'all');
    state.query = (params.get('q') || '').slice(0, 60);
  } catch (error) { /* older browser: defaults stand */ }
  if (search && state.query) search.value = state.query;

  function visibleLabs() { return filterLabs(labs, state.wing, state.query); }

  function apply(updateUrl) {
    var visible = visibleLabs();
    var visibleIds = visible.map(function (lab) { return lab.id; });
    labs.forEach(function (lab) { lab.card.hidden = visibleIds.indexOf(lab.id) < 0; });
    document.querySelectorAll('.obs-star[data-star]').forEach(function (star) {
      star.style.opacity = visibleIds.indexOf(star.getAttribute('data-star')) < 0 ? '.18' : '';
    });
    wingButtons.forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.getAttribute('data-wing') === state.wing));
    });
    if (count) {
      count.textContent = visible.length === labs.length
        ? 'Showing all ' + labs.length + ' instruments.'
        : 'Showing ' + visible.length + ' of ' + labs.length + ' instruments.';
    }
    if (empty) empty.hidden = visible.length > 0;
    if (updateUrl && window.history && window.history.replaceState) {
      try {
        var url = new URL(window.location.href);
        if (state.wing === 'all') url.searchParams.delete('wing'); else url.searchParams.set('wing', state.wing);
        if (state.query) url.searchParams.set('q', state.query); else url.searchParams.delete('q');
        window.history.replaceState(null, '', url);
      } catch (error) { /* shareable state is a bonus, never a blocker */ }
    }
  }

  wingButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      state.wing = normaliseWing(button.getAttribute('data-wing'));
      apply(true);
    });
  });
  if (search) search.addEventListener('input', function () {
    state.query = search.value.slice(0, 60);
    apply(true);
  });
  var clear = document.getElementById('obsClear');
  if (clear) clear.addEventListener('click', function () {
    state.wing = 'all'; state.query = '';
    if (search) search.value = '';
    apply(true);
    if (search) search.focus();
  });
  var random = document.getElementById('obsRandom');
  if (random) random.addEventListener('click', function () {
    var pick = pickRandom(visibleLabs());
    if (pick) window.location.href = pick.card.getAttribute('href');
  });
  var reset = document.getElementById('obsReset');
  if (reset) reset.addEventListener('click', function () {
    visited = [];
    writeVisited(visited);
    paintVisited();
  });

  cards.forEach(function (card) {
    card.addEventListener('click', function () {
      var id = card.getAttribute('data-lab');
      if (visited.indexOf(id) < 0) {
        visited.push(id);
        writeVisited(visited);
        paintVisited();
      }
    });
  });

  /* Star <-> card sync: hovering or focusing one lights the other. */
  function light(id, on) {
    var star = document.querySelector('.obs-star[data-star="' + id + '"]');
    var card = document.getElementById('lab-' + id);
    if (star) star.classList.toggle('is-lit', on);
    if (card) card.classList.toggle('is-lit', on);
  }
  document.querySelectorAll('.obs-star[data-star]').forEach(function (star) {
    var id = star.getAttribute('data-star');
    star.addEventListener('mouseenter', function () { light(id, true); });
    star.addEventListener('mouseleave', function () { light(id, false); });
    star.addEventListener('focus', function () { light(id, true); });
    star.addEventListener('blur', function () { light(id, false); });
    star.addEventListener('click', function (event) {
      var card = document.getElementById('lab-' + id);
      if (!card) return;
      event.preventDefault();
      if (card.hidden) { state.wing = 'all'; state.query = ''; if (search) search.value = ''; apply(true); }
      card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      card.classList.add('is-flash');
      window.setTimeout(function () { card.classList.remove('is-flash'); }, reduceMotion ? 400 : 1600);
      card.focus({ preventScroll: true });
    });
  });
  cards.forEach(function (card) {
    var id = card.getAttribute('data-lab');
    card.addEventListener('mouseenter', function () { light(id, true); });
    card.addEventListener('mouseleave', function () { light(id, false); });
    card.addEventListener('focus', function () { light(id, true); });
    card.addEventListener('blur', function () { light(id, false); });
  });

  document.addEventListener('keydown', function (event) {
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
    var target = event.target;
    if (target && target.closest && target.closest('input,textarea,select,[contenteditable="true"]')) return;
    if (search) { event.preventDefault(); search.focus(); }
  });

  controls.hidden = false;
  paintVisited();
  apply(false);
  return api;
});
