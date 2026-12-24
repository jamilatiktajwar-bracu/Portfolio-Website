(() => {
  'use strict';
  const svgNS = 'http://www.w3.org/2000/svg';
  const plot = document.getElementById('mlPlot');
  const pointsLayer = document.getElementById('mlPoints');
  const neighborsLayer = document.getElementById('mlNeighbors');
  const queryLayer = document.getElementById('mlQuery');
  const kInput = document.getElementById('kValue');
  const kLabel = document.getElementById('kValueLabel');
  const classInput = document.getElementById('newClass');
  const status = document.getElementById('mlStatus');
  const classifyButton = document.getElementById('classifyMode');
  const addButton = document.getElementById('addMode');
  const sample = [
    [13,18,'A'],[21,29,'A'],[28,17,'A'],[34,37,'A'],[42,24,'A'],[19,45,'A'],[37,51,'A'],[48,39,'A'],[30,59,'A'],
    [58,52,'B'],[68,64,'B'],[76,48,'B'],[84,70,'B'],[63,82,'B'],[91,55,'B'],[73,88,'B'],[54,69,'B'],[88,86,'B']
  ];
  let points = sample.map((p,i)=>({x:p[0],y:p[1],label:p[2],id:i+1}));
  let query = {x:50,y:50};
  let hasQuery = false;
  let mode = 'classify';
  let nextId = points.length + 1;
  const xMap = x => 40 + x * 5.2;
  const yMap = y => 320 - y * 2.8;
  const node = (tag,attrs,parent) => {
    const el = document.createElementNS(svgNS,tag);
    Object.entries(attrs).forEach(([key,value])=>el.setAttribute(key,String(value)));
    parent.appendChild(el);
    return el;
  };
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const nearest = () => points.map(point=>({...point,distance:distance(point,query)})).sort((a,b)=>a.distance-b.distance).slice(0,Number(kInput.value));
  function drawGrid(){
    const grid=document.querySelector('.ml-grid');
    if(grid.childElementCount)return;
    for(let n=0;n<=100;n+=20){
      const x=xMap(n),y=yMap(n);
      node('line',{x1:x,y1:40,x2:x,y2:320},grid);
      node('line',{x1:40,y1:y,x2:560,y2:y},grid);
      const tx=node('text',{x,y:342,'text-anchor':'middle'},grid);tx.textContent=n;
      const ty=node('text',{x:27,y:y+3,'text-anchor':'end'},grid);ty.textContent=n;
    }
    node('path',{d:'M40 36V320H564',class:'ml-axis'},grid);
    const xlabel=node('text',{x:300,y:358,'text-anchor':'middle',class:'ml-axis-label'},grid);xlabel.textContent='FEATURE 1';
    const ylabel=node('text',{x:12,y:180,transform:'rotate(-90 12 180)','text-anchor':'middle',class:'ml-axis-label'},grid);ylabel.textContent='FEATURE 2';
  }
  function render(){
    pointsLayer.replaceChildren();neighborsLayer.replaceChildren();queryLayer.replaceChildren();
    const selected=hasQuery?nearest():[];
    points.forEach(point=>{
      const chosen=selected.some(item=>item.id===point.id);
      if(chosen)node('circle',{cx:xMap(point.x),cy:yMap(point.y),r:12,class:'ml-neighbor-ring'},neighborsLayer);
      node('circle',{cx:xMap(point.x),cy:yMap(point.y),r:chosen?6.5:5.5,class:'ml-point ml-point-'+point.label,tabindex:'-1'},pointsLayer);
    });
    if(hasQuery){
      const qx=xMap(query.x),qy=yMap(query.y);
      node('circle',{cx:qx,cy:qy,r:13,class:'ml-query-halo'},queryLayer);
      node('path',{d:`M ${qx} ${qy-8} L ${qx+8} ${qy} L ${qx} ${qy+8} L ${qx-8} ${qy} Z`,class:'ml-query-mark'},queryLayer);
    }
    updatePrediction(selected);
    document.getElementById('sampleCount').textContent=points.length;
    document.getElementById('classACount').textContent=points.filter(p=>p.label==='A').length;
    document.getElementById('classBCount').textContent=points.filter(p=>p.label==='B').length;
  }
  function updatePrediction(selected){
    const a=selected.filter(p=>p.label==='A').length,b=selected.length-a;
    document.getElementById('voteCount').textContent=selected.length+' / '+kInput.value;
    document.getElementById('voteA').style.width=(selected.length?a/selected.length*100:0)+'%';
    document.getElementById('voteB').style.width=(selected.length?b/selected.length*100:0)+'%';
    document.getElementById('voteALabel').textContent=a;document.getElementById('voteBLabel').textContent=b;
    const result=document.getElementById('predictionResult');
    if(!hasQuery){
      result.replaceChildren();
      const waitingMark=document.createElement('span');waitingMark.className='ml-result-mark';waitingMark.textContent='?';
      const waitingCopy=document.createElement('div');const waitingSmall=document.createElement('small');waitingSmall.textContent='CLICK THE PLOT';
      const waitingStrong=document.createElement('strong');waitingStrong.textContent='Awaiting a query';
      waitingCopy.append(waitingSmall,waitingStrong);result.append(waitingMark,waitingCopy);
      document.getElementById('neighborList').replaceChildren();return;
    }
    const label=a===b?'TIE':a>b?'A':'B';
    const colour=label==='A'?'amber':label==='B'?'mint':'neutral';
    result.replaceChildren();
    const mark=document.createElement('span');mark.className='ml-result-mark '+colour;mark.textContent=label==='TIE'?'=':label;
    const copy=document.createElement('div');const small=document.createElement('small');small.textContent='PREDICTED CLASS';
    const strong=document.createElement('strong');strong.textContent=label==='TIE'?'Tie — adjust k':('Class '+label);
    copy.append(small,strong);result.append(mark,copy);
    const list=document.getElementById('neighborList');list.replaceChildren();
    selected.forEach((point,index)=>{
      const row=document.createElement('div');row.className='ml-neighbor-row';
      const name=document.createElement('span');name.textContent='#'+(index+1)+' · '+point.label;
      const dist=document.createElement('b');dist.textContent=point.distance.toFixed(1)+' units';
      row.append(name,dist);list.append(row);
    });
  }
  function setMode(next){
    mode=next;const adding=mode==='add';
    classifyButton.setAttribute('aria-pressed',String(!adding));addButton.setAttribute('aria-pressed',String(adding));
    plot.classList.toggle('is-add-mode',adding);
    document.getElementById('plotInstruction').textContent=adding?'Click the plot to add an example using the selected class.':'Click the plot to place the query point and classify it.';
    status.textContent=adding?'Add mode active. Choose a label, then click the plot.':'Classify mode active. Click to move the query point.';
  }
  function eventPoint(event){
    const rect=plot.getBoundingClientRect();
    const scaleX=600/rect.width,scaleY=360/rect.height;
    const px=(event.clientX-rect.left)*scaleX,py=(event.clientY-rect.top)*scaleY;
    return {x:Math.max(0,Math.min(100,(px-40)/5.2)),y:Math.max(0,Math.min(100,(320-py)/2.8))};
  }
  plot.addEventListener('click',event=>{
    const point=eventPoint(event);
    if(mode==='add'){
      points.push({...point,label:classInput.value,id:nextId++});
      status.textContent='Added Class '+classInput.value+' example at ('+point.x.toFixed(0)+', '+point.y.toFixed(0)+').';
    }else{
      query=point;hasQuery=true;
      const result=nearest();const a=result.filter(p=>p.label==='A').length,b=result.length-a;
      status.textContent='Query at ('+point.x.toFixed(0)+', '+point.y.toFixed(0)+'): '+(a===b?'vote tied':a>b?'Class A leads':'Class B leads')+' with k = '+kInput.value+'.';
    }
    render();
  });
  plot.addEventListener('keydown',event=>{
    const moves={ArrowLeft:[-2,0],ArrowRight:[2,0],ArrowUp:[0,2],ArrowDown:[0,-2]};
    if(moves[event.key]){
      event.preventDefault();query={x:Math.max(0,Math.min(100,query.x+moves[event.key][0])),y:Math.max(0,Math.min(100,query.y+moves[event.key][1]))};
      if(hasQuery&&mode==='classify')render();
      status.textContent='Keyboard cursor at ('+query.x.toFixed(0)+', '+query.y.toFixed(0)+'). Press Enter to '+(mode==='add'?'add an example':'classify')+'.';
      return;
    }
    if(event.key==='Enter'||event.key===' '){
      event.preventDefault();
      if(mode==='add'){
        points.push({...query,label:classInput.value,id:nextId++});
        status.textContent='Added Class '+classInput.value+' example using the keyboard.';
      }else{
        hasQuery=true;status.textContent='Keyboard query classified at ('+query.x.toFixed(0)+', '+query.y.toFixed(0)+').';
      }
      render();
    }
  });
  classifyButton.addEventListener('click',()=>setMode('classify'));
  addButton.addEventListener('click',()=>setMode('add'));
  kInput.addEventListener('input',()=>{kLabel.textContent=kInput.value;if(hasQuery)status.textContent='Neighbourhood updated to k = '+kInput.value+'.';render();});
  document.getElementById('resetData').addEventListener('click',()=>{
    points=sample.map((p,i)=>({x:p[0],y:p[1],label:p[2],id:i+1}));nextId=points.length+1;hasQuery=false;query={x:50,y:50};kInput.value='5';kLabel.textContent='5';setMode('classify');status.textContent='Dataset reset to 18 starter examples.';render();
  });
  drawGrid();render();
})();