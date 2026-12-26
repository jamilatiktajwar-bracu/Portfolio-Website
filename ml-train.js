/* Trainable logistic-regression perceptron — pure vanilla JS, no libraries.
   Core math is environment-free so it can be unit-tested in Node. */
(function (root, factory) {
  'use strict';
  const core = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  root.MLTrain = core;
  if (typeof document !== 'undefined') core.init(document);
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  /* ---------- core math (points in 0..100 space, labels 0/1) ---------- */
  const sigmoid = z => 1 / (1 + Math.exp(-z));
  const norm = v => v / 50 - 1; /* 0..100 -> -1..1 */

  function predict(model, x, y) {
    return sigmoid(model.w1 * norm(x) + model.w2 * norm(y) + model.b);
  }

  /* One full-batch gradient-descent epoch. Returns {model, loss, accuracy}. */
  function trainEpoch(model, points, lr) {
    const rate = lr || 0.6;
    if (!points.length) return { model, loss: 0, accuracy: 0 };
    let g1 = 0, g2 = 0, gb = 0, loss = 0, correct = 0;
    points.forEach(p => {
      const prob = predict(model, p.x, p.y);
      const err = prob - p.label;
      g1 += err * norm(p.x); g2 += err * norm(p.y); gb += err;
      const eps = 1e-9;
      loss += -(p.label * Math.log(prob + eps) + (1 - p.label) * Math.log(1 - prob + eps));
      if ((prob >= 0.5 ? 1 : 0) === p.label) correct += 1;
    });
    const n = points.length;
    return {
      model: {
        w1: model.w1 - rate * g1 / n,
        w2: model.w2 - rate * g2 / n,
        b: model.b - rate * gb / n
      },
      loss: loss / n,
      accuracy: correct / n
    };
  }

  function accuracyOf(model, points) {
    if (!points.length) return 0;
    return points.filter(p => (predict(model, p.x, p.y) >= 0.5 ? 1 : 0) === p.label).length / points.length;
  }

  const PRESETS = {
    linear: [
      [12, 20, 0], [22, 34, 0], [30, 18, 0], [18, 48, 0], [36, 38, 0], [28, 58, 0],
      [64, 62, 1], [74, 48, 1], [82, 72, 1], [68, 84, 1], [88, 58, 1], [58, 76, 1]
    ],
    clusters: [
      [20, 25, 0], [28, 18, 0], [16, 36, 0], [32, 30, 0], [24, 42, 0], [38, 22, 0],
      [72, 70, 1], [80, 60, 1], [66, 82, 1], [86, 78, 1], [76, 88, 1], [62, 64, 1]
    ],
    xor: [
      [20, 20, 0], [30, 28, 0], [18, 32, 0], [28, 16, 0],
      [72, 74, 0], [82, 66, 0], [68, 84, 0], [84, 82, 0],
      [20, 76, 1], [30, 66, 1], [16, 86, 1], [32, 82, 1],
      [74, 22, 1], [84, 32, 1], [68, 14, 1], [82, 18, 1]
    ]
  };

  /* ---------- browser UI ---------- */
  function init(document) {
    const plot = document.getElementById('trainPlot');
    if (!plot) return;
    const svgNS = 'http://www.w3.org/2000/svg';
    const shadeLayer = document.getElementById('trainShade');
    const boundaryLayer = document.getElementById('trainBoundary');
    const pointsLayer = document.getElementById('trainPoints');
    const cursorLayer = document.getElementById('trainCursor');
    const status = document.getElementById('trainStatus');
    const readout = document.getElementById('trainReadout');
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let points = [];
    let model = { w1: 0, w2: 0, b: 0 };
    let epoch = 0;
    let addLabel = 1;
    let cursor = { x: 50, y: 50 };
    let timer = null;

    const xMap = x => 40 + x * 5.2;
    const yMap = y => 320 - y * 2.8;
    const node = (tag, attrs, parent) => {
      const el = document.createElementNS(svgNS, tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
      parent.appendChild(el);
      return el;
    };

    function drawGrid() {
      const grid = plot.querySelector('.ml-grid');
      if (!grid || grid.childElementCount) return;
      for (let n = 0; n <= 100; n += 20) {
        node('line', { x1: xMap(n), y1: 40, x2: xMap(n), y2: 320 }, grid);
        node('line', { x1: 40, y1: yMap(n), x2: 560, y2: yMap(n) }, grid);
        const tx = node('text', { x: xMap(n), y: 342, 'text-anchor': 'middle' }, grid); tx.textContent = n;
        const ty = node('text', { x: 27, y: yMap(n) + 3, 'text-anchor': 'end' }, grid); ty.textContent = n;
      }
      node('path', { d: 'M40 36V320H564', class: 'ml-axis' }, grid);
    }

    function render() {
      /* decision-region shading: coarse probability grid */
      shadeLayer.replaceChildren();
      const cols = 26, rows = 14, cw = 520 / cols, ch = 280 / rows;
      for (let i = 0; i < cols; i += 1) {
        for (let j = 0; j < rows; j += 1) {
          const px = (i + 0.5) / cols * 100, py = (1 - (j + 0.5) / rows) * 100;
          const p = predict(model, px, py);
          node('rect', {
            x: 40 + i * cw, y: 40 + j * ch, width: cw + 0.5, height: ch + 0.5,
            class: p >= 0.5 ? 'ml-shade-b' : 'ml-shade-a',
            opacity: (Math.abs(p - 0.5) * 0.55).toFixed(3)
          }, shadeLayer);
        }
      }
      /* decision boundary line w1*x + w2*y + b = 0 (normalised space) */
      boundaryLayer.replaceChildren();
      const { w1, w2, b } = model;
      if (Math.abs(w1) + Math.abs(w2) > 1e-6) {
        const pts = [];
        const push = (nx, ny) => { if (nx >= -1 && nx <= 1 && ny >= -1 && ny <= 1) pts.push([xMap((nx + 1) * 50), yMap((ny + 1) * 50)]); };
        if (Math.abs(w2) > 1e-6) { push(-1, -(w1 * -1 + b) / w2); push(1, -(w1 + b) / w2); }
        if (Math.abs(w1) > 1e-6) { push(-(w2 * -1 + b) / w1, -1); push(-(w2 + b) / w1, 1); }
        if (pts.length >= 2) node('line', { x1: pts[0][0], y1: pts[0][1], x2: pts[1][0], y2: pts[1][1], class: 'ml-boundary' }, boundaryLayer);
      }
      pointsLayer.replaceChildren();
      points.forEach(p => {
        const wrong = (predict(model, p.x, p.y) >= 0.5 ? 1 : 0) !== p.label && epoch > 0;
        node('circle', { cx: xMap(p.x), cy: yMap(p.y), r: 6, class: 'ml-point ' + (p.label ? 'ml-point-B' : 'ml-point-A') + (wrong ? ' ml-point-wrong' : '') }, pointsLayer);
      });
      cursorLayer.replaceChildren();
      node('circle', { cx: xMap(cursor.x), cy: yMap(cursor.y), r: 9, class: 'ml-train-cursor' }, cursorLayer);
      const acc = accuracyOf(model, points);
      readout.textContent = 'Epoch ' + epoch + ' · accuracy ' + Math.round(acc * 100) + '% · w1 ' +
        model.w1.toFixed(2) + ' · w2 ' + model.w2.toFixed(2) + ' · b ' + model.b.toFixed(2) +
        ' · ' + points.length + ' points';
    }

    function announce(msg) { status.textContent = msg; }

    function step(n) {
      let result = null;
      for (let i = 0; i < n; i += 1) { result = trainEpoch(model, points); model = result.model; epoch += 1; }
      render();
      if (result) announce('Epoch ' + epoch + '. Accuracy ' + Math.round(result.accuracy * 100) + '%, loss ' + result.loss.toFixed(3) + '.');
    }

    function stopTraining() {
      if (timer) { clearInterval(timer); timer = null; }
      const btn = document.getElementById('trainRun');
      if (btn) { btn.textContent = 'Train ▶'; btn.setAttribute('aria-pressed', 'false'); }
    }

    function loadPreset(name) {
      stopTraining();
      points = PRESETS[name].map(p => ({ x: p[0], y: p[1], label: p[2] }));
      model = { w1: 0, w2: 0, b: 0 }; epoch = 0;
      document.querySelectorAll('[data-preset]').forEach(btn =>
        btn.setAttribute('aria-pressed', String(btn.dataset.preset === name)));
      render();
      announce(name === 'xor'
        ? 'XOR preset loaded. Honest warning: one straight line cannot separate XOR — accuracy will stall. That is exactly why hidden layers exist.'
        : name.charAt(0).toUpperCase() + name.slice(1) + ' preset loaded with ' + points.length + ' points. Press Train and watch the boundary move.');
    }

    function addPoint(x, y) {
      points.push({ x: Math.round(x), y: Math.round(y), label: addLabel });
      render();
      announce('Added Class ' + (addLabel ? 'B' : 'A') + ' point at (' + Math.round(x) + ', ' + Math.round(y) + '). ' + points.length + ' points total. Train again to refit.');
    }

    plot.addEventListener('click', event => {
      const rect = plot.getBoundingClientRect();
      const px = (event.clientX - rect.left) * 600 / rect.width;
      const py = (event.clientY - rect.top) * 360 / rect.height;
      cursor = { x: Math.max(0, Math.min(100, (px - 40) / 5.2)), y: Math.max(0, Math.min(100, (320 - py) / 2.8)) };
      addPoint(cursor.x, cursor.y);
    });
    plot.addEventListener('keydown', event => {
      const moves = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, 2], ArrowDown: [0, -2] };
      if (moves[event.key]) {
        event.preventDefault();
        cursor = { x: Math.max(0, Math.min(100, cursor.x + moves[event.key][0])), y: Math.max(0, Math.min(100, cursor.y + moves[event.key][1])) };
        render();
        announce('Cursor at (' + cursor.x + ', ' + cursor.y + '). Press Enter to add a Class ' + (addLabel ? 'B' : 'A') + ' point.');
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault(); addPoint(cursor.x, cursor.y);
      }
    });

    document.querySelectorAll('[data-preset]').forEach(btn =>
      btn.addEventListener('click', () => loadPreset(btn.dataset.preset)));
    document.querySelectorAll('[data-add-label]').forEach(btn =>
      btn.addEventListener('click', () => {
        addLabel = Number(btn.dataset.addLabel);
        document.querySelectorAll('[data-add-label]').forEach(b =>
          b.setAttribute('aria-pressed', String(b === btn)));
        announce('New points will be Class ' + (addLabel ? 'B / mint' : 'A / amber') + '. Click the plot to add.');
      }));

    document.getElementById('trainRun').addEventListener('click', event => {
      if (timer) { stopTraining(); announce('Training paused at epoch ' + epoch + '.'); return; }
      if (!points.length) { announce('Add some points first, or load a preset.'); return; }
      if (reduced) { step(200); announce('Trained 200 epochs instantly (reduced motion). ' + status.textContent); return; }
      event.currentTarget.textContent = 'Pause ❚❚';
      event.currentTarget.setAttribute('aria-pressed', 'true');
      let remaining = 200;
      timer = setInterval(() => {
        step(2); remaining -= 2;
        if (remaining <= 0) { stopTraining(); announce('Training finished. ' + status.textContent); }
      }, 30);
    });
    document.getElementById('trainStep').addEventListener('click', () => { stopTraining(); step(1); });
    document.getElementById('trainReset').addEventListener('click', () => {
      stopTraining(); model = { w1: 0, w2: 0, b: 0 }; epoch = 0; render();
      announce('Weights reset to zero. The boundary is gone — train to rebuild it.');
    });
    document.getElementById('trainClear').addEventListener('click', () => {
      stopTraining(); points = []; model = { w1: 0, w2: 0, b: 0 }; epoch = 0; render();
      announce('Canvas cleared. Click to plant your own points, or load a preset.');
    });
    document.getElementById('trainAddForm').addEventListener('submit', event => {
      event.preventDefault();
      const x = Number(document.getElementById('trainX').value);
      const y = Number(document.getElementById('trainY').value);
      if (Number.isFinite(x) && Number.isFinite(y)) addPoint(Math.max(0, Math.min(100, x)), Math.max(0, Math.min(100, y)));
    });

    drawGrid();
    loadPreset('linear');
  }

  return { sigmoid, predict, trainEpoch, accuracyOf, PRESETS, init };
});
