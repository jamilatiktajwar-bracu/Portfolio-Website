(()=>{'use strict';
const groups=[...document.querySelectorAll('.nav-group')];
groups.forEach(g=>g.addEventListener('toggle',()=>{if(g.open)groups.forEach(o=>{if(o!==g)o.open=false;});}));
document.addEventListener('click',e=>{if(!e.target.closest('.nav-group'))groups.forEach(g=>g.open=false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape')groups.forEach(g=>g.open=false);});
})();
