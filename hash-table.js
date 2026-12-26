/* Hash table lab: separate chaining, load factor, resize + rehash.
   UMD core so the table math is unit-testable in Node; DOM wiring only in browsers. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HashTableLab = api;
  if (typeof document !== 'undefined') api.init();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LOAD_THRESHOLD = 0.75;
  var START_CAPACITY = 8;
  var MAX_KEY_LENGTH = 24;

  /* Polynomial rolling hash: h = h * 31 + code, kept unsigned 32-bit.
     Same family Java's String.hashCode uses — small, fast, good spread. */
  function hashKey(key) {
    var h = 0;
    for (var i = 0; i < key.length; i += 1) {
      h = ((h * 31) + key.charCodeAt(i)) >>> 0;
    }
    return h;
  }

  function bucketIndex(key, capacity) {
    return hashKey(key) % capacity;
  }

  function createTable(capacity) {
    var cap = capacity || START_CAPACITY;
    var buckets = [];
    for (var i = 0; i < cap; i += 1) buckets.push([]);
    return { buckets: buckets, capacity: cap, size: 0, collisions: 0, resizes: 0 };
  }

  function findInBucket(table, key) {
    var index = bucketIndex(key, table.capacity);
    var chain = table.buckets[index];
    for (var i = 0; i < chain.length; i += 1) {
      if (chain[i] === key) return { index: index, position: i, probes: i + 1, found: true };
    }
    return { index: index, position: -1, probes: chain.length, found: false };
  }

  function loadFactor(table) {
    return table.size / table.capacity;
  }

  function longestChain(table) {
    var longest = 0;
    table.buckets.forEach(function (chain) { if (chain.length > longest) longest = chain.length; });
    return longest;
  }

  /* Rehash every key into a table of double capacity. Returns the moves so the
     UI can animate them; order is bucket order, then chain order. */
  function resize(table) {
    var oldBuckets = table.buckets;
    var oldCapacity = table.capacity;
    var next = createTable(oldCapacity * 2);
    next.size = table.size;
    next.collisions = table.collisions;
    next.resizes = table.resizes + 1;
    var moves = [];
    oldBuckets.forEach(function (chain, from) {
      chain.forEach(function (key) {
        var to = bucketIndex(key, next.capacity);
        if (next.buckets[to].length > 0) next.collisions += 1;
        next.buckets[to].push(key);
        moves.push({ key: key, from: from, to: to });
      });
    });
    return { table: next, moves: moves, oldCapacity: oldCapacity };
  }

  /* Insert returns an event describing exactly what happened, including a
     resize when the load factor crosses the threshold after inserting. */
  function insert(table, key) {
    var found = findInBucket(table, key);
    if (found.found) {
      return { table: table, inserted: false, duplicate: true, index: found.index, position: found.position, collision: false, resized: null };
    }
    var collision = table.buckets[found.index].length > 0;
    table.buckets[found.index].push(key);
    table.size += 1;
    if (collision) table.collisions += 1;
    var event = {
      table: table, inserted: true, duplicate: false,
      index: found.index, position: table.buckets[found.index].length - 1,
      collision: collision, resized: null
    };
    if (loadFactor(table) > LOAD_THRESHOLD) {
      var grown = resize(table);
      event.table = grown.table;
      event.resized = { moves: grown.moves, oldCapacity: grown.oldCapacity, newCapacity: grown.table.capacity };
      var landed = findInBucket(grown.table, key);
      event.index = landed.index;
      event.position = landed.position;
    }
    return event;
  }

  function search(table, key) {
    var result = findInBucket(table, key);
    result.hash = hashKey(key);
    return result;
  }

  function remove(table, key) {
    var found = findInBucket(table, key);
    if (!found.found) return { removed: false, index: found.index, probes: found.probes };
    table.buckets[found.index].splice(found.position, 1);
    table.size -= 1;
    return { removed: true, index: found.index, position: found.position, probes: found.probes };
  }

  var PRESETS = {
    courses: ['CSE110', 'CSE111', 'MAT120', 'PHY112', 'STA201', 'CSE220'],
    systems: ['kernel', 'paging', 'cache', 'socket', 'thread', 'mutex', 'vector'],
    collisions: []
  };

  /* Engineer a collision preset honestly: scan short keys and keep the first
     five that land in the same bucket at the starting capacity. */
  (function buildCollisionPreset() {
    var byBucket = {};
    var letters = 'abcdefghijklmnopqrstuvwxyz';
    for (var a = 0; a < 26 && PRESETS.collisions.length < 5; a += 1) {
      for (var b = 0; b < 26; b += 1) {
        var key = letters[a] + letters[b];
        var index = bucketIndex(key, START_CAPACITY);
        byBucket[index] = byBucket[index] || [];
        byBucket[index].push(key);
        if (byBucket[index].length >= 5) { PRESETS.collisions = byBucket[index].slice(0, 5); break; }
      }
    }
  })();

  /* ---------------- Browser UI ---------------- */
  function init() {
    var form = document.getElementById('hashForm');
    if (!form) return;
    var input = document.getElementById('hashKeyInput');
    var bucketsEl = document.getElementById('hashBuckets');
    var statusEl = document.getElementById('hashStatus');
    var formulaEl = document.getElementById('hashFormula');
    var sizeEl = document.getElementById('hashSize');
    var capacityEl = document.getElementById('hashCapacity');
    var loadEl = document.getElementById('hashLoad');
    var loadBarEl = document.getElementById('hashLoadBar');
    var collisionsEl = document.getElementById('hashCollisions');
    var chainEl = document.getElementById('hashLongestChain');
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var table = createTable();
    var highlight = null; /* {index, key, kind} */
    var busy = false;

    function say(message) { statusEl.textContent = message; }

    function render() {
      bucketsEl.replaceChildren();
      table.buckets.forEach(function (chain, index) {
        var row = document.createElement('li');
        row.className = 'hash-bucket' + (highlight && highlight.index === index ? ' is-' + highlight.kind : '');
        var label = document.createElement('span');
        label.className = 'hash-bucket-index';
        label.textContent = String(index).padStart(2, '0');
        row.appendChild(label);
        var track = document.createElement('span');
        track.className = 'hash-chain';
        if (!chain.length) {
          var empty = document.createElement('span');
          empty.className = 'hash-empty';
          empty.textContent = 'empty';
          track.appendChild(empty);
        }
        chain.forEach(function (key, position) {
          if (position > 0) {
            var arrow = document.createElement('span');
            arrow.className = 'hash-arrow';
            arrow.setAttribute('aria-hidden', 'true');
            arrow.textContent = '→';
            track.appendChild(arrow);
          }
          var node = document.createElement('span');
          node.className = 'hash-node' + (highlight && highlight.index === index && highlight.key === key ? ' is-' + highlight.kind : '');
          node.textContent = key;
          track.appendChild(node);
        });
        row.appendChild(track);
        bucketsEl.appendChild(row);
      });
      sizeEl.textContent = String(table.size);
      capacityEl.textContent = String(table.capacity);
      var load = loadFactor(table);
      loadEl.textContent = load.toFixed(2);
      loadBarEl.style.width = Math.min(100, load * 100) + '%';
      loadBarEl.classList.toggle('is-hot', load > LOAD_THRESHOLD);
      collisionsEl.textContent = String(table.collisions);
      chainEl.textContent = String(longestChain(table));
      bucketsEl.setAttribute('aria-label',
        'Hash table with ' + table.capacity + ' buckets holding ' + table.size +
        ' keys. Load factor ' + load.toFixed(2) + ', ' + table.collisions +
        ' collisions so far, longest chain ' + longestChain(table) + '.');
    }

    function showFormula(key) {
      var hash = hashKey(key);
      var index = hash % table.capacity;
      formulaEl.textContent = 'hash("' + key + '") = ' + hash + '  →  ' + hash + ' mod ' + table.capacity + ' = bucket ' + index;
      return index;
    }

    function readKey() {
      var key = input.value.trim().slice(0, MAX_KEY_LENGTH);
      if (!key) { say('Type a key first — a word, a course code, anything short.'); input.focus(); return null; }
      return key;
    }

    function animateResize(event, key, done) {
      /* Flash each destination bucket in move order, then settle. */
      var moves = event.resized.moves;
      var step = 0;
      busy = true;
      say('Load factor crossed ' + LOAD_THRESHOLD + '. Resizing ' + event.resized.oldCapacity +
        ' → ' + event.resized.newCapacity + ' buckets and rehashing ' + moves.length + ' keys…');
      function tick() {
        if (step >= moves.length) {
          busy = false;
          highlight = { index: event.index, key: key, kind: 'found' };
          render();
          done();
          return;
        }
        highlight = { index: moves[step].to, key: moves[step].key, kind: 'moved' };
        render();
        step += 1;
        window.setTimeout(tick, 160);
      }
      tick();
    }

    function doInsert(key) {
      if (busy) return;
      var before = table.capacity;
      var event = insert(table, key);
      table = event.table;
      showFormula(key);
      if (event.duplicate) {
        highlight = { index: event.index, key: key, kind: 'found' };
        render();
        say('"' + key + '" is already in bucket ' + event.index + ' — a set stores each key once, so nothing changed.');
        return;
      }
      if (event.resized && !reducedMotion) {
        render();
        animateResize(event, key, function () {
          say('Inserted "' + key + '". The table resized ' + before + ' → ' + table.capacity +
            ' buckets; every key was rehashed. Load factor is now ' + loadFactor(table).toFixed(2) + '.');
        });
        return;
      }
      highlight = { index: event.index, key: key, kind: 'found' };
      render();
      say('Inserted "' + key + '" into bucket ' + event.index +
        (event.collision ? ' — collision: the bucket was occupied, so it chained onto the list.' : ' — empty bucket, no collision.') +
        (event.resized ? ' Load factor crossed ' + LOAD_THRESHOLD + ', so the table resized to ' + table.capacity + ' buckets and rehashed every key.' : ''));
    }

    function doSearch(key) {
      if (busy) return;
      var result = search(table, key);
      showFormula(key);
      highlight = { index: result.index, key: result.found ? key : null, kind: result.found ? 'found' : 'miss' };
      render();
      say(result.found
        ? 'Found "' + key + '" in bucket ' + result.index + ' after ' + result.probes + (result.probes === 1 ? ' comparison.' : ' comparisons down the chain.')
        : '"' + key + '" is not in the table. Bucket ' + result.index + ' was checked (' + result.probes + ' comparisons) — the hash sent us straight there, no scanning.');
    }

    function doDelete(key) {
      if (busy) return;
      var result = remove(table, key);
      showFormula(key);
      highlight = { index: result.index, key: null, kind: result.removed ? 'found' : 'miss' };
      render();
      say(result.removed
        ? 'Deleted "' + key + '" from bucket ' + result.index + '. The chain closed ranks; capacity stays ' + table.capacity + ' (tables shrink rarely, grow eagerly).'
        : '"' + key + '" was not in bucket ' + result.index + ', so nothing was deleted.');
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var key = readKey();
      if (key) { doInsert(key); input.select(); }
    });
    document.getElementById('hashSearch').addEventListener('click', function () {
      var key = readKey(); if (key) doSearch(key);
    });
    document.getElementById('hashDelete').addEventListener('click', function () {
      var key = readKey(); if (key) doDelete(key);
    });
    document.getElementById('hashClear').addEventListener('click', function () {
      if (busy) return;
      table = createTable();
      highlight = null;
      formulaEl.textContent = 'hash(key) = h·31 + code, per character  →  bucket = hash mod capacity';
      render();
      say('Table cleared. Back to ' + START_CAPACITY + ' empty buckets.');
      input.focus();
    });

    document.querySelectorAll('[data-hash-preset]').forEach(function (button) {
      button.addEventListener('click', function () {
        if (busy) return;
        var keys = PRESETS[button.getAttribute('data-hash-preset')] || [];
        table = createTable();
        highlight = null;
        var last = null;
        keys.forEach(function (key) { last = insert(table, key); table = last.table; });
        if (keys.length) showFormula(keys[keys.length - 1]);
        render();
        var name = button.getAttribute('data-hash-preset');
        say(name === 'collisions'
          ? 'Collision hunt loaded: ' + keys.join(', ') + ' all hash into the same bucket at capacity ' + START_CAPACITY + '. One long chain — search now costs O(chain), which is exactly what a bad hash or a tiny table buys you.'
          : 'Preset loaded: ' + keys.length + ' keys across ' + table.capacity + ' buckets, ' + table.collisions + ' collisions. Insert a few more and watch the load factor force a resize.');
        input.focus();
      });
    });

    render();
  }

  return {
    hashKey: hashKey,
    bucketIndex: bucketIndex,
    createTable: createTable,
    insert: insert,
    search: search,
    remove: remove,
    loadFactor: loadFactor,
    longestChain: longestChain,
    PRESETS: PRESETS,
    LOAD_THRESHOLD: LOAD_THRESHOLD,
    START_CAPACITY: START_CAPACITY,
    init: init
  };
});
