(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const ui = {
    algorithm: byId('algorithmSelect'),
    values: byId('inputValues'),
    targetWrap: byId('searchTargetWrap'),
    target: byId('searchTarget'),
    build: byId('buildAlgorithm'),
    bars: byId('arrayBars'),
    name: byId('algorithmName'),
    state: byId('algorithmState'),
    counter: byId('stepCounter'),
    readout: byId('arrayReadout'),
    progress: byId('traceProgress'),
    progressFill: byId('traceProgressFill'),
    progressText: byId('progressText'),
    comparisons: byId('comparisonCount'),
    writes: byId('writeCount'),
    traceCount: byId('traceStepCount'),
    step: byId('stepAlgorithm'),
    run: byId('runAlgorithm'),
    pause: byId('pauseAlgorithm'),
    reset: byId('resetAlgorithm'),
    speed: byId('runSpeed'),
    status: byId('algorithmStatus'),
    tag: byId('stepTag'),
    title: byId('stepTitle'),
    description: byId('stepDescription'),
    complexity: byId('timeComplexity'),
    complexityNote: byId('complexityNote'),
    pseudocode: byId('pseudocodeBlock'),
    inspectorNote: byId('inspectorNote')
  };
  if (!ui.algorithm || !ui.values || !ui.bars || !ui.step || !ui.run) return;

  const presets = {
    mixed: [42, 17, 8, 33, 25, 61, 14, 50],
    sorted: [8, 14, 17, 25, 33, 42, 50, 61],
    reverse: [61, 50, 42, 33, 25, 17, 14, 8]
  };

  const descriptions = {
    bubble: {
      name: 'BUBBLE SORT',
      time: 'O(n²)',
      note: 'Worst case · space O(1)',
      code: 'repeat for each unsorted pass\\n  compare adjacent values\\n  swap if left > right\\n  mark the final value',
      explanation: 'Bubble sort compares neighbours and moves the larger value toward the end of the array.'
    },
    selection: {
      name: 'SELECTION SORT',
      time: 'O(n²)',
      note: 'All cases · space O(1)',
      code: 'for each position i\\n  find the smallest value\\n  swap it into position i\\n  grow the sorted prefix',
      explanation: 'Selection sort scans the remaining values to find the smallest one, then places it at the next open position.'
    },
    insertion: {
      name: 'INSERTION SORT',
      time: 'O(n²)',
      note: 'Best O(n) · space O(1)',
      code: 'for each next value\\n  hold the current value\\n  shift larger values right\\n  insert into the gap',
      explanation: 'Insertion sort grows a sorted prefix, shifting larger values to make room for the next item.'
    },
    linear: {
      name: 'LINEAR SEARCH',
      time: 'O(n)',
      note: 'Worst case · space O(1)',
      code: 'for each value from left\\n  compare with the target\\n  stop when it matches\\n  report not found at end',
      explanation: 'Linear search checks each value in order and stops as soon as it finds the target.'
    },
    binary: {
      name: 'BINARY SEARCH',
      time: 'O(log n)',
      note: 'Sorted input required · space O(1)',
      code: 'left = first index\\nright = last index\\nwhile left <= right\\n  inspect the middle value\\n  discard half the range',
      explanation: 'Binary search inspects the middle value and discards the half that cannot contain the target. The input must already be sorted.'
    }
  };

  let steps = [];
  let stepIndex = 0;
  let timer = null;

  const stopRun = () => {
    if (timer !== null) window.clearInterval(timer);
    timer = null;
  };

  const setStatus = (message, kind) => {
    ui.status.textContent = message;
    ui.status.classList.toggle('is-error', kind === 'error');
    ui.status.classList.toggle('is-success', kind === 'success');
  };

  const selectedIndices = set => Array.from(set).sort((a, b) => a - b);

  const parseValues = () => {
    const tokens = ui.values.value.trim().split(/[,\s]+/).filter(Boolean);
    if (tokens.length < 2) throw new Error('Enter at least two values to build a trace.');
    if (tokens.length > 24) throw new Error('Use 24 values or fewer so every bar stays readable.');
    const values = tokens.map(token => {
      if (!/^\d+$/.test(token)) throw new Error('Use whole numbers from 0 to 999, separated by commas or spaces.');
      const value = Number(token);
      if (!Number.isSafeInteger(value) || value < 0 || value > 999) throw new Error('Every value must be between 0 and 999.');
      return value;
    });
    return values;
  };

  const pushStep = (working, title, description, active, sorted, comparisons, writes, extra) => {
    const detail = extra || {};
    steps.push({
      array: working.slice(),
      title,
      description,
      activeIndices: (active || []).slice(),
      sortedIndices: (sorted || []).slice(),
      comparisons,
      writes,
      foundIndex: Object.prototype.hasOwnProperty.call(detail, 'foundIndex') ? detail.foundIndex : null,
      searchRange: detail.searchRange ? detail.searchRange.slice() : null,
      tag: detail.tag || 'OPERATION'
    });
  };

  const buildSortingTrace = (kind, working, comparisons, writes) => {
    const sorted = new Set();
    const n = working.length;
    const snapshot = () => selectedIndices(sorted);

    if (kind === 'bubble') {
      for (let end = n - 1; end > 0; end -= 1) {
        let swapped = false;
        for (let index = 0; index < end; index += 1) {
          comparisons += 1;
          pushStep(working, 'Compare ' + working[index] + ' and ' + working[index + 1],
            'The algorithm checks adjacent values at positions ' + index + ' and ' + (index + 1) + '.',
            [index, index + 1], snapshot(), comparisons, writes, {tag:'COMPARE'});
          if (working[index] > working[index + 1]) {
            const left = working[index];
            working[index] = working[index + 1];
            working[index + 1] = left;
            writes += 2;
            swapped = true;
            pushStep(working, 'Swap the neighbours',
              left + ' moves right because it is larger than ' + working[index] + '.',
              [index, index + 1], snapshot(), comparisons, writes, {tag:'SWAP'});
          }
        }
        sorted.add(end);
        pushStep(working, 'Lock position ' + end,
          'The largest value in this pass is now in its final position.',
          [end], snapshot(), comparisons, writes, {tag:'PASS COMPLETE'});
        if (!swapped) {
          for (let index = 0; index < end; index += 1) sorted.add(index);
          break;
        }
      }
    } else if (kind === 'selection') {
      for (let index = 0; index < n - 1; index += 1) {
        let minimum = index;
        for (let candidate = index + 1; candidate < n; candidate += 1) {
          comparisons += 1;
          pushStep(working, 'Inspect candidate ' + working[candidate],
            'Compare ' + working[candidate] + ' with the current minimum ' + working[minimum] + '.',
            [minimum, candidate], snapshot(), comparisons, writes, {tag:'FIND MINIMUM'});
          if (working[candidate] < working[minimum]) minimum = candidate;
        }
        if (minimum !== index) {
          const previous = working[index];
          working[index] = working[minimum];
          working[minimum] = previous;
          writes += 2;
          pushStep(working, 'Place the next minimum',
            working[index] + ' is moved into position ' + index + '; ' + previous + ' moves to position ' + minimum + '.',
            [index, minimum], snapshot(), comparisons, writes, {tag:'SWAP'});
        } else {
          pushStep(working, 'Keep the current position',
            working[index] + ' is already the smallest value in the remaining range.',
            [index], snapshot(), comparisons, writes, {tag:'POSITION LOCKED'});
        }
        sorted.add(index);
      }
    } else if (kind === 'insertion') {
      for (let index = 1; index < n; index += 1) {
        const value = working[index];
        let cursor = index - 1;
        pushStep(working, 'Pick up ' + value,
          'Hold the next value while the sorted prefix to its left is inspected.',
          [index], snapshot(), comparisons, writes, {tag:'PICK VALUE'});
        while (cursor >= 0) {
          comparisons += 1;
          pushStep(working, 'Compare ' + working[cursor] + ' with ' + value,
            'Check whether the value in the sorted prefix should move one position to the right.',
            [cursor, index], snapshot(), comparisons, writes, {tag:'COMPARE'});
          if (working[cursor] > value) {
            working[cursor + 1] = working[cursor];
            writes += 1;
            pushStep(working, 'Shift a larger value',
              working[cursor] + ' moves one position right to open a place for ' + value + '.',
              [cursor, cursor + 1], snapshot(), comparisons, writes, {tag:'SHIFT'});
            cursor -= 1;
          } else {
            break;
          }
        }
        working[cursor + 1] = value;
        writes += 1;
        for (let position = 0; position <= index; position += 1) sorted.add(position);
        pushStep(working, 'Insert ' + value,
          value + ' is placed at position ' + (cursor + 1) + '; the prefix is now sorted.',
          [cursor + 1], snapshot(), comparisons, writes, {tag:'INSERT'});
      }
    }

    for (let index = 0; index < n; index += 1) sorted.add(index);
    pushStep(working, 'Array sorted',
      'Every value is now in ascending order. The trace ends with the final array.',
      [], snapshot(), comparisons, writes, {tag:'COMPLETE'});
  };

  const buildSearchTrace = (kind, working, target, comparisons) => {
    const n = working.length;
    let foundIndex = null;
    if (kind === 'linear') {
      for (let index = 0; index < n; index += 1) {
        comparisons += 1;
        pushStep(working, 'Check position ' + index,
          'Compare the target ' + target + ' with the current value ' + working[index] + '.',
          [index], [], comparisons, 0, {tag:'COMPARE'});
        if (working[index] === target) {
          foundIndex = index;
          pushStep(working, 'Target found',
            target + ' matches the value at index ' + index + '. Linear search can stop here.',
            [index], [], comparisons, 0, {foundIndex, tag:'FOUND'});
          break;
        }
      }
    } else {
      let left = 0;
      let right = n - 1;
      while (left <= right) {
        const middle = Math.floor((left + right) / 2);
        const value = working[middle];
        comparisons += 1;
        pushStep(working, 'Inspect the middle value',
          'The active range is ' + left + ' to ' + right + '. Compare its middle value ' + value + ' with target ' + target + '.',
          [middle], [], comparisons, 0, {searchRange:[left, right], tag:'COMPARE'});
        if (value === target) {
          foundIndex = middle;
          pushStep(working, 'Target found',
            target + ' matches the value at index ' + middle + '. The search is complete.',
            [middle], [], comparisons, 0, {foundIndex, searchRange:[left, right], tag:'FOUND'});
          break;
        }
        if (value < target) left = middle + 1;
        else right = middle - 1;
        pushStep(working, 'Discard half the range',
          left <= right
            ? 'The remaining candidates are positions ' + left + ' through ' + right + '.'
            : 'No candidate positions remain in the array.',
          [], [], comparisons, 0, {searchRange:[left, right], tag:'NARROW RANGE'});
      }
    }
    if (foundIndex === null) {
      pushStep(working, 'Target not found',
        target + ' does not appear in this array. The search has checked every possible candidate.',
        [], [], comparisons, 0, {tag:'NOT FOUND'});
    }
  };

  const updateControlsForAlgorithm = () => {
    const kind = ui.algorithm.value;
    ui.targetWrap.hidden = kind !== 'linear' && kind !== 'binary';
    const detail = descriptions[kind] || descriptions.bubble;
    ui.name.textContent = detail.name;
    ui.complexity.textContent = detail.time;
    ui.complexityNote.textContent = detail.note;
    ui.inspectorNote.textContent = detail.explanation;
    ui.pseudocode.textContent = detail.code.replace(/\\n/g, '\n');
  };

  const render = () => {
    if (!steps.length) {
      ui.bars.replaceChildren();
      ui.bars.textContent = 'Build a trace with valid input to see the array.';
      ui.readout.textContent = 'No valid array loaded.';
      ui.title.textContent = 'Trace unavailable.';
      ui.description.textContent = 'Correct the input and build the trace again.';
      ui.comparisons.textContent = '0';
      ui.writes.textContent = '0';
      ui.traceCount.textContent = '0';
      ui.counter.textContent = 'STEP 0 / 0';
      ui.progress.setAttribute('aria-valuenow', '0');
      ui.progressFill.style.width = '0%';
      ui.progressText.textContent = '0% complete';
      ui.step.disabled = true;
      ui.run.disabled = true;
      ui.pause.disabled = true;
      ui.reset.disabled = true;
      ui.state.innerHTML = '<i></i> NEEDS INPUT';
      return;
    }

    const current = steps[stepIndex];
    const minimum = Math.min.apply(null, current.array);
    const maximum = Math.max.apply(null, current.array);
    const span = maximum - minimum || 1;
    const fragment = document.createDocumentFragment();

    current.array.forEach((value, index) => {
      const item = document.createElement('div');
      item.className = 'algorithm-array-item';
      if (current.activeIndices.includes(index)) item.classList.add('is-active');
      if (current.sortedIndices.includes(index)) item.classList.add('is-sorted');
      if (current.foundIndex === index) item.classList.add('is-found');
      if (current.searchRange && (index < current.searchRange[0] || index > current.searchRange[1])) item.classList.add('is-outside');
      item.setAttribute('aria-hidden', 'true');

      const valueLabel = document.createElement('span');
      valueLabel.textContent = String(value);
      const bar = document.createElement('div');
      bar.className = 'algorithm-bar';
      bar.style.setProperty('--bar-height', (28 + ((value - minimum) / span) * 136) + 'px');
      const indexLabel = document.createElement('small');
      indexLabel.textContent = String(index).padStart(2, '0');
      item.append(valueLabel, bar, indexLabel);
      fragment.append(item);
    });

    ui.bars.replaceChildren(fragment);
    ui.bars.setAttribute('aria-label', current.title + '. Values: ' + current.array.join(', '));
    ui.readout.textContent = 'Array: ' + current.array.join(', ');
    ui.title.textContent = current.title;
    ui.description.textContent = current.description;
    ui.tag.textContent = current.tag;
    ui.comparisons.textContent = String(current.comparisons);
    ui.writes.textContent = String(current.writes);
    ui.traceCount.textContent = String(steps.length);
    ui.counter.textContent = 'STEP ' + (stepIndex + 1) + ' / ' + steps.length;

    const percentage = steps.length < 2 ? 100 : Math.round((stepIndex / (steps.length - 1)) * 100);
    ui.progress.setAttribute('aria-valuenow', String(percentage));
    ui.progressFill.style.width = percentage + '%';
    ui.progressText.textContent = percentage + '% complete';

    const isComplete = stepIndex >= steps.length - 1;
    ui.state.innerHTML = '<i></i> ' + (timer !== null ? 'RUNNING' : isComplete ? 'COMPLETE' : stepIndex === 0 ? 'READY' : 'PAUSED');
    ui.step.disabled = isComplete;
    ui.run.disabled = isComplete || timer !== null;
    ui.pause.disabled = timer === null;
    ui.reset.disabled = stepIndex === 0 && timer === null;
  };

  const buildTrace = () => {
    stopRun();
    steps = [];
    stepIndex = 0;
    updateControlsForAlgorithm();

    let working;
    try {
      working = parseValues();
      const kind = ui.algorithm.value;
      let comparisons = 0;
      let writes = 0;
      pushStep(working, 'Initial array',
        descriptions[kind].explanation + ' The starting values are shown before any operation.',
        [], [], comparisons, writes, {tag:'START'});

      if (kind === 'linear' || kind === 'binary') {
        const target = Number(ui.target.value);
        if (!Number.isSafeInteger(target) || target < 0 || target > 999 || ui.target.value.trim() === '') {
          throw new Error('Choose a whole-number target from 0 to 999.');
        }
        if (kind === 'binary' && working.some((value, index) => index > 0 && value < working[index - 1])) {
          throw new Error('Binary search needs ascending input. Choose the Sorted preset or arrange the values from low to high.');
        }
        buildSearchTrace(kind, working, target, comparisons);
      } else {
        buildSortingTrace(kind, working, comparisons, writes);
      }

      const finalArray = steps[steps.length - 1].array;
      ui.readout.textContent = 'Array: ' + working.join(', ');
      ui.status.classList.remove('is-error');
      setStatus('Trace built · ' + steps.length + ' states. Use Step or Run to explore.', '');
      render();
    } catch (error) {
      steps = [];
      render();
      setStatus(error.message || 'Could not build this trace.', 'error');
    }
  };

  ui.build.addEventListener('click', buildTrace);
  ui.algorithm.addEventListener('change', buildTrace);
  ui.values.addEventListener('input', () => {
    stopRun();
    ui.state.innerHTML = '<i></i> INPUT CHANGED';
    setStatus('Input changed · build a new trace to apply it.', '');
  });
  ui.target.addEventListener('input', () => {
    stopRun();
    ui.state.innerHTML = '<i></i> TARGET CHANGED';
    setStatus('Search target changed · build a new trace to apply it.', '');
  });

  document.querySelectorAll('[data-preset]').forEach(button => {
    button.addEventListener('click', () => {
      const key = button.dataset.preset;
      let values = presets[key];
      if (key === 'random') values = Array.from({length:8}, () => Math.floor(Math.random() * 90) + 10);
      if (!values) return;
      ui.values.value = values.join(', ');
      document.querySelectorAll('[data-preset]').forEach(item => {
        const active = item === button;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      buildTrace();
    });
  });

  ui.step.addEventListener('click', () => {
    stopRun();
    if (stepIndex < steps.length - 1) stepIndex += 1;
    render();
    if (stepIndex >= steps.length - 1) setStatus('Trace complete · inspect the final state and counters.', 'success');
    else setStatus('Step ' + (stepIndex + 1) + ' of ' + steps.length + '.', '');
  });

  ui.run.addEventListener('click', () => {
    if (!steps.length || stepIndex >= steps.length - 1 || timer !== null) return;
    const delay = Math.max(100, Number(ui.speed.value) || 420);
    timer = window.setInterval(() => {
      if (stepIndex < steps.length - 1) stepIndex += 1;
      if (stepIndex >= steps.length - 1) {
        stopRun();
        render();
        setStatus('Trace complete · inspect the final state and counters.', 'success');
        return;
      }
      render();
    }, delay);
    render();
    setStatus('Running the trace · use Pause to stop on the current operation.', '');
  });

  ui.pause.addEventListener('click', () => {
    stopRun();
    render();
    setStatus('Paused at step ' + (stepIndex + 1) + ' of ' + steps.length + '.', '');
  });

  ui.reset.addEventListener('click', () => {
    stopRun();
    stepIndex = 0;
    render();
    setStatus('Trace reset · ready at the initial array.', '');
  });

  updateControlsForAlgorithm();
  buildTrace();
})();