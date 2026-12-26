(() => {
'use strict';
function normalizeHex(value){
  const raw=String(value??'').trim();
  if(/^#[0-9a-f]{6}$/i.test(raw))return raw.toUpperCase();
  if(/^#[0-9a-f]{3}$/i.test(raw))return '#'+raw.slice(1).split('').map(part=>part+part).join('').toUpperCase();
  return null;
}
function rgbFromHex(value){
  const hex=normalizeHex(value);
  if(!hex)throw new TypeError('Expected a HEX colour such as #336699.');
  return [1,3,5].map(index=>parseInt(hex.slice(index,index+2),16));
}
function luminance(value){
  const [red,green,blue]=rgbFromHex(value).map(channel=>{
    const s=channel/255;
    return s<=0.04045?s/12.92:Math.pow((s+0.055)/1.055,2.4);
  });
  return 0.2126*red+0.7152*green+0.0722*blue;
}
function contrastRatio(foreground,background){
  const first=luminance(foreground),second=luminance(background);
  return (Math.max(first,second)+0.05)/(Math.min(first,second)+0.05);
}
function hexFromRgb(rgb){
  return '#'+rgb.map(value=>Math.max(0,Math.min(255,Math.round(value))).toString(16).padStart(2,'0')).join('').toUpperCase();
}
function findAccessibleForeground(foreground,background,minimum=4.5){
  const original=rgbFromHex(foreground),base=normalizeHex(background);
  if(contrastRatio(foreground,base)>=minimum)return normalizeHex(foreground);
  const candidates=[];
  for(const target of [[0,0,0],[255,255,255]]){
    const end=hexFromRgb(target);
    if(contrastRatio(end,base)<minimum)continue;
    let low=0,high=1;
    for(let step=0;step<32;step++){
      const middle=(low+high)/2;
      const candidate=hexFromRgb(original.map((value,index)=>value+(target[index]-value)*middle));
      if(contrastRatio(candidate,base)>=minimum)high=middle;else low=middle;
    }
    const rgb=original.map((value,index)=>value+(target[index]-value)*high);
    const color=hexFromRgb(rgb);
    const distance=rgb.reduce((sum,value,index)=>sum+Math.pow(value-original[index],2),0);
    candidates.push({color,distance});
  }
  if(!candidates.length)throw new RangeError('No accessible text colour found for this background.');
  candidates.sort((a,b)=>a.distance-b.distance);
  return candidates[0].color;
}
if(typeof module!=='undefined'&&module.exports){
  module.exports={normalizeHex,contrastRatio,findAccessibleForeground};
  return;
}
const $=selector=>document.querySelector(selector);
const state={foreground:'#F3F7F4',background:'#0B1216'};
const controls={
  foregroundPicker:$('#foregroundPicker'),foregroundHex:$('#foregroundHex'),
  backgroundPicker:$('#backgroundPicker'),backgroundHex:$('#backgroundHex')
};
const preview=$('#contrastPreview'),ratioOutput=$('#contrastRatio'),summary=$('#contrastSummary');
const cssSnippet=$('#contrastCssSnippet'),copyStatus=$('#contrastCopyStatus');
const presets=Array.from(document.querySelectorAll('[data-fg][data-bg]'));
const checks=[
  {key:'aa-normal',id:'checkAaNormal',label:'WCAG AA normal text',minimum:4.5},
  {key:'aa-large',id:'checkAaLarge',label:'WCAG AA large text',minimum:3},
  {key:'aaa-normal',id:'checkAaaNormal',label:'WCAG AAA normal text',minimum:7},
  {key:'aaa-large',id:'checkAaaLarge',label:'WCAG AAA large text',minimum:4.5}
];
function announce(message){copyStatus.textContent=message}
function syncUrl(){
  const url=new URL(window.location.href);
  url.searchParams.set('fg',state.foreground.slice(1));
  url.searchParams.set('bg',state.background.slice(1));
  window.history.replaceState(window.history.state,'',url);
}
function updatePreview(){
  preview.style.setProperty('--preview-bg',state.background);
  preview.style.setProperty('--preview-fg',state.foreground);
  $('#previewForeground').textContent=state.foreground;
  $('#previewBackground').textContent=state.background;
  $('#foregroundSwatch').style.setProperty('--swatch',state.foreground);
  $('#backgroundSwatch').style.setProperty('--swatch',state.background);
}
function render(){
  const ratio=contrastRatio(state.foreground,state.background);
  ratioOutput.textContent=ratio.toFixed(2)+':1';
  const scaleMarker=document.getElementById('contrastScaleMarker');
  if(scaleMarker)scaleMarker.style.setProperty('--at',(((ratio-1)/20)*100).toFixed(2)+'%');
  const results=checks.map(check=>{
    const pass=ratio>=check.minimum;
    const card=document.querySelector('[data-check="'+check.key+'"]');
    const result=document.getElementById(check.id);
    card.dataset.state=pass?'pass':'fail';
    result.textContent=pass?'PASS':'FAIL';
    result.setAttribute('aria-label',check.label+': '+(pass?'pass':'fail'));
    return {...check,pass};
  });
  const passed=results.filter(item=>item.pass);
  summary.textContent=passed.length===checks.length
    ?'This pair passes all four text contrast thresholds.'
    :passed.length
      ?'Passes '+passed.map(item=>item.label).join(', ')+'. Adjust the foreground to meet the remaining levels.'
      :'This pair does not meet the listed text contrast thresholds. Try a preset or use the AA suggestion.';
  cssSnippet.textContent='color: '+state.foreground+';\nbackground-color: '+state.background+';';
  updatePreview();
  presets.forEach(button=>{
    const active=button.dataset.fg.toUpperCase()===state.foreground&&button.dataset.bg.toUpperCase()===state.background;
    button.setAttribute('aria-pressed',String(active));
  });
  $('#suggestAccessible').disabled=ratio>=4.5;
}
function applyPair(foreground,background,updateUrl=true){
  const fg=normalizeHex(foreground),bg=normalizeHex(background);
  if(!fg||!bg)return false;
  state.foreground=fg;state.background=bg;
  controls.foregroundPicker.value=fg;controls.foregroundHex.value=fg;
  controls.backgroundPicker.value=bg;controls.backgroundHex.value=bg;
  controls.foregroundHex.setAttribute('aria-invalid','false');
  controls.backgroundHex.setAttribute('aria-invalid','false');
  render();
  if(updateUrl)syncUrl();
  return true;
}
function attachColorControls(key){
  const picker=controls[key+'Picker'],hex=controls[key+'Hex'];
  picker.addEventListener('input',()=>{
    state[key]=normalizeHex(picker.value);hex.value=state[key];
    hex.setAttribute('aria-invalid','false');render();syncUrl();
  });
  hex.addEventListener('input',()=>{
    const value=normalizeHex(hex.value);
    hex.setAttribute('aria-invalid',String(!value));
    if(!value){announce('Enter a six-digit HEX colour such as #336699.');return}
    state[key]=value;picker.value=value;render();syncUrl();
  });
  hex.addEventListener('blur',()=>{
    if(hex.getAttribute('aria-invalid')==='true')hex.value=state[key];
    hex.setAttribute('aria-invalid','false');
  });
}
attachColorControls('foreground');
attachColorControls('background');
presets.forEach(button=>button.addEventListener('click',()=>{
  applyPair(button.dataset.fg,button.dataset.bg);
  announce('Loaded the '+button.textContent.trim()+' preset.');
}));
$('#swapColours').addEventListener('click',()=>{
  applyPair(state.background,state.foreground);
  announce('Foreground and background colours swapped.');
});
$('#resetColours').addEventListener('click',()=>{
  applyPair('#F3F7F4','#0B1216');
  announce('Default colour pair restored.');
});
$('#suggestAccessible').addEventListener('click',()=>{
  try{
    const suggested=findAccessibleForeground(state.foreground,state.background,4.5);
    applyPair(suggested,state.background);
    announce('Suggested '+suggested+' for WCAG AA normal text. Check the preview and all result levels.');
  }catch(error){announce(error.message||'A text colour suggestion is unavailable.')}
});
async function copyText(value,success){
  try{
    if(!navigator.clipboard?.writeText)throw new Error('Clipboard access is unavailable.');
    await navigator.clipboard.writeText(value);
    announce(success);
  }catch{announce('Copy is unavailable here. Select and copy the visible value manually.')}
}
$('#copyCss').addEventListener('click',()=>copyText(cssSnippet.textContent,'CSS colour pair copied.'));
$('#copyShareLink').addEventListener('click',()=>copyText(window.location.href,'Shareable colour-pair link copied.'));
const params=new URLSearchParams(window.location.search);
const initialForeground=normalizeHex('#'+(params.get('fg')||''))||state.foreground;
const initialBackground=normalizeHex('#'+(params.get('bg')||''))||state.background;
applyPair(initialForeground,initialBackground,false);
render();
})();