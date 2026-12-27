/* The Specimen Cabinet — filter, search, copy and syntax tinting.
   Pure core is UMD so it is unit-testable in Node; DOM wiring only in browsers.
   Highlighting builds DOM text nodes only — specimen code is never parsed as HTML. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SpecimenCabinet = api;
  if (typeof document !== 'undefined') api.init(document);
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var WINGS = ['all', 'systems', 'ai', 'algorithms', 'craft'];
  var KEYWORDS = ['const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while',
    'new', 'typeof', 'switch', 'case', 'break', 'continue', 'throw', 'true', 'false', 'null'];

  function sanitiseWing(value) {
    return WINGS.indexOf(value) !== -1 ? value : 'all';
  }

  function specimenMatches(entry, wing, query) {
    if (sanitiseWing(wing) !== 'all' && entry.wing !== wing) return false;
    var q = String(query || '').trim().toLowerCase();
    if (!q) return true;
    return q.split(/\s+/).every(function (term) {
      return entry.search.indexOf(term) !== -1;
    });
  }

  function filterSpecimens(entries, wing, query) {
    return entries.filter(function (entry) { return specimenMatches(entry, wing, query); });
  }

  function parseState(search) {
    var params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
    return { wing: sanitiseWing(params.get('wing')), query: params.get('q') || '' };
  }

  function stateToQuery(state) {
    var params = new URLSearchParams();
    if (sanitiseWing(state.wing) !== 'all') params.set('wing', state.wing);
    if (state.query) params.set('q', state.query);
    var text = params.toString();
    return text ? '?' + text : '';
  }

  /* Tiny honest tokenizer: comments, strings, numbers, keywords, call names.
     Everything else stays plain text. Returns [{type, text}] covering the input. */
  function tokenizeCode(source) {
    var text = String(source || '');
    var tokens = [];
    var pattern = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)|\b(\d+(?:\.\d+)?(?:e[+-]?\d+)?)\b|\b([A-Za-z_$][\w$]*)\b/g;
    var last = 0;
    var match;
    while ((match = pattern.exec(text)) !== null) {
      if (match.index > last) tokens.push({ type: 'plain', text: text.slice(last, match.index) });
      var type = 'plain';
      if (match[1]) type = 'com';
      else if (match[2]) type = 'str';
      else if (match[3]) type = 'num';
      else if (match[4]) {
        if (KEYWORDS.indexOf(match[4]) !== -1) type = 'kw';
        else if (/^\s*\(/.test(text.slice(pattern.lastIndex))) type = 'fn';
      }
      tokens.push({ type: type, text: match[0] });
      last = pattern.lastIndex;
    }
    if (last < text.length) tokens.push({ type: 'plain', text: text.slice(last) });
    return tokens;
  }

  function init(doc) {
    var grid = doc.getElementById('cabGrid');
    if (!grid) return;
    var cards = Array.prototype.slice.call(grid.querySelectorAll('.cab-specimen'));
    var search = doc.getElementById('cabSearch');
    var count = doc.getElementById('cabCount');
    var empty = doc.getElementById('cabEmpty');
    var status = doc.getElementById('cabCopyStatus');
    var pills = Array.prototype.slice.call(doc.querySelectorAll('[data-wing]'));
    var entries = cards.map(function (card) {
      return {
        wing: card.getAttribute('data-wing-name'),
        search: (card.getAttribute('data-search') || '').toLowerCase(),
        card: card
      };
    });
    var state = parseState(window.location.search);
    if (search && state.query) search.value = state.query;

    /* Syntax tinting from the card's own text — verbatim in, tinted out. */
    cards.forEach(function (card) {
      var code = card.querySelector('.cab-code code');
      if (!code) return;
      var source = code.textContent;
      code.textContent = '';
      tokenizeCode(source).forEach(function (token) {
        if (token.type === 'plain') {
          code.appendChild(doc.createTextNode(token.text));
        } else {
          var span = doc.createElement('span');
          span.className = 'tok-' + token.type;
          span.textContent = token.text;
          code.appendChild(span);
        }
      });
    });

    function render() {
      var visible = filterSpecimens(entries, state.wing, state.query);
      entries.forEach(function (entry) {
        entry.card.hidden = visible.indexOf(entry) === -1;
      });
      pills.forEach(function (pill) {
        var active = pill.getAttribute('data-wing') === state.wing;
        pill.classList.toggle('is-active', active);
        pill.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      if (count) {
        count.textContent = 'SHOWING ' + visible.length + ' OF ' + entries.length + ' SPECIMENS';
      }
      if (empty) empty.hidden = visible.length !== 0;
      var query = stateToQuery(state);
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', window.location.pathname + query);
      }
    }

    pills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        state.wing = sanitiseWing(pill.getAttribute('data-wing'));
        render();
      });
    });
    if (search) {
      search.addEventListener('input', function () {
        state.query = search.value;
        render();
      });
    }
    doc.addEventListener('keydown', function (event) {
      var target = event.target;
      var typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (event.key === '/' && !typing && search) {
        event.preventDefault();
        search.focus();
      }
    });

    grid.addEventListener('click', function (event) {
      var button = event.target.closest ? event.target.closest('[data-copy-specimen]') : null;
      if (!button) return;
      var card = button.closest('.cab-specimen');
      var code = card ? card.querySelector('.cab-code code') : null;
      var label = button.getAttribute('data-copy-specimen');
      if (!code) return;
      var done = function () {
        if (status) status.textContent = 'Specimen ' + label + ' copied — verbatim, line for line.';
        button.textContent = 'COPIED ✓';
        window.setTimeout(function () { button.textContent = 'COPY SPECIMEN'; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code.textContent).then(done, function () {
          if (status) status.textContent = 'Copy blocked by the browser — select the code and copy it manually.';
        });
      } else if (status) {
        status.textContent = 'Copy unavailable here — select the code and copy it manually.';
      }
    });

    render();
  }

  return {
    WINGS: WINGS,
    sanitiseWing: sanitiseWing,
    specimenMatches: specimenMatches,
    filterSpecimens: filterSpecimens,
    parseState: parseState,
    stateToQuery: stateToQuery,
    tokenizeCode: tokenizeCode,
    init: init
  };
});
