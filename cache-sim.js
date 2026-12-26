/* Cache hierarchy lab: L1 -> L2 -> RAM with LRU eviction and AMAT readout.
   UMD core so the cache math is unit-testable in Node; DOM wiring only in browsers.
   Toy model, stated on the page: fully-associative levels, block-granular
   addresses, fixed latencies, no prefetching, no write policy. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CacheSimLab = api;
  if (typeof document !== 'undefined') api.init();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var BLOCKS = 64;
  var LEVELS = [
    { id: 'l1', name: 'L1 cache', capacity: 4, latency: 1 },
    { id: 'l2', name: 'L2 cache', capacity: 16, latency: 10 },
    { id: 'ram', name: 'RAM', capacity: BLOCKS, latency: 100 }
  ];

  function createCache() {
    return {
      /* Each level holds block numbers, most-recently-used first. */
      l1: [],
      l2: [],
      accesses: 0,
      hits: { l1: 0, l2: 0, ram: 0 },
      evictions: { l1: 0, l2: 0 },
      totalCycles: 0,
      last: null
    };
  }

  /* Insert block at MRU position; returns the evicted block or null. */
  function touch(level, block, capacity) {
    var at = level.indexOf(block);
    if (at !== -1) level.splice(at, 1);
    level.unshift(block);
    if (level.length > capacity) return level.pop();
    return null;
  }

  function access(cache, block) {
    if (!Number.isInteger(block) || block < 0 || block >= BLOCKS) {
      throw new RangeError('block must be an integer in 0..' + (BLOCKS - 1));
    }
    cache.accesses += 1;
    var servedBy;
    var cycles;
    var evicted = { l1: null, l2: null };
    if (cache.l1.indexOf(block) !== -1) {
      servedBy = 'l1';
      cycles = LEVELS[0].latency;
      touch(cache.l1, block, LEVELS[0].capacity);
    } else if (cache.l2.indexOf(block) !== -1) {
      servedBy = 'l2';
      cycles = LEVELS[0].latency + LEVELS[1].latency;
      touch(cache.l2, block, LEVELS[1].capacity);
      evicted.l1 = touch(cache.l1, block, LEVELS[0].capacity);
    } else {
      servedBy = 'ram';
      cycles = LEVELS[0].latency + LEVELS[1].latency + LEVELS[2].latency;
      evicted.l2 = touch(cache.l2, block, LEVELS[1].capacity);
      evicted.l1 = touch(cache.l1, block, LEVELS[0].capacity);
    }
    if (evicted.l1 !== null) cache.evictions.l1 += 1;
    if (evicted.l2 !== null) cache.evictions.l2 += 1;
    cache.hits[servedBy] += 1;
    cache.totalCycles += cycles;
    cache.last = { block: block, servedBy: servedBy, cycles: cycles, evicted: evicted };
    return cache.last;
  }

  function amat(cache) {
    return cache.accesses === 0 ? 0 : cache.totalCycles / cache.accesses;
  }

  function hitRate(cache, levelId) {
    return cache.accesses === 0 ? 0 : cache.hits[levelId] / cache.accesses;
  }

  /* Deterministic preset access patterns (16 accesses each). */
  function presetSequence(name) {
    var seq = [];
    var i;
    if (name === 'sequential') {
      for (i = 0; i < 16; i += 1) seq.push(i);
    } else if (name === 'strided') {
      for (i = 0; i < 16; i += 1) seq.push((i * 4) % BLOCKS);
    } else if (name === 'random') {
      var seed = 42;
      for (i = 0; i < 16; i += 1) {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        /* High bits: an LCG's low bits cycle too neatly to look random. */
        seq.push(Math.floor(seed / 65536) % BLOCKS);
      }
    } else if (name === 'working-set') {
      var hot = [2, 5, 9];
      for (i = 0; i < 16; i += 1) seq.push(i % 5 === 4 ? 20 + i : hot[i % hot.length]);
    } else {
      throw new RangeError('unknown preset: ' + name);
    }
    return seq;
  }

  function runSequence(cache, sequence) {
    return sequence.map(function (block) { return access(cache, block); });
  }

  /* ---------------- DOM wiring (browser only) ---------------- */
  function init() {
    var rootEl = document.getElementById('cacheSim');
    if (!rootEl) return;
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    var cache = createCache();
    var timer = null;

    var els = {
      form: document.getElementById('cacheForm'),
      input: document.getElementById('cacheAddress'),
      status: document.getElementById('cacheStatus'),
      amat: document.getElementById('cacheAmat'),
      stats: document.getElementById('cacheStats'),
      sequence: document.getElementById('cacheSequence'),
      reset: document.getElementById('cacheReset'),
      levels: {
        l1: document.getElementById('cacheLevelL1'),
        l2: document.getElementById('cacheLevelL2'),
        ram: document.getElementById('cacheLevelRam')
      },
      badges: {
        l1: document.getElementById('cacheBadgeL1'),
        l2: document.getElementById('cacheBadgeL2'),
        ram: document.getElementById('cacheBadgeRam')
      }
    };

    function chip(block, state) {
      var li = document.createElement('li');
      li.className = 'cache-chip' + (state ? ' is-' + state : '');
      li.textContent = 'B' + block;
      return li;
    }

    function renderLevel(id, blocks, capacity) {
      var list = els.levels[id];
      list.textContent = '';
      for (var i = 0; i < capacity; i += 1) {
        if (i < blocks.length) {
          var state = cache.last && blocks[i] === cache.last.block ? 'fresh' : '';
          list.appendChild(chip(blocks[i], state));
        } else {
          var empty = document.createElement('li');
          empty.className = 'cache-chip is-empty';
          empty.textContent = '—';
          list.appendChild(empty);
        }
      }
    }

    function render() {
      renderLevel('l1', cache.l1, LEVELS[0].capacity);
      renderLevel('l2', cache.l2, LEVELS[1].capacity);
      var ram = els.levels.ram;
      ram.textContent = '';
      for (var b = 0; b < BLOCKS; b += 1) {
        var state = '';
        if (cache.last && b === cache.last.block) state = 'fresh';
        else if (cache.l1.indexOf(b) !== -1) state = 'in-l1';
        else if (cache.l2.indexOf(b) !== -1) state = 'in-l2';
        var cell = document.createElement('li');
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cache-cell' + (state ? ' is-' + state : '');
        btn.textContent = String(b);
        btn.setAttribute('aria-label', 'Access block ' + b);
        btn.dataset.block = String(b);
        cell.appendChild(btn);
        ram.appendChild(cell);
      }
      ['l1', 'l2', 'ram'].forEach(function (id) {
        var badge = els.badges[id];
        if (!cache.last) { badge.textContent = ''; badge.className = 'cache-badge'; return; }
        var order = ['l1', 'l2', 'ram'];
        var servedAt = order.indexOf(cache.last.servedBy);
        var at = order.indexOf(id);
        if (at < servedAt) { badge.textContent = 'MISS'; badge.className = 'cache-badge is-miss'; }
        else if (at === servedAt) { badge.textContent = id === 'ram' ? 'FETCH' : 'HIT'; badge.className = 'cache-badge is-hit'; }
        else { badge.textContent = ''; badge.className = 'cache-badge'; }
      });
      els.amat.textContent = cache.accesses === 0 ? '—' : amat(cache).toFixed(1) + ' cycles';
      els.stats.textContent =
        cache.accesses + ' accesses · L1 hits ' + cache.hits.l1 +
        ' (' + Math.round(hitRate(cache, 'l1') * 100) + '%) · L2 hits ' + cache.hits.l2 +
        ' · RAM fetches ' + cache.hits.ram +
        ' · evictions L1 ' + cache.evictions.l1 + ' / L2 ' + cache.evictions.l2 +
        ' · total ' + cache.totalCycles + ' cycles';
    }

    function describe(result) {
      var where = result.servedBy === 'ram' ? 'missed both caches, fetched from RAM'
        : 'hit in ' + result.servedBy.toUpperCase();
      var evict = '';
      if (result.evicted.l1 !== null) evict += ' L1 evicted B' + result.evicted.l1 + ' (LRU).';
      if (result.evicted.l2 !== null) evict += ' L2 evicted B' + result.evicted.l2 + ' (LRU).';
      return 'Block ' + result.block + ' ' + where + ' — ' + result.cycles +
        ' cycles. AMAT now ' + amat(cache).toFixed(1) + ' cycles.' + evict;
    }

    function doAccess(block) {
      var result = access(cache, block);
      render();
      els.status.textContent = describe(result);
      return result;
    }

    function stopTimer() {
      if (timer !== null) { window.clearInterval(timer); timer = null; }
    }

    function runPreset(name) {
      stopTimer();
      var seq = presetSequence(name);
      els.sequence.textContent = 'Sequence: ' + seq.join(' → ');
      if (reduced.matches) {
        var results = runSequence(cache, seq);
        render();
        els.status.textContent = 'Ran ' + name + ' pattern (16 accesses). Last: ' +
          describe(results[results.length - 1]);
        return;
      }
      var i = 0;
      timer = window.setInterval(function () {
        doAccess(seq[i]);
        i += 1;
        if (i >= seq.length) {
          stopTimer();
          els.status.textContent += ' Pattern complete — AMAT ' + amat(cache).toFixed(1) + ' cycles.';
        }
      }, 420);
    }

    els.form.addEventListener('submit', function (event) {
      event.preventDefault();
      stopTimer();
      var value = Number(els.input.value);
      if (!Number.isInteger(value) || value < 0 || value >= BLOCKS) {
        els.status.textContent = 'Enter a block address from 0 to ' + (BLOCKS - 1) + '.';
        els.input.focus();
        return;
      }
      els.sequence.textContent = '';
      doAccess(value);
    });

    els.levels.ram.addEventListener('click', function (event) {
      var btn = event.target.closest('button[data-block]');
      if (!btn) return;
      stopTimer();
      els.sequence.textContent = '';
      doAccess(Number(btn.dataset.block));
    });

    rootEl.querySelectorAll('[data-cache-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () { runPreset(btn.dataset.cachePreset); });
    });

    els.reset.addEventListener('click', function () {
      stopTimer();
      cache = createCache();
      els.sequence.textContent = '';
      render();
      els.status.textContent = 'Caches cleared. Every first touch now pays the full RAM latency.';
    });

    render();
  }

  return {
    BLOCKS: BLOCKS,
    LEVELS: LEVELS,
    createCache: createCache,
    access: access,
    amat: amat,
    hitRate: hitRate,
    presetSequence: presetSequence,
    runSequence: runSequence,
    init: init
  };
});
