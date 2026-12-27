'use strict';
/* The Dimension Engine — a software 3D renderer written from scratch.
   No WebGL, no library: rotation matrices, perspective division,
   back-face culling, painter's-algorithm depth sort and flat shading,
   all in vanilla JS on a 2D canvas. Pure core is unit-tested in Node. */
const DimensionCore=(()=>{
 const TAU=Math.PI*2;
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const norm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l];};
 const rotate=(p,rx,ry,rz)=>{
  let[x,y,z]=p;const cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry),cz=Math.cos(rz),sz=Math.sin(rz);
  [y,z]=[y*cx-z*sx,y*sx+z*cx];[x,z]=[x*cy+z*sy,-x*sy+z*cy];[x,y]=[x*cz-y*sz,x*sz+y*cz];
  return[x,y,z];
 };
 const project=(p,fov,dist,w,h)=>{const s=fov/(dist+p[2]);return[w/2+p[0]*s,h/2-p[1]*s,s];};
 const faceNormal=(v,f)=>norm(cross(sub(v[f[1]],v[f[0]]),sub(v[f[2]],v[f[0]])));
 const LIGHT=norm([-0.55,0.75,-0.65]);
 const shade=(n)=>clamp(0.16+0.84*Math.max(0,dot(n,LIGHT)),0,1);
 /* Mesh builders: every vertex/face below is generated, never loaded. */
 const box=(cx,cy,cz,sx,sy,sz,hue)=>{const x=sx/2,y=sy/2,z=sz/2;
  const v=[[cx-x,cy-y,cz-z],[cx+x,cy-y,cz-z],[cx+x,cy+y,cz-z],[cx-x,cy+y,cz-z],
           [cx-x,cy-y,cz+z],[cx+x,cy-y,cz+z],[cx+x,cy+y,cz+z],[cx-x,cy+y,cz+z]];
  const f=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[3,0,4,7]].map(q=>({q,hue}));
  return{v,f};};
 const merge=parts=>{const v=[],f=[];for(const p of parts){const o=v.length;v.push(...p.v);
  for(const face of p.f)f.push({q:face.q.map(i=>i+o),hue:face.hue});}return{v,f};};
 const icosahedron=()=>{const t=(1+Math.sqrt(5))/2;let v=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(p=>norm(p).map(c=>c*1.35));
  let f=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  /* One subdivision pass: 20 faces become 80, midpoint cache shared. */
  const cache=new Map(),mid=(a,b)=>{const k=a<b?a+'_'+b:b+'_'+a;
   if(!cache.has(k)){cache.set(k,v.length);v.push(norm([(v[a][0]+v[b][0])/2,(v[a][1]+v[b][1])/2,(v[a][2]+v[b][2])/2]).map(c=>c*1.35));}
   return cache.get(k);};
  const out=[];for(const[a,b,c]of f){const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
   out.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]);}
  return{v,f:out.map((q,i)=>({q,hue:150+(i%5)*14}))};};
 const torusKnot=()=>{const seg=140,ring=10,v=[],f=[];
  const centre=t=>{const r=0.95+0.34*Math.cos(3*t);return[r*Math.cos(2*t),r*Math.sin(2*t),0.34*Math.sin(3*t)];};
  for(let i=0;i<seg;i++){const t=i/seg*TAU,c=centre(t),n=centre(t+0.01);
   const tan=norm(sub(n,c)),side=norm(cross(tan,[0,0,1])),up=cross(side,tan);
   for(let j=0;j<ring;j++){const a=j/ring*TAU,R=0.21;
    v.push([c[0]+R*(Math.cos(a)*side[0]+Math.sin(a)*up[0]),
            c[1]+R*(Math.cos(a)*side[1]+Math.sin(a)*up[1]),
            c[2]+R*(Math.cos(a)*side[2]+Math.sin(a)*up[2])]);}}
  for(let i=0;i<seg;i++)for(let j=0;j<ring;j++){const a=i*ring+j,b=((i+1)%seg)*ring+j,
   c=((i+1)%seg)*ring+(j+1)%ring,d=i*ring+(j+1)%ring;
   f.push({q:[a,b,c,d],hue:265+Math.round(60*Math.sin(i/seg*TAU))});}
  return{v,f};};
 const metroTrain=()=>{const parts=[];
  parts.push(box(0,0.12,0,3.1,0.78,0.92,38));            /* body — Metro amber */
  parts.push(box(0,0.62,0,2.9,0.24,0.8,44));             /* roof */
  parts.push(box(1.62,0.05,0,0.28,0.62,0.84,30));        /* nose */
  for(let i=-2;i<=2;i++){parts.push(box(i*0.56,0.26,0.47,0.4,0.34,0.03,195));
   parts.push(box(i*0.56,0.26,-0.47,0.4,0.34,0.03,195));} /* windows */
  parts.push(box(0,-0.34,0,2.7,0.16,0.7,210));           /* skirt */
  for(const bx of[-1.05,1.05])for(const bz of[-0.3,0.3])
   parts.push(box(bx,-0.52,bz,0.5,0.22,0.18,220));       /* bogies */
  parts.push(box(0,0.86,0,0.7,0.1,0.3,160));             /* pantograph base */
  return merge(parts);};
 const neuralLattice=()=>{const layers=[3,5,5,2],parts=[],nodes=[];
  layers.forEach((n,li)=>{const x=(li-(layers.length-1)/2)*1.05;
   for(let i=0;i<n;i++){const y=(i-(n-1)/2)*0.62,z=((i+li)%2?0.28:-0.28);
    nodes.push({x,y,z,li});parts.push(box(x,y,z,0.24,0.24,0.24,150+li*45));}});
  const mesh=merge(parts),edges=[];
  for(let i=0;i<nodes.length;i++)for(let j=0;j<nodes.length;j++)
   if(nodes[j].li===nodes[i].li+1)edges.push([i,j]);
  mesh.edges=edges;mesh.nodes=nodes;return mesh;};
 const terrain=()=>{const n=26,v=[],f=[];
  for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){const x=(i/n-0.5)*3.4,z=(j/n-0.5)*3.4;
   v.push([x,0.42*Math.sin(x*1.7)*Math.cos(z*1.5)+0.2*Math.sin((x+z)*2.6),z]);}
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){const a=i*(n+1)+j,b=a+n+1;
   f.push({q:[a,b,b+1,a+1],hue:150});}
  return{v,f};};
 const MESHES={icosahedron:{label:'Icosahedron',build:icosahedron,note:'20 faces subdivided to 80 — every midpoint projected back onto the sphere.'},
  knot:{label:'Torus knot',build:torusKnot,note:'A (2,3) torus knot swept as a tube: 140 rings × 10 sides, generated per frame zero times — built once, rotated forever.'},
  metro:{label:'Dhaka Metro train',build:metroTrain,note:'Nineteen boxes: body, roof, nose, ten windows, bogies. The Metro Dash 3D train, rebuilt as raw geometry.'},
  neural:{label:'Neural lattice',build:neuralLattice,note:'A 3-5-5-2 network as solid nodes with every connection drawn — the Neural Lab, given depth.'},
  terrain:{label:'Heightfield terrain',note:'676 quads of summed sine waves. Flat shading turns the maths into mountains.',build:terrain}};
 const buildMesh=name=>(MESHES[name]||MESHES.icosahedron).build();
 /* One frame of the pipeline, pure: rotate → cull → shade → sort → project. */
 const renderFrame=(mesh,state,w,h)=>{
  const{rx,ry,rz=0,fov=520,dist=4.6,explode=0,mode='solid'}=state;
  const rot=mesh.v.map(p=>rotate(p,rx,ry,rz));
  const drawn=[];let culled=0;
  for(const face of mesh.f){
   let pts=face.q.map(i=>rot[i]);
   if(explode>0){const c=[0,1,2].map(k=>pts.reduce((s,p)=>s+p[k],0)/pts.length);
    pts=pts.map(p=>p.map((v,k)=>v+c[k]*explode*0.55));}
   const n=faceNormal(pts,[0,1,2]);
   const centre=[0,1,2].map(k=>pts.reduce((s,p)=>s+p[k],0)/pts.length);
   const facing=dot(n,norm(centre))>=0?n:n.map(c=>-c);
   if(mode!=='wire'&&mode!=='points'&&facing[2]>0.02&&explode<0.05){culled++;continue;}
   drawn.push({pts:pts.map(p=>project(p,fov,dist,w,h)),depth:centre[2],
    light:shade(facing),hue:face.hue});
  }
  drawn.sort((a,b)=>b.depth-a.depth); /* painter: far faces first */
  const points=mode==='points'?rot.map(p=>project(p,fov,dist,w,h)):[];
  const edges=(mesh.edges||[]).map(([a,b])=>{
   const A=mesh.nodes[a],B=mesh.nodes[b];
   return[project(rotate([A.x,A.y,A.z],rx,ry,rz),fov,dist,w,h),
          project(rotate([B.x,B.y,B.z],rx,ry,rz),fov,dist,w,h)];});
  return{drawn,culled,points,edges,vertices:mesh.v.length,faces:mesh.f.length};
 };
 const sanitiseState=(raw)=>{const s=raw||{};
  return{mesh:MESHES[s.mesh]?s.mesh:'icosahedron',
   mode:['solid','wire','xray','points'].includes(s.mode)?s.mode:'solid'};};
 return{clamp,rotate,project,faceNormal,shade,buildMesh,renderFrame,sanitiseState,
  meshNames:Object.keys(MESHES),MESHES};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=DimensionCore;
if(typeof document!=='undefined'){
 const $=s=>document.querySelector(s);
 const canvas=$('#dimCanvas'),ctx=canvas.getContext('2d');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const params=new URLSearchParams(location.search);
 const init=DimensionCore.sanitiseState({mesh:params.get('mesh'),mode:params.get('mode')});
 const state={mesh:init.mesh,mode:init.mode,rx:-0.42,ry:0.6,rz:0,dist:4.6,
  fov:520,explode:0,spin:reduced?0:0.45,playing:!reduced,grid:true};
 let mesh=DimensionCore.buildMesh(state.mesh),raf=0,last=0,fps=0,visible=true;
 const els={note:$('#dimNote'),stats:$('#dimStats'),status:$('#dimStatus'),
  rot:$('#dimRot'),fps:$('#dimFps')};
 const dark=()=>document.documentElement.dataset.theme!=='light';
 function size(){const r=canvas.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);
  canvas.width=Math.max(280,Math.round(r.width*dpr));
  canvas.height=Math.max(280,Math.round(r.height*dpr));}
 function draw(){
  const w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);
  const dpr=Math.min(2,devicePixelRatio||1);
  if(state.grid){ctx.lineWidth=1;
   for(let i=-4;i<=4;i++){const a=DimensionCore.project(DimensionCore.rotate([i*0.5,-1.55,-2],state.rx,state.ry,0),state.fov*dpr,state.dist,w,h);
     const b=DimensionCore.project(DimensionCore.rotate([i*0.5,-1.55,2],state.rx,state.ry,0),state.fov*dpr,state.dist,w,h);
     const c=DimensionCore.project(DimensionCore.rotate([-2,-1.55,i*0.5],state.rx,state.ry,0),state.fov*dpr,state.dist,w,h);
     const e=DimensionCore.project(DimensionCore.rotate([2,-1.55,i*0.5],state.rx,state.ry,0),state.fov*dpr,state.dist,w,h);
     ctx.strokeStyle=dark()?'rgba(120,220,190,.13)':'rgba(30,90,70,.16)';
     ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.moveTo(c[0],c[1]);ctx.lineTo(e[0],e[1]);ctx.stroke();}}
  const frame=DimensionCore.renderFrame(mesh,{...state,fov:state.fov*dpr},w,h);
  ctx.lineJoin='round';
  for(const[e1,e2]of frame.edges){ctx.strokeStyle=dark()?'rgba(150,230,200,.4)':'rgba(25,100,75,.45)';
   ctx.lineWidth=1.1*dpr;ctx.beginPath();ctx.moveTo(e1[0],e1[1]);ctx.lineTo(e2[0],e2[1]);ctx.stroke();}
  for(const face of frame.drawn){
   ctx.beginPath();face.pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();
   if(state.mode==='wire'){ctx.strokeStyle=`hsla(${face.hue},85%,${dark()?68:38}%,.85)`;
    ctx.lineWidth=1.2*dpr;ctx.stroke();}
   else if(state.mode!=='points'){
    const l=dark()?8+face.light*52:26+face.light*46;
    ctx.fillStyle=`hsl(${face.hue},${dark()?62:58}%,${l}%)`;ctx.fill();
    if(state.mode==='xray'){ctx.strokeStyle=`hsla(${face.hue},90%,${dark()?78:30}%,.9)`;
     ctx.lineWidth=1*dpr;ctx.stroke();}}}
  if(state.mode==='points')for(const p of frame.points){
   ctx.fillStyle=dark()?'rgba(170,240,210,.9)':'rgba(20,110,80,.9)';
   ctx.beginPath();ctx.arc(p[0],p[1],Math.max(1.2,p[2]*0.006)*dpr,0,7);ctx.fill();}
  els.stats.textContent=`${frame.vertices} vertices · ${frame.faces} faces · ${frame.drawn.length} drawn · ${frame.culled} culled`;
  const deg=r=>((r*180/Math.PI)%360).toFixed(0).padStart(3,'0')+'°';
  els.rot.textContent=`X ${deg(state.rx)} · Y ${deg(state.ry)} · Z ${deg(state.rz)}`;
  return frame;
 }
 function loop(t){if(!visible){raf=0;return;}
  const dt=Math.min(64,t-(last||t));last=t;
  if(dt>0)fps=fps?fps*0.9+(1000/dt)*0.1:1000/dt;
  if(state.playing){state.ry+=state.spin*dt/1000;state.rx+=state.spin*0.32*dt/1000;}
  draw();els.fps.textContent=state.playing?Math.round(fps)+' FPS':'PAUSED';
  raf=requestAnimationFrame(loop);}
 const kick=()=>{if(!raf&&visible){last=0;raf=requestAnimationFrame(loop);}};
 function announce(){els.note.textContent=DimensionCore.MESHES[state.mesh].note;
  els.status.textContent=`${DimensionCore.MESHES[state.mesh].label}, ${state.mode} mode. Drag to rotate, arrow keys work too.`;
  const url=new URL(location.href);url.searchParams.set('mesh',state.mesh);
  url.searchParams.set('mode',state.mode);history.replaceState(null,'',url);}
 document.querySelectorAll('[data-mesh]').forEach(btn=>{
  btn.setAttribute('aria-pressed',String(btn.dataset.mesh===state.mesh));
  btn.addEventListener('click',()=>{state.mesh=btn.dataset.mesh;
   mesh=DimensionCore.buildMesh(state.mesh);
   document.querySelectorAll('[data-mesh]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
   announce();draw();kick();});});
 document.querySelectorAll('[data-mode]').forEach(btn=>{
  btn.setAttribute('aria-pressed',String(btn.dataset.mode===state.mode));
  btn.addEventListener('click',()=>{state.mode=btn.dataset.mode;
   document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
   announce();draw();kick();});});
 const bind=(id,key,fmt)=>{const input=$(id),out=$(id+'Out');
  input.addEventListener('input',()=>{state[key]=Number(input.value);
   if(out)out.textContent=fmt(state[key]);draw();kick();});};
 bind('#dimFov','fov',v=>Math.round(v/10)+'°');
 bind('#dimExplode','explode',v=>Math.round(v*100)+'%');
 bind('#dimSpin','spin',v=>v.toFixed(2)+' rad/s');
 $('#dimPlay').addEventListener('click',e=>{state.playing=!state.playing;
  e.currentTarget.textContent=state.playing?'Pause rotation':'Resume rotation';
  e.currentTarget.setAttribute('aria-pressed',String(!state.playing));kick();draw();});
 $('#dimGrid').addEventListener('click',e=>{state.grid=!state.grid;
  e.currentTarget.setAttribute('aria-pressed',String(state.grid));draw();});
 $('#dimReset').addEventListener('click',()=>{Object.assign(state,{rx:-0.42,ry:0.6,rz:0,dist:4.6,explode:0});
  $('#dimExplode').value='0';$('#dimExplodeOut').textContent='0%';draw();kick();});
 let drag=null;
 canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};
  canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!drag)return;
  state.ry+=(e.clientX-drag.x)*0.008;state.rx+=(e.clientY-drag.y)*0.008;
  state.rx=DimensionCore.clamp(state.rx,-1.45,1.45);
  drag={x:e.clientX,y:e.clientY};draw();});
 const endDrag=()=>{drag=null;};
 canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
 canvas.addEventListener('wheel',e=>{e.preventDefault();
  state.dist=DimensionCore.clamp(state.dist+Math.sign(e.deltaY)*0.25,3.1,7.5);draw();},{passive:false});
 canvas.addEventListener('keydown',e=>{const step=e.shiftKey?0.3:0.12;let used=true;
  if(e.key==='ArrowLeft')state.ry-=step;else if(e.key==='ArrowRight')state.ry+=step;
  else if(e.key==='ArrowUp')state.rx-=step;else if(e.key==='ArrowDown')state.rx+=step;
  else if(e.key==='+'||e.key==='=')state.dist=DimensionCore.clamp(state.dist-0.25,3.1,7.5);
  else if(e.key==='-')state.dist=DimensionCore.clamp(state.dist+0.25,3.1,7.5);
  else if(e.key===' '){state.playing=!state.playing;}
  else used=false;
  if(used){e.preventDefault();state.rx=DimensionCore.clamp(state.rx,-1.45,1.45);draw();kick();}});
 new IntersectionObserver(en=>{visible=en[0].isIntersecting;if(visible)kick();}).observe(canvas);
 document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(visible)kick();});
 new MutationObserver(()=>draw()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 addEventListener('resize',()=>{size();draw();});
 if(reduced){$('#dimPlay').textContent='Resume rotation';$('#dimSpin').value='0.45';}
 size();announce();draw();kick();
}
