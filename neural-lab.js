(() => {
'use strict';
const ns='http://www.w3.org/2000/svg';
const svg=document.getElementById('networkSvg'),edgeLayer=document.getElementById('networkEdges'),nodeLayer=document.getElementById('networkNodes'),labelLayer=document.getElementById('networkLayerLabels');
const architectureInput=document.getElementById('architectureSelect'),activationInput=document.getElementById('activationSelect'),inputOne=document.getElementById('inputOne'),inputTwo=document.getElementById('inputTwo');
const status=document.getElementById('neuralStatus'),outputValue=document.getElementById('outputValue'),layerReadout=document.getElementById('layerReadout'),neuronCount=document.getElementById('neuronCount'),weightCount=document.getElementById('weightCount');
if(![svg,edgeLayer,nodeLayer,labelLayer,architectureInput,activationInput,inputOne,inputTwo,status,outputValue,layerReadout,neuronCount,weightCount].every(Boolean))return;
let seed=1,layerSizes=[],weights=[],biases=[];
const svgNode=(tag,attrs,parent)=>{const el=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,String(v)));parent.appendChild(el);return el};
const title=(parent,message)=>{const el=svgNode('title',{},parent);el.textContent=message};
const activation=value=>{if(activationInput.value==='relu')return Math.max(0,value);if(activationInput.value==='tanh')return Math.tanh(value);const bounded=Math.max(-30,Math.min(30,value));return 1/(1+Math.exp(-bounded))};
const activationName=()=>activationInput.options[activationInput.selectedIndex].textContent.split(' · ')[0];
function makeWeights(){
 weights=[];biases=[];
 for(let layer=0;layer<layerSizes.length-1;layer+=1){
  const matrix=[],layerBiases=[];
  for(let target=0;target<layerSizes[layer+1];target+=1){
   const column=[];
   for(let source=0;source<layerSizes[layer];source+=1){const angle=(layer+1)*127.1+(source+1)*311.7+(target+1)*74.7+seed*19.19;column.push(Math.sin(angle)*.9)}
   matrix.push(column);layerBiases.push(Math.cos((layer+1)*53.2+(target+1)*17.4+seed*11.3)*.35);
  }
  weights.push(matrix);biases.push(layerBiases);
 }
}
function calculate(){
 const values=[[Number(inputOne.value),Number(inputTwo.value)]];
 for(let layer=0;layer<weights.length;layer+=1){
  const previous=values[layer],current=biases[layer].map((bias,target)=>{
   const weightedSum=bias+previous.reduce((total,value,source)=>total+value*weights[layer][target][source],0);
   return activation(weightedSum);
  });
  values.push(current);
 }
 return values;
}
function position(layerIndex,nodeIndex){
 const width=664,left=48,top=53,height=238,count=layerSizes[layerIndex];
 return{x:left+layerIndex*width/(layerSizes.length-1),y:count===1?172:top+nodeIndex*height/(count-1)};
}
function render(values,animate){
 edgeLayer.replaceChildren();nodeLayer.replaceChildren();labelLayer.replaceChildren();
 layerSizes.forEach((size,index)=>{const x=position(index,0).x,label=svgNode('text',{x,y:22,class:'neural-layer-heading','text-anchor':'middle'},labelLayer);label.textContent=index===0?'INPUT':index===layerSizes.length-1?'OUTPUT':'HIDDEN '+index});
 for(let layer=0;layer<weights.length;layer+=1)for(let target=0;target<layerSizes[layer+1];target+=1)for(let source=0;source<layerSizes[layer];source+=1){
  const from=position(layer,source),to=position(layer+1,target),weight=weights[layer][target][source];
  const line=svgNode('line',{x1:from.x,y1:from.y,x2:to.x,y2:to.y,class:'neural-edge '+(weight>=0?'neural-edge-positive':'neural-edge-negative'),'stroke-width':1+Math.abs(weight)*1.5,'stroke-opacity':.2+Math.abs(weight)*.7},edgeLayer);
  title(line,'Weight from layer '+(layer+1)+', neuron '+(source+1)+' to layer '+(layer+2)+', neuron '+(target+1)+': '+weight.toFixed(3));
 }
 values.forEach((layerValues,layerIndex)=>layerValues.forEach((value,nodeIndex)=>{
  const p=position(layerIndex,nodeIndex),kind=layerIndex===0?'input':layerIndex===values.length-1?'output':'hidden',group=svgNode('g',{class:'neural-neuron'},nodeLayer);
  const circle=svgNode('circle',{cx:p.x,cy:p.y,r:18,class:'neural-node neural-node-'+kind},group);title(circle,'Layer '+(layerIndex+1)+', neuron '+(nodeIndex+1)+', value '+value.toFixed(4));
  const content=svgNode('text',{x:p.x,y:p.y,class:'neural-node-value'},group);content.textContent=value.toFixed(2);
  const label=svgNode('text',{x:p.x,y:p.y+31,class:'neural-node-label'},group);label.textContent=(kind==='input'?'x':kind==='output'?'y':'h')+(nodeIndex+1);
 }));
 svg.classList.toggle('is-running',animate);if(animate)window.requestAnimationFrame(()=>window.setTimeout(()=>svg.classList.remove('is-running'),650));
}
function renderReadout(values){
 layerReadout.replaceChildren();
 values.forEach((items,index)=>{
  const card=document.createElement('article');card.className='neural-layer-card';
  const header=document.createElement('header'),label=document.createElement('span'),count=document.createElement('b');
  label.textContent=String(index+1).padStart(2,'0')+' / '+(index===0?'INPUT':index===values.length-1?'OUTPUT':'HIDDEN');count.textContent=items.length+' neurons';header.append(label,count);
  const text=document.createElement('p');text.textContent=items.map((value,n)=>(index===0?'x':index===values.length-1?'y':'h')+(n+1)+' = '+value.toFixed(4)).join(' · ');
  card.append(header,text);layerReadout.append(card);
 });
}
function runPass(animate){
 const values=calculate();render(values,animate);renderReadout(values);outputValue.textContent=values[values.length-1][0].toFixed(4);
 document.getElementById('outputDescription').textContent=activationName()+' output after '+(layerSizes.length-1)+' weighted layer(s). This is a raw activation, not a calibrated probability.';
 document.getElementById('inputOneValue').textContent=Number(inputOne.value).toFixed(1);document.getElementById('inputTwoValue').textContent=Number(inputTwo.value).toFixed(1);
 document.getElementById('networkInstructions').textContent='Connection colour indicates weight sign; line thickness reflects absolute weight. Values inside nodes are activations.';
}
function configure(){
 layerSizes=architectureInput.value.split('-').map(Number);makeWeights();
 neuronCount.textContent=String(layerSizes.reduce((sum,n)=>sum+n,0));
 weightCount.textContent=String(layerSizes.slice(0,-1).reduce((sum,n,index)=>sum+n*layerSizes[index+1],0));
 document.getElementById('layerSummary').textContent=layerSizes.length+' layers · '+activationName();runPass(false);
}
[inputOne,inputTwo].forEach(input=>input.addEventListener('input',()=>{runPass(false);status.textContent='Inputs updated. Run a forward pass to replay the signal through the network.'}));
architectureInput.addEventListener('change',()=>{configure();status.textContent='Architecture changed. A fresh fixed weight set has been generated for this shape.'});
activationInput.addEventListener('change',()=>{document.getElementById('layerSummary').textContent=layerSizes.length+' layers · '+activationName();runPass(false);status.textContent=activationName()+' applied to the hidden and output neurons.'});
document.getElementById('newWeights').addEventListener('click',()=>{seed+=1;makeWeights();runPass(false);status.textContent='New deterministic weights generated. Run a pass to inspect the changed activations.'});
document.getElementById('runForward').addEventListener('click',()=>{runPass(true);status.textContent='Forward pass complete · '+layerSizes.length+' layers · '+weightCount.textContent+' connections.'});
configure();
})();