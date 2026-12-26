/* Standalone CPU Playground UI backed by the same engine as the homepage. */
(() => {
  'use strict';
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const core = window.NexaCpuCore;
  const editor = $('#programEditor');
  const status = $('#programStatus');
  const sourceLine = $('#sourceLine');
  const runButton = $('#runProgram');
  const stepButton = $('#stepProgram');
  const resetButton = $('#resetProgram');
  const output = $('#consoleOutput');
  if (!core || !editor || !runButton || !stepButton || !resetButton) return;

  const examples = {
    sum: '; Add the numbers from 1 to 5\nLOAD A, 0\nLOAD B, 5\nLOOP:\nADD A, B\nSUB B, 1\nJNZ LOOP\nOUT A\nHALT',
    memory: '; Store a value, then read it back\nLOAD A, 42\nSTORE A, 0x04\nLOAD A, 0\nREAD A, 0x04\nOUT A\nHALT',
    countdown: '; Count down from 3 to 0\nLOAD A, 3\nLOOP:\nOUT A\nSUB A, 1\nJNZ LOOP\nOUT A\nHALT',
    fibonacci: '; Fibonacci: a and b live in memory\n; mem[00]=a  mem[01]=b  mem[02]=count\nLOAD A, 0\nSTORE A, 0x00\nLOAD A, 1\nSTORE A, 0x01\nLOAD A, 10\nSTORE A, 0x02\nLOOP:\nREAD A, 0x00\nOUT A\nREAD B, 0x01\nADD A, B\nSTORE B, 0x00\nSTORE A, 0x01\nREAD A, 0x02\nSUB A, 1\nSTORE A, 0x02\nJNZ LOOP\nHALT',
    powers: '; Powers of two, until 8 bits overflow\nLOAD A, 1\nLOOP:\nOUT A\nADD A, A\nJNZ LOOP\nOUT A\nHALT'
  };
  let cpu = core.createState();
  let compiled = null;
  let sourceSnapshot = '';
  let timer = null;
  let runBudget = 0;
  let trace = [];
  const speedSelect = $('#runSpeed');
  const traceList = $('#executionTrace');
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prevRegisters = { a: 0, b: 0 };

  const setStatus = (message, kind = '') => {
    if (status) {
      status.textContent = message;
      status.classList.toggle('is-error', kind === 'error');
      status.classList.toggle('is-success', kind === 'success');
    }
  };
  const render = () => {
    $('#registerA').textContent = core.byteHex(cpu.a);
    $('#registerB').textContent = core.byteHex(cpu.b);
    $('#programCounter').textContent = core.byteHex(cpu.pc);
    $('#zeroFlag').textContent = cpu.zero ? 'SET' : 'CLEAR';
    $('#flagMeaning').textContent = cpu.zero ? 'LAST RESULT = 0' : 'LAST RESULT ≠ 0';
    $('#stepCount').textContent = String(cpu.steps);
    $('#cpuState').textContent = cpu.halted ? 'HALTED' : cpu.steps ? 'RUNNING' : 'READY';
    document.querySelectorAll('.lab-memory-byte').forEach(cell => {
      const value = cpu.memory[Number(cell.dataset.address)];
      cell.querySelector('b').textContent = core.byteHex(value);
      cell.classList.toggle('is-written', value !== 0);
    });
    if (output) output.textContent = cpu.output.length ? cpu.output.join('\n') : 'No output yet.';
    if (sourceLine) sourceLine.textContent = cpu.currentLine
      ? 'Line ' + cpu.currentLine + ' · ' + cpu.lastInstruction
      : 'No instruction executed';
    const next = compiled && !cpu.halted && cpu.pc < compiled.instructions.length
      ? compiled.instructions[cpu.pc] : null;
    const nextEl = $('#nextInstruction');
    if (nextEl) nextEl.textContent = next
      ? 'L' + next.line + ' · ' + next.op + (next.args.length ? ' ' + next.args.join(', ') : '')
      : '—';
    if (traceList) {
      traceList.innerHTML = '';
      const rows = trace.length ? trace : ['No instructions executed yet.'];
      rows.forEach(row => {
        const li = document.createElement('li');
        li.textContent = row;
        traceList.appendChild(li);
      });
    }
    [['a', '#registerA'], ['b', '#registerB']].forEach(([key, selector]) => {
      const el = $(selector);
      if (el && cpu[key] !== prevRegisters[key]) {
        el.classList.remove('is-flash');
        void el.offsetWidth;
        el.classList.add('is-flash');
      }
      prevRegisters[key] = cpu[key];
    });
    runButton.disabled = cpu.halted && !timer;
    stepButton.disabled = cpu.halted || Boolean(timer);
    runButton.innerHTML = timer
      ? '<span aria-hidden="true">❚❚</span> Pause'
      : cpu.steps && !cpu.halted
        ? '<span aria-hidden="true">▶</span> Resume'
        : '<span aria-hidden="true">▶</span> Run';
  };
  const stopTimer = () => {
    if (timer) { window.clearInterval(timer); timer = null; }
  };
  const recordTrace = () => {
    trace.push('#' + cpu.steps + ' · L' + cpu.currentLine + ' · ' + cpu.lastInstruction);
    if (trace.length > 8) trace = trace.slice(-8);
  };
  const finishRun = () => {
    stopTimer();
    render();
    if (cpu.halted) setStatus('Program halted after ' + cpu.steps + ' instruction(s).', 'success');
    else setStatus('Execution paused at the 1,000-instruction safety limit. Step or reset the program.', 'error');
  };
  const assemble = () => {
    stopTimer();
    trace = [];
    try {
      compiled = core.compileProgram(editor.value);
      sourceSnapshot = editor.value;
      cpu = core.createState();
      setStatus('Program assembled · ' + compiled.instructions.length + ' instructions.', 'success');
      if (sourceLine) sourceLine.textContent = 'Ready at instruction 00';
      render();
      return true;
    } catch (error) {
      compiled = null;
      sourceSnapshot = editor.value;
      cpu = core.createState();
      setStatus(error.message || 'Could not assemble this program.', 'error');
      if (sourceLine) sourceLine.textContent = 'Assembly error';
      render();
      return false;
    }
  };
  const ensureCurrentProgram = () => !compiled || sourceSnapshot !== editor.value ? assemble() : true;

  runButton.addEventListener('click', () => {
    if (timer) {
      stopTimer();
      render();
      setStatus('Paused at instruction ' + cpu.steps + '. Resume, step or reset.');
      return;
    }
    if (!ensureCurrentProgram()) return;
    runBudget = 1000;
    const delay = reducedMotion ? 0 : Number(speedSelect ? speedSelect.value : 160);
    if (!delay) {
      while (!cpu.halted && runBudget > 0) {
        if (!core.executeOne(compiled, cpu)) break;
        recordTrace();
        runBudget -= 1;
      }
      finishRun();
      return;
    }
    setStatus('Running… press Pause to freeze the machine mid-program.');
    timer = window.setInterval(() => {
      if (cpu.halted || runBudget <= 0 || !core.executeOne(compiled, cpu)) {
        finishRun();
        return;
      }
      recordTrace();
      runBudget -= 1;
      render();
      if (cpu.halted || runBudget <= 0) finishRun();
    }, delay);
    render();
  });
  if (speedSelect) speedSelect.addEventListener('change', () => {
    if (!timer) return;
    stopTimer();
    render();
    runButton.click();
  });
  stepButton.addEventListener('click', () => {
    if (!ensureCurrentProgram()) return;
    const didExecute = core.executeOne(compiled, cpu);
    if (didExecute) recordTrace();
    render();
    if (!didExecute || cpu.halted) setStatus('Program halted after ' + cpu.steps + ' instruction(s).', 'success');
    else setStatus('Executed one instruction · ' + cpu.steps + ' total.', 'success');
  });
  resetButton.addEventListener('click', () => {
    stopTimer();
    if (!ensureCurrentProgram()) return;
    cpu = core.createState();
    trace = [];
    render();
    setStatus('CPU reset · program is ready at instruction 00.');
    if (sourceLine) sourceLine.textContent = 'No instruction executed';
  });
  editor.addEventListener('input', () => {
    if (sourceSnapshot !== editor.value) {
      stopTimer();
      render();
      setStatus('Source changed · it will be assembled when you Run or Step.');
      runButton.disabled = false;
      stepButton.disabled = false;
    }
  });
  document.querySelectorAll('[data-example]').forEach(button => {
    button.addEventListener('click', () => {
      const key = button.dataset.example;
      if (!Object.prototype.hasOwnProperty.call(examples, key)) return;
      editor.value = examples[key];
      document.querySelectorAll('[data-example]').forEach(item => {
        const active = item === button;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      assemble();
    });
  });
  editor.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      runButton.click();
    }
  });
  assemble();
})();
