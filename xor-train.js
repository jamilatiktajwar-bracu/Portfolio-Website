/* Trainable 2-H-1 neural network — real backpropagation, pure vanilla JS.
   Core math is environment-free so it can be unit-tested in Node.
   The ML Lab perceptron stalls on XOR because one straight line cannot
   separate it. This network adds a hidden layer and learns XOR by
   gradient descent — every weight on screen is the weight being trained. */
(function (root, factory) {
  'use strict';
  const core = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  root.XorTrain = core;
  if (typeof document !== 'undefined') core.init(document);
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  /* ---------- core math ---------- */
  const sigmoid = z => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));

  /* Deterministic PRNG so a given seed always trains the same network. */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const DATA = {
    xor:  [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]],
    xnor: [[0, 0, 1], [0, 1, 0], [1, 0, 0], [1, 1, 1]],
    and:  [[0, 0, 0], [0, 1, 0], [1, 0, 0], [1, 1, 1]],
    or:   [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 1]]
  };

  function createNet(hidden, seed) {
    const rand = mulberry32(seed || 7);
    const w1 = [], b1 = [], w2 = [];
    for (let h = 0; h < hidden; h += 1) {
      w1.push([(rand() * 2 - 1) * 1.4, (rand() * 2 - 1) * 1.4]);
      b1.push((rand() * 2 - 1) * 0.6);
      w2.push((rand() * 2 - 1) * 1.4);
    }
    return { hidden, w1, b1, w2, b2: (rand() * 2 - 1) * 0.6, epoch: 0 };
  }

  function forward(net, x, y) {
    const h = net.w1.map((w, i) => Math.tanh(w[0] * x + w[1] * y + net.b1[i]));
    const z = net.b2 + h.reduce((sum, v, i) => sum + v * net.w2[i], 0);
    return { h, out: sigmoid(z) };
  }

  const predict = (net, x, y) => forward(net, x, y).out;

  function evaluate(net, data) {
    let loss = 0, correct = 0;
    data.forEach(([x, y, label]) => {
      const p = predict(net, x, y);
      const eps = 1e-9;
      loss += -(label * Math.log(p + eps) + (1 - label) * Math.log(1 - p + eps));
      if ((p >= 0.5 ? 1 : 0) === label) correct += 1;
    });
    return { loss: loss / data.length, accuracy: correct / data.length };
  }

  /* One full-batch epoch of backpropagation (cross-entropy + sigmoid out,
     tanh hidden). Mutates net in place; returns post-update metrics. */
  function trainEpoch(net, data, lr) {
    const rate = lr || 0.5;
    const gw1 = net.w1.map(() => [0, 0]), gb1 = net.b1.map(() => 0);
    const gw2 = net.w2.map(() => 0);
    let gb2 = 0;
    data.forEach(([x, y, label]) => {
      const { h, out } = forward(net, x, y);
      const dOut = out - label; /* dL/dz for cross-entropy + sigmoid */
      gb2 += dOut;
      for (let i = 0; i < net.hidden; i += 1) {
        gw2[i] += dOut * h[i];
        const dHidden = dOut * net.w2[i] * (1 - h[i] * h[i]); /* tanh' */
        gw1[i][0] += dHidden * x;
        gw1[i][1] += dHidden * y;
        gb1[i] += dHidden;
      }
    });
    const n = data.length;
    for (let i = 0; i < net.hidden; i += 1) {
      net.w1[i][0] -= rate * gw1[i][0] / n;
      net.w1[i][1] -= rate * gw1[i][1] / n;
      net.b1[i] -= rate * gb1[i] / n;
      net.w2[i] -= rate * gw2[i] / n;
    }
    net.b2 -= rate * gb2 / n;
    net.epoch += 1;
    return evaluate(net, data);
  }

  /* ---------- browser UI ---------- */
  function init(doc) {
    const canvas = doc.getElementById('xorCanvas');
    if (!canvas) return;
    const $ = id => doc.getElementById(id);
    const lossCanvas = $('xorLoss'), readout = $('xorReadout'), status = $('xorStatus');
    const weightsBox = $('xorWeights'), trainBtn = $('xorTrain');
    const hiddenSelect = $('xorHidden'), lrSelect = $('xorLr');
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let problem = 'xor', seed = 7, net = createNet(4, seed);
    let history = [], timer = null;

    const cssVar = name => getComputedStyle(doc.documentElement).getPropertyValue(name).trim();

    function drawBoundary() {
      const ctx = canvas.getContext('2d');
      const size = canvas.width, cells = 44, cell = size / cells;
      const lo = -0.28, hi = 1.28, span = hi - lo;
      for (let gy = 0; gy < cells; gy += 1) {
        for (let gx = 0; gx < cells; gx += 1) {
          const x = lo + (gx + 0.5) / cells * span;
          const y = hi - (gy + 0.5) / cells * span;
          const p = predict(net, x, y);
          /* mint = class 1, amber = class 0; alpha grows with confidence */
          ctx.fillStyle = p >= 0.5
            ? 'rgba(114,197,162,' + (0.08 + (p - 0.5) * 0.85).toFixed(3) + ')'
            : 'rgba(219,166,94,' + (0.08 + (0.5 - p) * 0.85).toFixed(3) + ')';
          ctx.fillRect(gx * cell, gy * cell, cell + 1, cell + 1);
        }
      }
      const px = v => (v - lo) / span * size;
      const py = v => size - (v - lo) / span * size;
      ctx.strokeStyle = 'rgba(127,140,150,.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px(0), py(1), px(1) - px(0), py(0) - py(1));
      DATA[problem].forEach(([x, y, label]) => {
        const p = predict(net, x, y);
        const right = (p >= 0.5 ? 1 : 0) === label;
        ctx.beginPath();
        ctx.arc(px(x), py(y), 13, 0, Math.PI * 2);
        ctx.fillStyle = label ? '#72c5a2' : '#dba65e';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = right ? (cssVar('--text') || '#e8ecea') : '#e05d5d';
        ctx.stroke();
        ctx.fillStyle = '#10181d';
        ctx.font = '700 13px "DM Mono", monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(label), px(x), py(y) + 1);
      });
    }

    function drawLoss() {
      if (!lossCanvas) return;
      const ctx = lossCanvas.getContext('2d');
      const w = lossCanvas.width, hgt = lossCanvas.height;
      ctx.clearRect(0, 0, w, hgt);
      if (history.length < 2) return;
      const max = Math.max.apply(null, history.concat([0.05]));
      ctx.beginPath();
      history.forEach((v, i) => {
        const x = i / (history.length - 1) * (w - 8) + 4;
        const y = hgt - 6 - (v / max) * (hgt - 16);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = cssVar('--accent') || '#72c5a2';
      ctx.lineWidth = 2; ctx.stroke();
    }

    function renderWeights() {
      if (!weightsBox) return;
      weightsBox.replaceChildren();
      const rows = [];
      net.w1.forEach((w, i) => rows.push(['h' + (i + 1), w[0], w[1], net.b1[i], net.w2[i]]));
      const head = doc.createElement('div');
      head.className = 'xor-weight-row xor-weight-head';
      ['', 'w(x₁)', 'w(x₂)', 'bias', 'w→out'].forEach(t => {
        const s = doc.createElement('span'); s.textContent = t; head.append(s);
      });
      weightsBox.append(head);
      rows.forEach(([name, a, b, bias, out]) => {
        const row = doc.createElement('div');
        row.className = 'xor-weight-row';
        const label = doc.createElement('span');
        label.className = 'xor-weight-name'; label.textContent = name; row.append(label);
        [a, b, bias, out].forEach(v => {
          const cell = doc.createElement('span');
          cell.className = 'xor-weight-cell';
          cell.textContent = (v >= 0 ? '+' : '') + v.toFixed(2);
          const strength = Math.min(1, Math.abs(v) / 3);
          cell.style.background = v >= 0
            ? 'rgba(114,197,162,' + (strength * 0.45).toFixed(3) + ')'
            : 'rgba(219,166,94,' + (strength * 0.45).toFixed(3) + ')';
          row.append(cell);
        });
        weightsBox.append(row);
      });
    }

    function render(message) {
      const m = evaluate(net, DATA[problem]);
      drawBoundary(); drawLoss(); renderWeights();
      readout.textContent = 'Epoch ' + net.epoch + ' · loss ' + m.loss.toFixed(4) +
        ' · accuracy ' + Math.round(m.accuracy * 100) + '% · 2 → ' + net.hidden + ' → 1';
      if (message) status.textContent = message;
      return m;
    }

    function reset(newSeed, message) {
      stop();
      if (newSeed) seed += 1;
      net = createNet(Number(hiddenSelect.value), seed);
      history = [evaluate(net, DATA[problem]).loss];
      render(message || 'Fresh untrained network. Press Train and watch the boundary bend around XOR.');
    }

    function stepEpochs(count) {
      let m = null;
      for (let i = 0; i < count; i += 1) m = trainEpoch(net, DATA[problem], Number(lrSelect.value));
      history.push(m.loss);
      if (history.length > 240) history = history.filter((_, i) => i % 2 === 0);
      return m;
    }

    function stop() {
      if (timer) { cancelAnimationFrame(timer); timer = null; }
      trainBtn.textContent = 'Train with backpropagation';
      trainBtn.setAttribute('aria-pressed', 'false');
    }

    function train() {
      if (timer) { stop(); render('Paused at epoch ' + net.epoch + '. The weights above are exactly where training left them.'); return; }
      if (reduced) {
        const m = stepEpochs(3000);
        render(m.accuracy === 1
          ? 'Solved: 100% accuracy after ' + net.epoch + ' epochs. The hidden layer carved the plane the perceptron could not.'
          : 'Trained to epoch ' + net.epoch + ' — loss ' + m.loss.toFixed(4) + '. Try more hidden neurons or a new seed.');
        return;
      }
      trainBtn.textContent = 'Pause training';
      trainBtn.setAttribute('aria-pressed', 'true');
      status.textContent = 'Training… gradients flow backwards through the hidden layer every epoch.';
      const tick = () => {
        const m = stepEpochs(14);
        render();
        if (m.accuracy === 1 && m.loss < 0.02) {
          stop();
          render('Solved: 100% accuracy, loss ' + m.loss.toFixed(4) + ' after ' + net.epoch +
            ' epochs. The hidden layer carved the plane the perceptron could not.');
          return;
        }
        if (net.epoch >= 6000) {
          stop();
          render('Stopped at epoch ' + net.epoch + ' — this seed is stuck in a flat spot. Generate new weights and train again; that, too, is real neural-network life.');
          return;
        }
        timer = requestAnimationFrame(tick);
      };
      timer = requestAnimationFrame(tick);
    }

    trainBtn.addEventListener('click', train);
    $('xorStep').addEventListener('click', () => {
      stop();
      const m = stepEpochs(50);
      render('Stepped 50 epochs → epoch ' + net.epoch + ', loss ' + m.loss.toFixed(4) +
        ', accuracy ' + Math.round(m.accuracy * 100) + '%.');
    });
    $('xorReset').addEventListener('click', () => reset(true, 'New random weights (seed ' + seed + '). Train again — different seeds bend the boundary differently.'));
    hiddenSelect.addEventListener('change', () => reset(false, 'Architecture changed to 2 → ' + hiddenSelect.value + ' → 1. Two hidden neurons can already solve XOR; more bend faster.'));
    lrSelect.addEventListener('change', () => render('Learning rate set to ' + lrSelect.value + '. Too small crawls; too large can overshoot the valley.'));
    doc.querySelectorAll('[data-xor-problem]').forEach(btn => {
      btn.addEventListener('click', () => {
        doc.querySelectorAll('[data-xor-problem]').forEach(b => b.setAttribute('aria-pressed', 'false'));
        btn.setAttribute('aria-pressed', 'true');
        problem = btn.getAttribute('data-xor-problem');
        reset(false, problem.toUpperCase() + ' loaded. ' +
          (problem === 'xor' || problem === 'xnor'
            ? 'No straight line separates these four points — that is the whole point of the hidden layer.'
            : 'A straight line could solve this one; watch how easily the network agrees.'));
      });
    });

    reset(false);
  }

  return { sigmoid, mulberry32, DATA, createNet, forward, predict, evaluate, trainEpoch, init };
});
