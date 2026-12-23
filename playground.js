(() => {
  'use strict';
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const editor = $('#programEditor');
  const status = $('#programStatus');
  const sourceLine = $('#sourceLine');
  const runButton = $('#runProgram');
  const stepButton = $('#stepProgram');
  const resetButton = $('#resetProgram');
  const output = $('#consoleOutput');
  if (!editor || !runButton || !stepButton || !resetButton) return;

  const examples = {
    sum: '; Add the numbers from 1 to 5\nLOAD A, 0\nLOAD B, 5\nLOOP:\nADD A, B\nSUB B, 1\nJNZ LOOP\nOUT A\nHALT',
    memory: '; Store a value, then read it back\nLOAD A, 42\nSTORE A, 0x04\nLOAD A, 0\nREAD A, 0x04\nOUT A\nHALT',
    countdown: '; Count down from 3 to 0\nLOAD A, 3\nLOOP:\nOUT A\nSUB A, 1\nJNZ LOOP\nOUT A\nHALT'
  };
  const createCpu = () => ({a:0,b:0,pc:0,zero:true,memory:new Uint8Array(256),output:[],steps:0,halted:false,currentLine:null,lastInstruction:''});
  let cpu = createCpu();
  let compiled = null;
  let sourceSnapshot = '';
  const byteHex = value => (value & 255).toString(16).toUpperCase().padStart(2,'0');
  const setStatus = (message,kind='') => {
    status.textContent=message;
    status.classList.toggle('is-error',kind==='error');
    status.classList.toggle('is-success',kind==='success');
  };
  const parseByte = (token,line) => {
    const value=/^0x[0-9a-f]+$/i.test(token)?Number.parseInt(token.slice(2),16):/^\d+$/.test(token)?Number.parseInt(token,10):Number.NaN;
    if(!Number.isInteger(value)||value<0||value>255)throw new Error('Line '+line+': expected a value from 0 to 255, such as 12 or 0x0C.');
    return value;
  };
  const isRegister = token => token==='A'||token==='B';

  const compileProgram = source => {
    const rawInstructions=[];
    const labels=Object.create(null);
    source.split(/\r?\n/).forEach((original,index)=>{
      const text=original.split(';')[0].trim();
      if(!text)return;
      const labelMatch=text.match(/^([A-Za-z_][A-Za-z0-9_]*):$/);
      if(labelMatch){
        const label=labelMatch[1].toUpperCase();
        if(Object.prototype.hasOwnProperty.call(labels,label))throw new Error('Line '+(index+1)+': duplicate label "'+label+'".');
        labels[label]=rawInstructions.length;
        return;
      }
      const match=text.match(/^([A-Za-z]+)(?:\s+(.+))?$/);
      if(!match)throw new Error('Line '+(index+1)+': could not read this instruction.');
      const op=match[1].toUpperCase();
      const args=match[2]?match[2].split(',').map(value=>value.trim().toUpperCase()):[];
      if(args.some(value=>!value))throw new Error('Line '+(index+1)+': an argument is missing.');
      rawInstructions.push({op,args,line:index+1});
    });
    if(!rawInstructions.length)throw new Error('Add at least one instruction before running the program.');
    if(rawInstructions.length>256)throw new Error('A program can contain at most 256 instructions.');

    const instructions=rawInstructions.map(({op,args,line})=>{
      const requireCount=count=>{if(args.length!==count)throw new Error('Line '+line+': '+op+' expects '+count+' argument(s).');};
      const requireRegister=index=>{if(!isRegister(args[index]))throw new Error('Line '+line+': use register A or B.');};
      switch(op){
        case 'LOAD':requireCount(2);requireRegister(0);parseByte(args[1],line);break;
        case 'MOV':requireCount(2);requireRegister(0);requireRegister(1);break;
        case 'ADD':case 'SUB':requireCount(2);requireRegister(0);if(!isRegister(args[1]))parseByte(args[1],line);break;
        case 'STORE':requireCount(2);requireRegister(0);parseByte(args[1],line);break;
        case 'READ':requireCount(2);requireRegister(0);parseByte(args[1],line);break;
        case 'OUT':requireCount(1);requireRegister(0);break;
        case 'JMP':case 'JNZ':{
          requireCount(1);const target=args[0];
          if(!Object.prototype.hasOwnProperty.call(labels,target)){
            if(!/^\d+$/.test(target))throw new Error('Line '+line+': unknown jump label "'+target+'".');
            const address=Number.parseInt(target,10);
            if(address<0||address>=rawInstructions.length)throw new Error('Line '+line+': jump address is outside the program.');
          }
          break;
        }
        case 'HALT':requireCount(0);break;
        default:throw new Error('Line '+line+': unknown instruction "'+op+'".');
      }
      return {op,args,line};
    });
    return {
      instructions,
      targets:instructions.map(instruction=>{
        if(instruction.op!=='JMP'&&instruction.op!=='JNZ')return null;
        const target=instruction.args[0];
        return Object.prototype.hasOwnProperty.call(labels,target)?labels[target]:Number.parseInt(target,10);
      })
    };
  };

  const resetCpu=()=>{cpu=createCpu();render();};
  const assemble=()=>{
    try{
      compiled=compileProgram(editor.value);
      sourceSnapshot=editor.value;
      resetCpu();
      setStatus('Program assembled · '+compiled.instructions.length+' instructions.','success');
      sourceLine.textContent='Ready at instruction 00';
      return true;
    }catch(error){
      compiled=null;sourceSnapshot=editor.value;resetCpu();
      setStatus(error.message||'Could not assemble this program.','error');
      sourceLine.textContent='Assembly error';
      return false;
    }
  };
  const readOperand=token=>isRegister(token)?cpu[token.toLowerCase()]:parseByte(token,cpu.currentLine||0);
  const writeRegister=(register,value)=>{cpu[register.toLowerCase()]=value&255;cpu.zero=cpu[register.toLowerCase()]===0;};

  const executeOne=()=>{
    if(!compiled||cpu.halted)return false;
    if(cpu.pc<0||cpu.pc>=compiled.instructions.length){cpu.halted=true;return false;}
    const instructionIndex=cpu.pc;
    const instruction=compiled.instructions[instructionIndex];
    const {op,args,line}=instruction;
    cpu.currentLine=line;cpu.lastInstruction=op+(args.length?' '+args.join(', '):'');
    cpu.pc+=1;cpu.steps+=1;
    switch(op){
      case 'LOAD':writeRegister(args[0],readOperand(args[1]));break;
      case 'MOV':writeRegister(args[0],readOperand(args[1]));break;
      case 'ADD':writeRegister(args[0],readOperand(args[0])+readOperand(args[1]));break;
      case 'SUB':writeRegister(args[0],readOperand(args[0])-readOperand(args[1]));break;
      case 'STORE':cpu.memory[parseByte(args[1],line)]=readOperand(args[0]);break;
      case 'READ':writeRegister(args[0],cpu.memory[parseByte(args[1],line)]);break;
      case 'OUT':{const value=readOperand(args[0]);cpu.output.push(value+'  (0x'+byteHex(value)+')');break;}
      case 'JMP':cpu.pc=compiled.targets[instructionIndex];break;
      case 'JNZ':if(!cpu.zero)cpu.pc=compiled.targets[instructionIndex];break;
      case 'HALT':cpu.halted=true;break;
      default:cpu.halted=true;break;
    }
    if(cpu.pc>=compiled.instructions.length)cpu.halted=true;
    return true;
  };

  const render=()=>{
    $('#registerA').textContent=byteHex(cpu.a);
    $('#registerB').textContent=byteHex(cpu.b);
    $('#programCounter').textContent=byteHex(cpu.pc);
    $('#zeroFlag').textContent=cpu.zero?'SET':'CLEAR';
    $('#flagMeaning').textContent=cpu.zero?'LAST RESULT = 0':'LAST RESULT ≠ 0';
    $('#stepCount').textContent=String(cpu.steps);
    $('#cpuState').textContent=cpu.halted?'HALTED':cpu.steps?'RUNNING':'READY';
    document.querySelectorAll('.lab-memory-byte').forEach(cell=>{
      const value=cpu.memory[Number(cell.dataset.address)];
      cell.querySelector('b').textContent=byteHex(value);
      cell.classList.toggle('is-written',value!==0);
    });
    output.textContent=cpu.output.length?cpu.output.join('\n'):'No output yet.';
    sourceLine.textContent=cpu.currentLine?'Line '+cpu.currentLine+' · '+cpu.lastInstruction:'No instruction executed';
    runButton.disabled=cpu.halted;
    stepButton.disabled=cpu.halted;
  };
  const ensureCurrentProgram=()=>!compiled||sourceSnapshot!==editor.value?assemble():true;

  runButton.addEventListener('click',()=>{
    if(!ensureCurrentProgram())return;
    let executed=0;
    while(!cpu.halted&&executed<1000){if(!executeOne())break;executed+=1;}
    render();
    if(cpu.halted)setStatus('Program halted after '+cpu.steps+' instruction(s).','success');
    else setStatus('Execution paused at the 1,000-instruction safety limit. Step or reset the program.','error');
  });
  stepButton.addEventListener('click',()=>{
    if(!ensureCurrentProgram())return;
    const didExecute=executeOne();render();
    if(!didExecute||cpu.halted)setStatus('Program halted after '+cpu.steps+' instruction(s).','success');
    else setStatus('Executed one instruction · '+cpu.steps+' total.','success');
  });
  resetButton.addEventListener('click',()=>{
    if(!ensureCurrentProgram())return;
    resetCpu();setStatus('CPU reset · program is ready at instruction 00.');sourceLine.textContent='No instruction executed';
  });
  editor.addEventListener('input',()=>{if(sourceSnapshot!==editor.value){setStatus('Source changed · it will be assembled when you Run or Step.');runButton.disabled=false;stepButton.disabled=false;}});
  document.querySelectorAll('[data-example]').forEach(button=>{
    button.addEventListener('click',()=>{
      const key=button.dataset.example;
      if(!Object.prototype.hasOwnProperty.call(examples,key))return;
      editor.value=examples[key];
      document.querySelectorAll('[data-example]').forEach(item=>{
        const active=item===button;item.classList.toggle('is-active',active);item.setAttribute('aria-pressed',String(active));
      });
      assemble();
    });
  });
  editor.addEventListener('keydown',event=>{
    if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();runButton.click();}
  });
  assemble();
})();