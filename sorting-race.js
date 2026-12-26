/* Sorting race — two algorithms, same array, synchronized steps.
   Pure vanilla JS; trace builders are environment-free for Node unit tests. */
(function (root, factory) {
  'use strict';
  const core = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  root.SortingRace = core;
  if (typeof document !== 'undefined') core.init(document);
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const ALGORITHMS = {
    bubble:    { name: 'Bubble sort',    best: 'O(n)',       average: 'O(n²)',      worst: 'O(n²)',      space: 'O(1)',     stable: 'Yes' },
    insertion: { name: 'Insertion sort', best: 'O(n)',       average: 'O(n²)',      worst: 'O(n²)',      space: 'O(1)',     stable: 'Yes' },
    selection: { name: 'Selection sort', best: 'O(n²)',      average: 'O(n²)',      worst: 'O(n²)',      space: 'O(1)',     stable: 'No' },
    merge:     { name: 'Merge sort',     best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)', space: 'O(n)',     stable: 'Yes' },
    quick:     { name: 'Quick sort',     best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n²)',      space: 'O(log n)', stable: 'No' }
  };

  /* Build a full step trace. Each step: {array, active, done, comparisons, writes}.
     `writes` counts array assignments (a swap = 2). Counters are cumulative. */
  function buildTrace(kind, input) {
    const a = input.slice();
    const n = a.length;
    const steps = [];
    let comparisons = 0;
    let writes = 0;
    const done = new Set();
    const push = active => steps.push({
      array: a.slice(),
      active: (active || []).slice(),
      done: Array.from(done).sort((x, y) => x - y),
      comparisons,
      writes
    });
    const swap = (i, j) => {
      if (i === j) return;
      const t = a[i]; a[i] = a[j]; a[j] = t;
      writes += 2;
    };

    push([]);
    if (kind === 'bubble') {
      for (let end = n - 1; end > 0; end -= 1) {
        let swapped = false;
        for (let i = 0; i < end; i += 1) {
          comparisons += 1;
          push([i, i + 1]);
          if (a[i] > a[i + 1]) { swap(i, i + 1); swapped = true; push([i, i + 1]); }
        }
        done.add(end);
        push([end]);
        if (!swapped) break;
      }
    } else if (kind === 'insertion') {
      for (let i = 1; i < n; i += 1) {
        const value = a[i];
        let j = i - 1;
        push([i]);
        while (j >= 0) {
          comparisons += 1;
          push([j, j + 1]);
          if (a[j] <= value) break;
          a[j + 1] = a[j];
          writes += 1;
          push([j, j + 1]);
          j -= 1;
        }
        a[j + 1] = value;
        writes += 1;
        push([j + 1]);
      }
    } else if (kind === 'selection') {
      for (let i = 0; i < n - 1; i += 1) {
        let min = i;
        for (let j = i + 1; j < n; j += 1) {
          comparisons += 1;
          push([min, j]);
          if (a[j] < a[min]) min = j;
        }
        if (min !== i) { swap(i, min); push([i, min]); }
        done.add(i);
        push([i]);
      }
    } else if (kind === 'merge') {
      const merge = (lo, mid, hi) => {
        const left = a.slice(lo, mid + 1);
        const right = a.slice(mid + 1, hi + 1);
        let i = 0, j = 0, k = lo;
        while (i < left.length && j < right.length) {
          comparisons += 1;
          push([lo + i, mid + 1 + j]);
          if (left[i] <= right[j]) { a[k] = left[i]; i += 1; }
          else { a[k] = right[j]; j += 1; }
          writes += 1;
          push([k]);
          k += 1;
        }
        while (i < left.length) { a[k] = left[i]; i += 1; writes += 1; push([k]); k += 1; }
        while (j < right.length) { a[k] = right[j]; j += 1; writes += 1; push([k]); k += 1; }
      };
      const sort = (lo, hi) => {
        if (lo >= hi) return;
        const mid = Math.floor((lo + hi) / 2);
        sort(lo, mid);
        sort(mid + 1, hi);
        merge(lo, mid, hi);
      };
      sort(0, n - 1);
    } else if (kind === 'quick') {
      const partition = (lo, hi) => {
        const pivot = a[hi];
        let i = lo;
        push([hi]);
        for (let j = lo; j < hi; j += 1) {
          comparisons += 1;
          push([j, hi]);
          if (a[j] <= pivot) {
            if (i !== j) { swap(i, j); push([i, j]); }
            i += 1;
          }
        }
        if (i !== hi) { swap(i, hi); push([i, hi]); }
        done.add(i);
        push([i]);
        return i;
      };
      const sort = (lo, hi) => {
        if (lo > hi) return;
        if (lo === hi) { done.add(lo); return; }
        const p = partition(lo, hi);
        sort(lo, p - 1);
        sort(p + 1, hi);
      };
      sort(0, n - 1);
    } else {
      throw new Error('Unknown sorting algorithm: ' + kind);
    }

    for (let i = 0; i < n; i += 1) done.add(i);
    push([]);
    const last = steps[steps.length - 1];
    return {
      kind,
      steps,
      comparisons: last.comparisons,
      writes: last.writes,
      operations: last.comparisons + last.writes,
      sorted: last.array.slice()
    };
  }

  /* Winner = fewer counted operations (comparisons + writes) on the same input. */
  function raceResult(traceA, traceB) {
    if (traceA.operations === traceB.operations) return { winner: 'tie', margin: 0 };
    const winner = traceA.operations < traceB.operations ? 'a' : 'b';
    return { winner, margin: Math.abs(traceA.operations - traceB.operations) };
  }

  function randomArray(size, rng) {
    const random = rng || Math.random;
    const values = [];
    for (let i = 0; i < size; i += 1) values.push(5 + Math.floor(random() * 91));
    return values;
  }

  /* ---------------- browser UI ---------------- */
  function init(document) {
    const byId = id => document.getElementById(id);
    const ui = {
      selectA: byId('raceSelectA'), selectB: byId('raceSelectB'),
      size: byId('raceSize'), sizeOut: byId('raceSizeOut'),
      shuffle: byId('raceShuffle'), speed: byId('raceSpeed'),
      step: byId('raceStep'), run: byId('raceRun'),
      pause: byId('racePause'), reset: byId('raceReset'),
      result: byId('raceResult'), arrayOut: byId('raceArray'),
      lanes: {
        a: { bars: byId('raceBarsA'), name: byId('raceNameA'), state: byId('raceStateA'),
             comparisons: byId('raceComparisonsA'), writes: byId('raceWritesA'),
             progress: byId('raceProgressA'), progressFill: byId('raceProgressFillA') },
        b: { bars: byId('raceBarsB'), name: byId('raceNameB'), state: byId('raceStateB'),
             comparisons: byId('raceComparisonsB'), writes: byId('raceWritesB'),
             progress: byId('raceProgressB'), progressFill: byId('raceProgressFillB') }
      }
    };
    if (!ui.selectA || !ui.selectB || !ui.lanes.a.bars || !ui.lanes.b.bars) return;

    const reducedMotion = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let input = randomArray(Number(ui.size.value) || 14);
    let traces = null;
    let index = 0;
    let timer = null;

    const maxIndex = () => Math.max(traces.a.steps.length, traces.b.steps.length) - 1;
    const stepAt = (trace, i) => trace.steps[Math.min(i, trace.steps.length - 1)];

    function renderLane(key) {
      const lane = ui.lanes[key];
      const trace = traces[key];
      const step = stepAt(trace, index);
      const finished = index >= trace.steps.length - 1;
      const max = Math.max.apply(null, input.concat([1]));
      const fragment = document.createDocumentFragment();
      step.array.forEach((value, i) => {
        const item = document.createElement('div');
        item.className = 'race-item';
        if (step.active.includes(i)) item.classList.add('is-active');
        if (finished || step.done.includes(i)) item.classList.add('is-done');
        item.setAttribute('aria-hidden', 'true');
        const bar = document.createElement('div');
        bar.className = 'race-bar';
        bar.style.setProperty('--bar-height', Math.max(6, Math.round((value / max) * 100)) + '%');
        item.append(bar);
        fragment.append(item);
      });
      lane.bars.replaceChildren(fragment);
      lane.bars.setAttribute('aria-label',
        ALGORITHMS[trace.kind].name + (finished ? ', finished. ' : ', racing. ') +
        'Values: ' + step.array.join(', '));
      lane.name.textContent = ALGORITHMS[trace.kind].name.toUpperCase();
      lane.state.textContent = finished ? 'FINISHED' : index === 0 ? 'READY' : timer !== null ? 'RACING' : 'PAUSED';
      lane.comparisons.textContent = String(step.comparisons);
      lane.writes.textContent = String(step.writes);
      const pct = trace.steps.length < 2 ? 100 :
        Math.round((Math.min(index, trace.steps.length - 1) / (trace.steps.length - 1)) * 100);
      lane.progress.setAttribute('aria-valuenow', String(pct));
      lane.progressFill.style.width = pct + '%';
    }

    function render() {
      renderLane('a');
      renderLane('b');
      const complete = index >= maxIndex();
      ui.step.disabled = complete;
      ui.run.disabled = complete || timer !== null;
      ui.pause.disabled = timer === null;
      ui.reset.disabled = index === 0 && timer === null;
      if (complete) {
        const result = raceResult(traces.a, traces.b);
        const a = ALGORITHMS[traces.a.kind].name;
        const b = ALGORITHMS[traces.b.kind].name;
        ui.result.textContent = result.winner === 'tie'
          ? 'Dead heat. ' + a + ' and ' + b + ' both used ' + traces.a.operations +
            ' counted operations on this array.'
          : (result.winner === 'a' ? a : b) + ' wins this array: ' +
            Math.min(traces.a.operations, traces.b.operations) + ' counted operations vs ' +
            Math.max(traces.a.operations, traces.b.operations) + ' — a margin of ' +
            result.margin + '. Same input, different bill.';
        ui.result.classList.add('is-success');
      } else {
        ui.result.classList.remove('is-success');
        ui.result.textContent = index === 0
          ? 'Same array, both lanes. Step or run — every tick advances both algorithms once.'
          : 'Step ' + index + ' of ' + maxIndex() + '. Counters are live; the winner is decided by total operations.';
      }
    }

    function stop() {
      if (timer !== null) window.clearInterval(timer);
      timer = null;
    }

    function rebuild(newInput) {
      stop();
      if (newInput) input = newInput;
      traces = {
        a: buildTrace(ui.selectA.value, input),
        b: buildTrace(ui.selectB.value, input)
      };
      index = 0;
      ui.arrayOut.textContent = 'Shared array (' + input.length + ' values): ' + input.join(', ');
      render();
    }

    ui.selectA.addEventListener('change', () => rebuild());
    ui.selectB.addEventListener('change', () => rebuild());
    ui.size.addEventListener('input', () => {
      ui.sizeOut.textContent = ui.size.value;
      rebuild(randomArray(Number(ui.size.value)));
    });
    ui.shuffle.addEventListener('click', () => rebuild(randomArray(Number(ui.size.value))));
    ui.step.addEventListener('click', () => {
      stop();
      if (index < maxIndex()) index += 1;
      render();
    });
    ui.run.addEventListener('click', () => {
      if (index >= maxIndex() || timer !== null) return;
      if (reducedMotion) { index = maxIndex(); render(); return; }
      const delay = Math.max(30, Number(ui.speed.value) || 140);
      timer = window.setInterval(() => {
        index += 1;
        if (index >= maxIndex()) { stop(); }
        render();
      }, delay);
      render();
    });
    ui.pause.addEventListener('click', () => { stop(); render(); });
    ui.reset.addEventListener('click', () => { stop(); index = 0; render(); });
    ui.speed.addEventListener('change', () => {
      if (timer === null) return;
      stop();
      ui.run.click();
    });

    ui.sizeOut.textContent = ui.size.value;
    rebuild();
  }

  return { ALGORITHMS, buildTrace, raceResult, randomArray, init };
});
