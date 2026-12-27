/* The Dispatch Tape — changelog filter, search and copy-hash.
   Pure core is exported for Node tests; DOM wiring is guarded. */
(function () {
  'use strict';
  var CATEGORIES = ['all', 'page', 'lab', 'system', 'content', 'fix'];

  function sanitiseCategory(value) {
    var clean = String(value || '').trim().toLowerCase();
    return CATEGORIES.indexOf(clean) === -1 ? 'all' : clean;
  }

  function queryTerms(query) {
    return String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  }

  /* entry: {cat, text}. Every search term must appear in the text. */
  function entryMatches(entry, category, query) {
    var cat = sanitiseCategory(category);
    if (cat !== 'all' && String(entry && entry.cat || '').toLowerCase() !== cat) return false;
    var haystack = String(entry && entry.text || '').toLowerCase();
    return queryTerms(query).every(function (term) { return haystack.indexOf(term) !== -1; });
  }

  function filterEntries(entries, category, query) {
    return (Array.isArray(entries) ? entries : []).filter(function (entry) {
      return entryMatches(entry, category, query);
    });
  }

  /* "?cat=lab&q=hash+table" -> {cat:'lab', q:'hash table'}; bogus cat -> 'all'. */
  function parseState(search) {
    var params;
    try { params = new URLSearchParams(String(search || '')); }
    catch (error) { params = new URLSearchParams(''); }
    return { cat: sanitiseCategory(params.get('cat')), q: String(params.get('q') || '').slice(0, 120) };
  }

  function stateToQuery(state) {
    var cat = sanitiseCategory(state && state.cat);
    var q = String(state && state.q || '').trim();
    var params = new URLSearchParams();
    if (cat !== 'all') params.set('cat', cat);
    if (q) params.set('q', q);
    var text = params.toString();
    return text ? '?' + text : '';
  }

  function countLine(shown, total) {
    if (shown === total) return 'Showing all ' + total + ' dispatches.';
    if (shown === 0) return 'No dispatches match. The tape is long, not lost.';
    return 'Showing ' + shown + ' of ' + total + ' dispatches.';
  }

  var core = {
    CATEGORIES: CATEGORIES,
    sanitiseCategory: sanitiseCategory,
    queryTerms: queryTerms,
    entryMatches: entryMatches,
    filterEntries: filterEntries,
    parseState: parseState,
    stateToQuery: stateToQuery,
    countLine: countLine
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  if (typeof document === 'undefined') return;

  var strips = Array.prototype.slice.call(document.querySelectorAll('.tape-strip'));
  var pills = Array.prototype.slice.call(document.querySelectorAll('.tape-pill'));
  var search = document.getElementById('tapeSearch');
  var count = document.getElementById('tapeCount');
  var empty = document.getElementById('tapeEmpty');
  var copyStatus = document.getElementById('tapeCopyStatus');
  var state = parseState(window.location.search);

  function apply(pushUrl) {
    var shown = 0;
    strips.forEach(function (strip) {
      var match = entryMatches(
        { cat: strip.getAttribute('data-cat'), text: strip.getAttribute('data-search') },
        state.cat, state.q);
      strip.hidden = !match;
      if (match) shown += 1;
    });
    pills.forEach(function (pill) {
      var active = pill.getAttribute('data-filter') === state.cat;
      pill.classList.toggle('is-active', active);
      pill.setAttribute('aria-pressed', String(active));
    });
    /* Hide a session header when every strip under it is filtered out. */
    document.querySelectorAll('.tape-session').forEach(function (session) {
      var anyVisible = Array.prototype.some.call(
        session.querySelectorAll('.tape-strip'), function (strip) { return !strip.hidden; });
      session.hidden = !anyVisible;
    });
    if (count) count.textContent = countLine(shown, strips.length);
    if (empty) empty.hidden = shown !== 0;
    if (pushUrl && window.history && window.history.replaceState) {
      window.history.replaceState(null, '', window.location.pathname + stateToQuery(state));
    }
  }

  pills.forEach(function (pill) {
    pill.addEventListener('click', function () {
      state.cat = sanitiseCategory(pill.getAttribute('data-filter'));
      apply(true);
    });
  });
  if (search) {
    search.value = state.q;
    search.addEventListener('input', function () {
      state.q = search.value.slice(0, 120);
      apply(true);
    });
  }
  document.addEventListener('keydown', function (event) {
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
    var target = event.target;
    var tag = target && target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable)) return;
    if (search) { event.preventDefault(); search.focus(); search.select(); }
  });

  document.querySelectorAll('[data-copy-sha]').forEach(function (button) {
    button.addEventListener('click', function () {
      var sha = button.getAttribute('data-copy-sha') || '';
      function done(ok) {
        if (copyStatus) {
          copyStatus.textContent = ok
            ? 'Copied ' + sha + ' — paste it into git show.'
            : 'Copy blocked by the browser. The hash is ' + sha + '.';
        }
        button.textContent = ok ? 'COPIED ✓' : 'COPY';
        window.setTimeout(function () { button.textContent = 'COPY'; }, 1800);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(sha).then(function () { done(true); }, function () { done(false); });
      } else {
        done(false);
      }
    });
  });

  apply(false);
})();
