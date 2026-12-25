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
    countdown: '; Count down from 3 to 0\nLOAD A, 3\nLOOP:\nOUT A\nSUB A, 1\nJNZ LOOP\nOUT A\nHALT'
  };
  let cpu = core.createState();
  let compiled = null;
  let sourceSnapshot = '';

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
    runButton.disabled = cpu.halted;
    stepButton.disabled = cpu.halted;
  };
  const assemble = () => {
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
    if (!ensureCurrentProgram()) return;
    const result = core.run(compiled, cpu, 1000);
    render();
    if (result.halted) setStatus('Program halted after ' + cpu.steps + ' instruction(s).', 'success');
    else setStatus('Execution paused at the 1,000-instruction safety limit. Step or reset the program.', 'error');
  });
  stepButton.addEventListener('click', () => {
    if (!ensureCurrentProgram()) return;
    const didExecute = core.executeOne(compiled, cpu);
    render();
    if (!didExecute || cpu.halted) setStatus('Program halted after ' + cpu.steps + ' instruction(s).', 'success');
    else setStatus('Executed one instruction · ' + cpu.steps + ' total.', 'success');
  });
  resetButton.addEventListener('click', () => {
    if (!ensureCurrentProgram()) return;
    cpu = core.createState();
    render();
    setStatus('CPU reset · program is ready at instruction 00.');
    if (sourceLine) sourceLine.textContent = 'No instruction executed';
  });
  editor.addEventListener('input', () => {
    if (sourceSnapshot !== editor.value) {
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
