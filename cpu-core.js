/* Shared educational CPU engine used by the homepage and standalone playground. */
(() => {
  'use strict';

  const byteHex = value => (value & 255).toString(16).toUpperCase().padStart(2, '0');
  const createState = () => ({
    a: 0,
    b: 0,
    pc: 0,
    zero: true,
    memory: new Uint8Array(256),
    output: [],
    steps: 0,
    halted: false,
    currentLine: null,
    lastInstruction: ''
  });
  const isRegister = token => token === 'A' || token === 'B';

  const parseByte = (token, line) => {
    const value = /^0x[0-9a-f]+$/i.test(token)
      ? Number.parseInt(token.slice(2), 16)
      : /^\d+$/.test(token)
        ? Number.parseInt(token, 10)
        : Number.NaN;
    if (!Number.isInteger(value) || value < 0 || value > 255) {
      throw new Error('Line ' + line + ': expected a value from 0 to 255, such as 12 or 0x0C.');
    }
    return value;
  };

  const compileProgram = source => {
    const rawInstructions = [];
    const labels = Object.create(null);

    source.split(/\r?\n/).forEach((original, index) => {
      const text = original.split(';')[0].trim();
      if (!text) return;
      const labelMatch = text.match(/^([A-Za-z_][A-Za-z0-9_]*):$/);
      if (labelMatch) {
        const label = labelMatch[1].toUpperCase();
        if (Object.prototype.hasOwnProperty.call(labels, label)) {
          throw new Error('Line ' + (index + 1) + ': duplicate label "' + label + '".');
        }
        labels[label] = rawInstructions.length;
        return;
      }
      const match = text.match(/^([A-Za-z]+)(?:\s+(.+))?$/);
      if (!match) throw new Error('Line ' + (index + 1) + ': could not read this instruction.');
      const op = match[1].toUpperCase();
      const args = match[2] ? match[2].split(',').map(value => value.trim().toUpperCase()) : [];
      if (args.some(value => !value)) throw new Error('Line ' + (index + 1) + ': an argument is missing.');
      rawInstructions.push({ op, args, line: index + 1 });
    });

    if (!rawInstructions.length) throw new Error('Add at least one instruction before running the program.');
    if (rawInstructions.length > 256) throw new Error('A program can contain at most 256 instructions.');

    const instructions = rawInstructions.map(({ op, args, line }) => {
      const requireCount = count => {
        if (args.length !== count) throw new Error('Line ' + line + ': ' + op + ' expects ' + count + ' argument(s).');
      };
      const requireRegister = index => {
        if (!isRegister(args[index])) throw new Error('Line ' + line + ': use register A or B.');
      };
      switch (op) {
        case 'LOAD':
          requireCount(2); requireRegister(0); parseByte(args[1], line); break;
        case 'MOV':
          requireCount(2); requireRegister(0); requireRegister(1); break;
        case 'ADD':
        case 'SUB':
          requireCount(2); requireRegister(0);
          if (!isRegister(args[1])) parseByte(args[1], line);
          break;
        case 'STORE':
          requireCount(2); requireRegister(0); parseByte(args[1], line); break;
        case 'READ':
          requireCount(2); requireRegister(0); parseByte(args[1], line); break;
        case 'OUT':
          requireCount(1); requireRegister(0); break;
        case 'JMP':
        case 'JNZ': {
          requireCount(1);
          const target = args[0];
          if (!Object.prototype.hasOwnProperty.call(labels, target)) {
            if (!/^\d+$/.test(target)) throw new Error('Line ' + line + ': unknown jump label "' + target + '".');
            const address = Number.parseInt(target, 10);
            if (address < 0 || address >= rawInstructions.length) {
              throw new Error('Line ' + line + ': jump address is outside the program.');
            }
          }
          break;
        }
        case 'HALT':
          requireCount(0); break;
        default:
          throw new Error('Line ' + line + ': unknown instruction "' + op + '".');
      }
      return { op, args, line };
    });

    return {
      instructions,
      targets: instructions.map(instruction => {
        if (instruction.op !== 'JMP' && instruction.op !== 'JNZ') return null;
        const target = instruction.args[0];
        return Object.prototype.hasOwnProperty.call(labels, target)
          ? labels[target]
          : Number.parseInt(target, 10);
      })
    };
  };

  const readOperand = (token, cpu) => isRegister(token)
    ? cpu[token.toLowerCase()]
    : parseByte(token, cpu.currentLine || 0);

  const writeRegister = (register, value, cpu) => {
    cpu[register.toLowerCase()] = value & 255;
    cpu.zero = cpu[register.toLowerCase()] === 0;
  };

  const executeOne = (compiled, cpu) => {
    if (!compiled || cpu.halted) return false;
    if (cpu.pc < 0 || cpu.pc >= compiled.instructions.length) {
      cpu.halted = true;
      return false;
    }

    const instructionIndex = cpu.pc;
    const instruction = compiled.instructions[instructionIndex];
    const { op, args, line } = instruction;
    cpu.currentLine = line;
    cpu.lastInstruction = op + (args.length ? ' ' + args.join(', ') : '');
    cpu.pc += 1;
    cpu.steps += 1;

    switch (op) {
      case 'LOAD':
        writeRegister(args[0], readOperand(args[1], cpu), cpu); break;
      case 'MOV':
        writeRegister(args[0], readOperand(args[1], cpu), cpu); break;
      case 'ADD':
        writeRegister(args[0], readOperand(args[0], cpu) + readOperand(args[1], cpu), cpu); break;
      case 'SUB':
        writeRegister(args[0], readOperand(args[0], cpu) - readOperand(args[1], cpu), cpu); break;
      case 'STORE':
        cpu.memory[parseByte(args[1], line)] = readOperand(args[0], cpu); break;
      case 'READ':
        writeRegister(args[0], cpu.memory[parseByte(args[1], line)], cpu); break;
      case 'OUT': {
        const value = readOperand(args[0], cpu);
        cpu.output.push(value + '  (0x' + byteHex(value) + ')');
        break;
      }
      case 'JMP':
        cpu.pc = compiled.targets[instructionIndex]; break;
      case 'JNZ':
        if (!cpu.zero) cpu.pc = compiled.targets[instructionIndex];
        break;
      case 'HALT':
        cpu.halted = true; break;
      default:
        cpu.halted = true; break;
    }

    if (cpu.pc >= compiled.instructions.length) cpu.halted = true;
    return true;
  };

  const run = (compiled, cpu, limit = 1000) => {
    let executed = 0;
    while (!cpu.halted && executed < limit) {
      if (!executeOne(compiled, cpu)) break;
      executed += 1;
    }
    return {
      executed,
      halted: cpu.halted,
      limitReached: !cpu.halted && executed >= limit
    };
  };

  window.NexaCpuCore = Object.freeze({ byteHex, createState, compileProgram, executeOne, run });
})();
