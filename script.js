(() => {
 'use strict';
 // Command palette 2.0 fuzzy core (pure; unit-tested in Node via module.exports).
 const paletteFuzzy=(query,text)=>{
  const q=String(query||'').toLowerCase(),t=String(text||'').toLowerCase();
  if(!q)return{score:0,indices:[]};
  let qi=0,score=0,prev=-2;const indices=[];
  for(let i=0;i<t.length&&qi<q.length;i++){
   if(t[i]!==q[qi])continue;
   let gain=10;
   if(i===0||/[^a-z0-9]/.test(t[i-1]))gain+=18; // word-start bonus
   if(i===prev+1)gain+=14; // consecutive bonus
   if(prev>=0)gain-=Math.min(8,i-prev-1); // gap penalty
   score+=gain;indices.push(i);prev=i;qi++;
  }
  return qi===q.length?{score,indices}:null;
 };
 const paletteRank=(query,entries)=>{
  const terms=String(query||'').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if(!terms.length)return entries.map(entry=>({entry,score:0,indices:[]}));
  const ranked=[];
  for(const entry of entries){
   let total=0;const indices=new Set();let ok=true;
   for(const term of terms){
    const inName=paletteFuzzy(term,entry.name);
    const inHay=paletteFuzzy(term,entry.name+' '+entry.detail+' '+entry.keywords+' '+entry.group);
    if(!inHay){ok=false;break}
    total+=inName?inName.score*3:inHay.score;
    if(inName)inName.indices.forEach(i=>indices.add(i));
   }
   if(ok)ranked.push({entry,score:total,indices:[...indices].sort((a,b)=>a-b)});
  }
  return ranked.sort((a,b)=>b.score-a.score||a.entry.name.localeCompare(b.entry.name));
 };
 const paletteSanitizeRecents=(value,validHrefs)=>{
  if(!Array.isArray(value))return[];
  const seen=new Set(),out=[];
  for(const href of value){
   if(typeof href!=='string'||seen.has(href)||!validHrefs.includes(href))continue;
   seen.add(href);out.push(href);if(out.length>=5)break;
  }
  return out;
 };
 // Halo Field core (pure; unit-tested in Node): magnetic pull + cursor verb.
 const haloMagnetic=(dx,dy,strength=.28,max=10)=>{
  let x=dx*strength,y=dy*strength;const d=Math.hypot(x,y);
  if(d>max&&d>0){x=x/d*max;y=y/d*max}
  return{x:Math.round(x*100)/100,y:Math.round(y*100)/100};
 };
 const haloVerb=(kind,custom)=>{
  if(custom)return String(custom).slice(0,10).toUpperCase();
  return {a:'GO',button:'PRESS',input:'TYPE',textarea:'TYPE',select:'PICK'}[kind]||'';
 };

 // Thumb Deck core (pure; unit-tested in Node): which dock lamp is lit.
 // Lamps mirror the site map sections: Home · Work · Labs · Story · Proof · Contact.
 const thumbDeckSection=(page)=>{
  const p=String(page||'').split('/').pop().toLowerCase();
  if(p===''||p==='index.html')return 'home';
  if(['projects.html','nexa-machine.html','storyspace.html','mac-os.html','metro-dash.html'].includes(p))return 'work';
  if(['labs.html','playground.html','ml-lab.html','neural-lab.html','algorithms.html','data-structures.html','architecture.html','dimension.html','contrast.html','focus.html','dashboard.html','analytics.html','workbench.html'].includes(p))return 'labs';
  if(['about.html','journey.html','timeline.html','notebook.html'].includes(p))return 'story';
  if(['technologies.html','deep-dives.html','gallery.html','changelog.html','resume.html','live.html'].includes(p))return 'proof';
  if(p==='contact.html')return 'contact';
  return null;
 };
 if(typeof module!=='undefined'&&module.exports)module.exports={paletteFuzzy,paletteRank,paletteSanitizeRecents,haloMagnetic,haloVerb,thumbDeckSection};
 if(typeof document==='undefined')return;
 const $=(selector,scope=document)=>scope.querySelector(selector);
 const $$=(selector,scope=document)=>Array.from(scope.querySelectorAll(selector));
 const root=document.documentElement;
  // Align fixed UI to the usable viewport when classic scrollbars widen the layout viewport.
  const syncFixedViewportUI=()=>{
   const viewportWidth=Math.min(root.clientWidth||window.innerWidth,Math.round(window.visualViewport?.width||window.innerWidth));
   const viewportGutter=Math.max(0,window.innerWidth-viewportWidth);
   const pageNoise=$('.page-noise');
   if(pageNoise){pageNoise.style.width=viewportWidth+'px';pageNoise.style.right='auto'}
   const backTop=$('#backTop');
   if(backTop)backTop.style.right=(22+viewportGutter)+'px';
   const commandOverlay=$('#commandOverlay');
   if(commandOverlay)commandOverlay.style.right=viewportGutter+'px';
   const notice=$('.connection-notice');
   if(notice)notice.style.left=(viewportWidth/2)+'px';
  };
  syncFixedViewportUI();
  window.addEventListener('resize',syncFixedViewportUI,{passive:true});
  window.visualViewport?.addEventListener('resize',syncFixedViewportUI,{passive:true});
 // Keep the non-JavaScript layout usable if initialization encounters an error.
 const restoreStaticLayout=()=>{
  /* Never tear down a wired-up nav because some other script errored:
     removing js-enabled expands the site map into the header. */
  if(root.classList.contains('js-enabled')){$$('.reveal').forEach(item=>item.classList.add('in-view'));return}
  root.classList.remove('js-enabled','has-reveal');
  $$('.reveal').forEach(item=>item.classList.add('in-view'));
  $('.page-intro')?.classList.remove('intro-ready');
  document.body?.classList.remove('page-leaving','menu-open','command-open','shortcut-open');
 };
 window.addEventListener('error',restoreStaticLayout);
 window.addEventListener('unhandledrejection',restoreStaticLayout);
 let enableRevealEnhancement=false;
 const mediaMatches=query=>{try{return window.matchMedia?.(query).matches??false}catch{return false}};
 const reduceMotion=mediaMatches('(prefers-reduced-motion: reduce)');
 const finePointer=mediaMatches('(hover: hover) and (pointer: fine)');

 // Active page and shared footer.
 const rawPath=window.location.pathname.split('/').pop()||'index.html';
 let pathName=rawPath;
 try{pathName=decodeURIComponent(rawPath)}catch{/* Keep the raw path on malformed URL encoding. */}
 const currentPage=pathName.toLowerCase().endsWith('.html')?pathName.toLowerCase():'index.html';
 const sharedNavMenu=$('#navMenu');
 const dashboardNavLink=sharedNavMenu?.querySelector('a[href="dashboard.html"]');
 if(dashboardNavLink&&!sharedNavMenu.querySelector('a[href="architecture.html"]')){
  const architectureNavLink=document.createElement('a');
  architectureNavLink.href='architecture.html';
  architectureNavLink.textContent='Architecture';
  dashboardNavLink.insertAdjacentElement('afterend',architectureNavLink);
 }
 const architectureNavLink=sharedNavMenu?.querySelector('a[href="architecture.html"]');
 if(architectureNavLink&&!sharedNavMenu.querySelector('a[href="playground.html"]')){
  const playgroundNavLink=document.createElement('a');
  playgroundNavLink.href='playground.html';
  playgroundNavLink.textContent='Playground';
  architectureNavLink.insertAdjacentElement('afterend',playgroundNavLink);
 }
 const playgroundNavLink=sharedNavMenu?.querySelector('a[href="playground.html"]');
 if(playgroundNavLink&&!sharedNavMenu.querySelector('a[href="timeline.html"]')){
  const timelineNavLink=document.createElement('a');
  timelineNavLink.href='timeline.html';
  timelineNavLink.textContent='Timeline';
  playgroundNavLink.insertAdjacentElement('afterend',timelineNavLink);
 }
 const timelineNavLink=sharedNavMenu?.querySelector('a[href="timeline.html"]');
 if(timelineNavLink&&!sharedNavMenu.querySelector('a[href="contrast.html"]')){
  const contrastNavLink=document.createElement('a');
  contrastNavLink.href='contrast.html';
  contrastNavLink.textContent='Contrast Studio';
  timelineNavLink.insertAdjacentElement('afterend',contrastNavLink);
 }
 const contrastLink=sharedNavMenu?.querySelector('a[href="contrast.html"]');
 if(contrastLink&&!sharedNavMenu.querySelector('a[href="workbench.html"]')){
  const workbenchLink=document.createElement('a');
  workbenchLink.href='workbench.html';
  workbenchLink.textContent='Workbench';
  contrastLink.insertAdjacentElement('afterend',workbenchLink);
 }
 const sharedWorkbenchLink=sharedNavMenu?.querySelector('a[href="workbench.html"]');
 if(sharedWorkbenchLink&&!sharedNavMenu.querySelector('a[href="neural-lab.html"]')){
  const neuralLabLink=document.createElement('a');
  neuralLabLink.href='neural-lab.html';
  neuralLabLink.textContent='Neural Network Lab';
  sharedWorkbenchLink.insertAdjacentElement('afterend',neuralLabLink);
 }
 $$('#navMenu a[href]').forEach(link=>{
  if(link.getAttribute('href')===currentPage)link.setAttribute('aria-current','page');
  else if(link.getAttribute('aria-current')==='page')link.removeAttribute('aria-current');
 });
 $$('.footer-link-group a[href]').forEach(link=>{
  const href=link.getAttribute('href');
  if(href===currentPage)link.setAttribute('aria-current','page');
  else if(link.getAttribute('aria-current')==='page')link.removeAttribute('aria-current');
 });
 const commandPageLinks=$$('.command-item[href]');
 commandPageLinks.forEach(link=>{
  if(link.getAttribute('href')===currentPage)link.setAttribute('aria-current','page');
  else link.removeAttribute('aria-current');
 });
 const currentYear=String(new Date().getFullYear());
 const year=$('#year'),commandYear=$('#commandYear');
 if(year)year.textContent=currentYear;
 if(commandYear)commandYear.textContent=currentYear;

 // Theme: saved visitor choice takes priority over the operating-system preference.
 const themeToggle=$('#themeToggle'),themeMeta=$('#themeColorMeta'),themeKey='portfolio-theme';
 const colorScheme=window.matchMedia?.('(prefers-color-scheme: light)');
 const readTheme=()=>{try{const value=localStorage.getItem(themeKey);return value==='light'||value==='dark'?value:null}catch{return null}};
 const saveTheme=value=>{try{localStorage.setItem(themeKey,value)}catch{/* optional storage */}};
 const applyTheme=value=>{
  const light=value==='light';root.dataset.theme=light?'light':'dark';
  themeToggle?.setAttribute('aria-pressed',String(light));
  themeToggle?.setAttribute('aria-label',light?'Switch to dark theme':'Switch to light theme');
  const glyph=$('.theme-glyph',themeToggle||document),word=$('.theme-word',themeToggle||document);
  if(glyph)glyph.textContent=light?'☾':'☼';
  if(word)word.textContent=light?'DARK':'LIGHT';
  themeMeta?.setAttribute('content',light?'#f5f7f4':'#0b1216');
 };
 applyTheme(readTheme()||(colorScheme?.matches?'light':'dark'));
 themeToggle?.addEventListener('click',()=>{
  const next=root.dataset.theme==='light'?'dark':'light';applyTheme(next);saveTheme(next);
 });
 window.addEventListener('storage',event=>{
  if(event.key!==themeKey)return;
  applyTheme(event.newValue==='light'||event.newValue==='dark'?event.newValue:(colorScheme?.matches?'light':'dark'));
 });
 colorScheme?.addEventListener?.('change',()=>{if(!readTheme())applyTheme(colorScheme?.matches?'light':'dark')});

 // Mobile navigation.
 const menuButton=$('#menuButton'),navMenu=$('#navMenu');
 const menuIsOpen=()=>menuButton?.getAttribute('aria-expanded')==='true';
 const menuFocusables=()=>navMenu?$$('a[href],button:not([disabled])',navMenu).filter(item=>!item.hidden):[];
 const closeMenu=(restoreFocus=false)=>{
  if(!menuButton||!menuIsOpen())return;
  menuButton.setAttribute('aria-expanded','false');
  menuButton.setAttribute('aria-label','Open site map');
  navMenu?.classList.remove('open');document.body.classList.remove('menu-open');
  if(restoreFocus)menuButton.focus({preventScroll:true});
 };
 const toggleMenu=(keyboard=false)=>{
  const opening=!menuIsOpen();
  menuButton.setAttribute('aria-expanded',String(opening));
  menuButton.setAttribute('aria-label',opening?'Close navigation':'Open site map');
  navMenu?.classList.toggle('open',opening);document.body.classList.toggle('menu-open',opening);
  /* Keyboard opens land on the first link; touch/mouse opens keep focus
     on the button so the page never scroll-jumps under the thumb. */
  if(opening&&keyboard)menuFocusables()[0]?.focus({preventScroll:true});
  else if(!opening)menuButton.focus({preventScroll:true});
 };
 /* Reliable MAP tap (2026-12-29 phone reports x2: MAP would not open).
    Toggle on pointerDOWN itself — the earliest, guaranteed event of a
    tap. Waiting for pointerup/click lost taps when Android cancelled
    the pointer or the release landed outside the pill. The trailing
    pointerup/click of the same tap are swallowed so it never
    double-toggles; keyboard/programmatic clicks (detail 0, no pointer
    press) still toggle via click. */
 let menuPressAt=0,menuClickPending=false,menuClickTimer=0;
 menuButton?.addEventListener('pointerdown',event=>{
  event.preventDefault();
  menuPressAt=Date.now();
  /* Swallow exactly the trailing click of this press whenever it
     lands. On a busy phone the synthesized click can arrive well
     after a fixed guard window; if it toggled again, MAP opened on
     pointerdown and instantly closed itself — the reported dead tap. */
  menuClickPending=true;
  window.clearTimeout(menuClickTimer);
  menuClickTimer=window.setTimeout(()=>{menuClickPending=false},2500);
  toggleMenu(false);
 });
 menuButton?.addEventListener('click',event=>{
  /* Swallow the trailing click of a pointer press whatever its detail:
     some Android/touch stacks synthesize it with detail 0, which the old
     detail check mistook for a keyboard click and toggled MAP straight
     back closed — the dead tap. A keyboard-only click never sets the
     pending flag, so it still toggles below. */
  if(menuClickPending){
   menuClickPending=false;
   window.clearTimeout(menuClickTimer);
   return;
  }
  if(Date.now()-menuPressAt<700)return;
  toggleMenu(event.detail===0);
 });
 $$('#navMenu a').forEach(link=>link.addEventListener('click',()=>closeMenu()));
 document.addEventListener('pointerdown',event=>{
  if(!menuIsOpen())return;
  const target=event.target;
  if(target instanceof Node&&!navMenu?.contains(target)&&!menuButton?.contains(target))closeMenu();
 });
 let navWasNarrow=window.innerWidth<=760;
 window.addEventListener('resize',()=>{
  const narrow=window.innerWidth<=760;
  if(narrow!==navWasNarrow)closeMenu();
  navWasNarrow=narrow;
 },{passive:true});
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&menuIsOpen()){event.preventDefault();closeMenu(true);return}
  if(!menuIsOpen()||event.key!=='Tab')return;
  const items=menuFocusables(),first=items[0],last=items[items.length-1];
  if(event.shiftKey&&(document.activeElement===menuButton||document.activeElement===first)){event.preventDefault();last?.focus()}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();menuButton?.focus()}
 });
 // Activate the compact header as soon as its controls are wired.
 root.classList.add('js-enabled');

 // Home role typewriter; pause while the tab is in the background.
 const typedRole=$('#typedRole'),roles=['C++20 & Virtual Machines','Java & Spring Boot','Linux Desktop Systems','Cross-platform Engineering'];
 if(typedRole&&!reduceMotion){
  let roleIndex=0,character=roles[0].length,deleting=false,timer=0;
  const stop=()=>window.clearTimeout(timer);
  const tick=()=>{
   if(document.hidden)return;
   const phrase=roles[roleIndex];typedRole.textContent=phrase.slice(0,character);
   let delay=deleting?35:70;
   if(!deleting&&character>=phrase.length){deleting=true;delay=1450}
   else if(deleting&&character<=0){deleting=false;roleIndex=(roleIndex+1)%roles.length;delay=320}
   character+=deleting?-1:1;timer=window.setTimeout(tick,delay);
  };
  timer=window.setTimeout(tick,1400);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else{stop();timer=window.setTimeout(tick,450)}});
  window.addEventListener('pagehide',stop,{once:true});
 }

 // Scroll reveals are enhancement only: content remains visible without JS support.
 const revealItems=$$('.reveal');
 if(!reduceMotion&&'IntersectionObserver'in window&&revealItems.length){
  enableRevealEnhancement=true;
  const observer=new IntersectionObserver(entries=>{
   entries.forEach(entry=>{if(!entry.isIntersecting)return;entry.target.classList.add('in-view');observer.unobserve(entry.target)});
  },{threshold:.1,rootMargin:'0px 0px -24px 0px'});
  revealItems.forEach(item=>observer.observe(item));
 }else revealItems.forEach(item=>item.classList.add('in-view'));

 // Project filters use the real category values in the page markup.
 const filterButtons=$$('.filter-button'),projectCards=$$('.project-card'),filterStatus=$('#filterStatus');
 const allowedFilters=new Set(filterButtons.map(button=>button.dataset.filter||'all'));
 const filterFromUrl=new URLSearchParams(window.location.search).get('category');
 const applyFilter=(button,syncUrl=false)=>{
  const category=button.dataset.filter||'all';let visible=0;
  filterButtons.forEach(item=>{
   const active=item===button;item.classList.toggle('active',active);item.setAttribute('aria-pressed',String(active));
  });
  projectCards.forEach(card=>{
   const show=category==='all'||card.dataset.category===category;
   card.hidden=!show;card.classList.toggle('is-hidden',!show);card.setAttribute('aria-hidden',String(!show));
   if(show){card.classList.add('in-view');visible++}
  });
  if(filterStatus){
   const label=button.textContent.trim();
   filterStatus.textContent=visible?'Showing '+visible+' '+(visible===1?'entry':'entries')+' · '+label+'.':'No entries in “'+label+'” yet. More explorations will appear here.';
  }
  if(syncUrl){
   const url=new URL(window.location.href);
   if(category==='all')url.searchParams.delete('category');else url.searchParams.set('category',category);
   window.history.replaceState(window.history.state,'',url);
  }
 };
 const initialFilter=filterButtons.find(button=>(button.dataset.filter||'all')===filterFromUrl)||filterButtons.find(button=>(button.dataset.filter||'all')==='all');
 if(initialFilter)applyFilter(initialFilter);
 filterButtons.forEach(button=>button.addEventListener('click',()=>applyFilter(button,true)));
 window.addEventListener('popstate',()=>{
  const category=new URLSearchParams(window.location.search).get('category');
  const target=filterButtons.find(button=>allowedFilters.has(category)&&(button.dataset.filter||'all')===category)||filterButtons.find(button=>(button.dataset.filter||'all')==='all');
  if(target)applyFilter(target);
 });
 $('.filter-list')?.addEventListener('keydown',event=>{
  if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
  const available=filterButtons.filter(button=>!button.hidden),current=available.indexOf(document.activeElement);
  if(current<0||!available.length)return;
  event.preventDefault();
  const next=event.key==='Home'?0:event.key==='End'?available.length-1:(current+(event.key==='ArrowRight'?1:-1)+available.length)%available.length;
  available[next].focus();
 });

 // Reading progress and back-to-top.
 const readingLine=$('#readingLine'),backTop=$('#backTop'),header=$('.header');
 const pageIndexLinks=$$('.page-index a[href^="#"]');let scrollFrame=0;
 // Section indicator rail: mirrors the page index as a fixed dot rail on wide screens.
 let railLinks=[],railProgress=null;
 if(pageIndexLinks.length>=3){
  const rail=document.createElement('nav');
  rail.className='section-rail';rail.setAttribute('aria-label','On this page');
  railProgress=document.createElement('span');
  railProgress.className='rail-progress';railProgress.setAttribute('aria-hidden','true');railProgress.textContent='0%';
  rail.append(railProgress);
  pageIndexLinks.forEach(link=>{
   const label=link.textContent.replace(/\s+/g,' ').trim();
   const item=document.createElement('a');
   item.href=link.getAttribute('href');item.setAttribute('aria-label',label);
   const text=document.createElement('span');text.className='rail-label';text.textContent=label;
   const dot=document.createElement('span');dot.className='rail-dot';dot.setAttribute('aria-hidden','true');
   item.append(text,dot);rail.append(item);
  });
  document.body.append(rail);
  railLinks=$$('a[href^="#"]',rail);
 }
 const updateScroll=()=>{
  const total=Math.max(0,document.documentElement.scrollHeight-window.innerHeight);
  const position=Math.max(0,window.scrollY||window.pageYOffset||0);
  const progress=total?Math.min(100,position/total*100):0;
  if(readingLine)readingLine.style.width=progress+'%';
  if(railProgress)railProgress.textContent=Math.round(progress)+'%';
  if(pageIndexLinks.length){
   const marker=(header?.offsetHeight||0)+105;let active=pageIndexLinks[0];
   pageIndexLinks.forEach(link=>{
    const target=document.getElementById(link.getAttribute('href').slice(1));
    if(target&&target.getBoundingClientRect().top<=marker)active=link;
   });
   pageIndexLinks.forEach(link=>{
    if(link===active)link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
   });
   railLinks.forEach(link=>{
    if(active&&link.getAttribute('href')===active.getAttribute('href'))link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
   });
  }
  const showBackTop=position>560;
  backTop?.classList.toggle('visible',showBackTop);
  if(backTop)backTop.disabled=!showBackTop;
  header?.classList.toggle('is-scrolled',position>14);scrollFrame=0;
 };
 const queueScroll=()=>{if(scrollFrame)return;scrollFrame=requestAnimationFrame(updateScroll)};
 window.addEventListener('scroll',queueScroll,{passive:true});window.addEventListener('resize',queueScroll,{passive:true});updateScroll();
 backTop?.addEventListener('click',()=>window.scrollTo({top:0,behavior:reduceMotion?'auto':'smooth'}));

 // About-page workflow tabs with arrow-key support.
 const workflowTabs=$$('.workflow-step'),workflowPanel=$('#workflowPanel');
 const workflowContent={
  question:{title:'Write the question down.',text:'Nexa began with a tiny virtual CPU. StorySpace began with a discovery problem. MAC began with a desktop layout. Naming the question keeps the first build focused.',note:'One clear question is a useful scope.',symbol:'?',kicker:'THE FIRST PRINCIPLE / 01'},
  explore:{title:'Separate the moving parts.',text:'Map the pieces before connecting them: CPU, kernel and memory in Nexa; preferences, catalogue and library in StorySpace; GNOME shell and desktop tools in MAC.',note:'Clear boundaries make systems easier to reason about.',symbol:'⌕',kicker:'THE DISCOVERY / 02'},
  prototype:{title:'Build one complete path.',text:'Get one useful journey working end to end before adding more features: run a guest program, save a title, or open and use a desktop tool.',note:'A complete path reveals missing pieces.',symbol:'↗',kicker:'THE FIRST BUILD / 03'},
  refine:{title:'Check the edges, not just the demo.',text:'Test failure cases, permissions, recovery and the target environment. Record what passed and what remains unverified instead of calling every build finished.',note:'Evidence matters more than a polished demo.',symbol:'∞',kicker:'THE ITERATION / 04'}
 };
 const updateWorkflow=tab=>{
  const item=workflowContent[tab?.dataset.step];if(!item)return;
  workflowTabs.forEach(other=>{
   const active=other===tab;other.classList.toggle('active',active);other.setAttribute('aria-selected',String(active));other.tabIndex=active?0:-1;
  });
  workflowPanel?.setAttribute('aria-labelledby',tab.id);
  const title=$('#workflowTitle'),text=$('#workflowText'),note=$('#workflowNote'),symbol=$('.workflow-orbit>span'),kicker=$('.workflow-kicker');
  if(title)title.textContent=item.title;if(text)text.textContent=item.text;if(note)note.textContent=item.note;
  if(symbol)symbol.textContent=item.symbol;if(kicker)kicker.textContent=item.kicker;
 };
 workflowTabs.forEach(tab=>{
  tab.tabIndex=tab.getAttribute('aria-selected')==='true'?0:-1;
  tab.addEventListener('click',()=>updateWorkflow(tab));
  tab.addEventListener('keydown',event=>{
   if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
   event.preventDefault();const current=workflowTabs.indexOf(tab);
   const next=event.key==='Home'?0:event.key==='End'?workflowTabs.length-1:(current+(event.key==='ArrowRight'?1:-1)+workflowTabs.length)%workflowTabs.length;
   const target=workflowTabs[next];target?.focus();if(target)updateWorkflow(target);
  });
 });

 // Copy email address.
 const copyEmail=$('#copyEmail'),copyFeedback=$('#copyFeedback');let copyTimer=0;
 copyEmail?.addEventListener('click',async()=>{
  const address='jamiltajwar2007@gmail.com';
  let copied=false;
  try{
   if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(address);copied=true}
  }catch{/* Fall back for browsers without clipboard permission. */}
  if(!copied){
   const fallback=document.createElement('textarea');
   fallback.value=address;fallback.setAttribute('readonly','');
   fallback.style.position='fixed';fallback.style.opacity='0';fallback.style.pointerEvents='none';
   document.body.append(fallback);fallback.select();
   try{copied=document.execCommand('copy')}catch{copied=false}
   fallback.remove();
  }
  if(copyFeedback)copyFeedback.textContent=copied?'EMAIL COPIED TO CLIPBOARD':'COPY UNAVAILABLE — USE THE EMAIL LINK ABOVE';
  window.clearTimeout(copyTimer);copyTimer=window.setTimeout(()=>{if(copyFeedback)copyFeedback.textContent=''},3200);
 });

 // Command palette 2.0 — the Switchboard. Built by script so every page
 // (including the five that never had palette markup) gets the same deck.
 let commandOverlay=$('#commandOverlay');
 if(!commandOverlay){
  commandOverlay=document.createElement('div');
  commandOverlay.className='command-overlay';commandOverlay.id='commandOverlay';commandOverlay.hidden=true;
  document.body.append(commandOverlay);
 }
 const paletteCatalogue=[
  ['index.html','Home','AI/ML & systems designer — the front door','Start','home start jamil portfolio','⌂'],
  ['contact.html','Contact','Freelance + research — compose it here','Start','contact email hire freelance research','✉'],
  ['projects.html','Projects','Four builds, measured in proof','Work','projects builds work','▦'],
  ['nexa-machine.html','Nexa Machine','C++20 VM + OS-kernel simulator, demand paging, IPC quotas','Work','nexa vm kernel cpp paging scheduler abi','⬢'],
  ['storyspace.html','StorySpace','Spring Boot streaming platform, BCrypt auth, recommendations','Work','storyspace java spring boot auth streaming android','▶'],
  ['mac-os.html','MAC','Debian 13 / GNOME desktop experiment, 1.8 GB SHA-256 ISO','Work','mac debian gnome linux iso orca pipewire','◐'],
  ['metro-dash.html','Metro Dash 3D','Three.js endless runner through Dhaka Metro','Work','metro dash game threejs runner leaderboard','⚑'],
  ['labs.html','Labs — The Observatory','Twelve interactive instruments under one dome','Labs','labs observatory instruments experiments','✧'],
  ['playground.html','Tiny Computer','Run a tiny VM: registers, memory, assembly','Labs','cpu vm assembly registers memory fibonacci','▣'],
  ['ml-lab.html','ML Lab','Train a perceptron on points you place','Labs','machine learning perceptron logistic xor train','◍'],
  ['neural-lab.html','Neural Lab','Backpropagation solves XOR, live','Labs','neural network backpropagation xor weights','⬣'],
  ['algorithms.html','Algorithms Lab','Sorting race — five algorithms, one array','Labs','algorithms sorting race bubble merge quick binary','↗'],
  ['data-structures.html','Data Structures Lab','Hash table with live chaining and rehash','Labs','hash table stack queue linked list chaining','⛓'],
  ['architecture.html','Architecture Lab','Cache hierarchy: L1, L2, RAM, AMAT','Labs','cache l1 l2 amat architecture systems','▥'],
  ['dimension.html','Dimension Engine','Software 3D renderer — no WebGL, no library, drag the hologram','Labs','3d dimension renderer hologram mesh wireframe projection culling','⬡'],
  ['contrast.html','Contrast Studio','WCAG ratios on an optical bench','Labs','contrast wcag accessibility colour aa aaa','◑'],
  ['focus.html','Focus — Field Map','Surveyed waypoints and next mountains','Labs','focus learning compass','✦'],
  ['dashboard.html','Dashboard','Flight recorder — four live channels','Labs','dashboard github channels recorder','∿'],
  ['analytics.html','Analytics','This site, measured — 31 pages, 0 trackers','Labs','analytics stats lighthouse performance','◔'],
  ['workbench.html','Workbench','Pegboard tasks, timer and rituals','Labs','workbench tasks pomodoro timer backup','⚒'],
  ['about.html','About','Systems by day, stage by night','Story','about singing stage dhaka','◎'],
  ['journey.html','Journey — Proof Ledger','Milestones as a broadsheet ledger','Story','journey ledger milestones','≣'],
  ['timeline.html','Timeline','Five repository lines, commits not claims','Story','timeline commits github history','⎇'],
  ['notebook.html','Notebook','Trade-offs, with proof in the margin','Story','notebook notes decisions tradeoffs','✎'],
  ['technologies.html','Technologies','No skill bars. Only proof.','Proof','skills stack evidence python cpp java react docker','⬡'],
  ['deep-dives.html','Service Manual','Three systems taken apart — paging, auth, ISO pipeline','Proof','deep dives manual paging bcrypt iso architecture tradeoffs','⚙'],
  ['gallery.html','Specimen Cabinet','Real code, pinned and labelled — eight verbatim specimens','Proof','code gallery specimens source verbatim','❦'],
  ['changelog.html','Dispatch Tape','Shipped, not promised — 41 dispatches from the real git log','Proof','changelog shipped dispatch releases history','№'],
  ['resume.html','Resume','Proof, not promises — print-ready','Proof','resume cv hire print pdf','▤'],
  ['live.html','Live Broadcast','Every repo, commit, push and PR — live from GitHub','Proof','live github broadcast commits push pull requests repos','●'],
  ['action:theme','Toggle theme','Switch dark / light, remembered','Actions','theme dark light mode toggle','☾'],
  ['action:shortcuts','Keyboard shortcuts','Vim navigation and every key','Actions','keyboard shortcuts vim keys help','⌨'],
  ['action:email','Copy email address','jamiltajwar2007@gmail.com','Actions','copy email address contact','⧉'],
  ['action:top','Back to top','Return to the top of this page','Actions','top scroll up beginning','↑'],
  ['action:print','Print this page','Clean print layout, no chrome','Actions','print pdf save paper','⎙']
 ].map(([href,name,detail,group,keywords,icon])=>({href,name,detail,group,keywords,icon}));
 const paletteHrefs=paletteCatalogue.filter(e=>!e.href.startsWith('action:')).map(e=>e.href);
 const paletteRecents=()=>{
  try{return paletteSanitizeRecents(JSON.parse(localStorage.getItem('jt-palette-recents-v1')||'[]'),paletteHrefs)}catch{return[]}
 };
 const paletteRemember=href=>{
  if(!paletteHrefs.includes(href))return;
  try{localStorage.setItem('jt-palette-recents-v1',JSON.stringify([href,...paletteRecents().filter(h=>h!==href)].slice(0,5)))}catch{/* private mode */}
 };
 commandOverlay.innerHTML=
  '<div class="command-dialog switchboard" role="dialog" aria-modal="true" aria-labelledby="commandTitle">'+
  '<div class="switchboard-mast"><div><p class="switchboard-kicker">SWITCHBOARD · 30 DESTINATIONS · START WORK LABS STORY PROOF · 5 ACTIONS</p>'+
  '<h2 id="commandTitle">Where to <em>next?</em></h2></div>'+
  '<div class="switchboard-lamps" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>'+
  '<label class="command-search"><span aria-hidden="true">⌕</span>'+
  '<input id="commandInput" type="text" placeholder="Type a place, a project, a lab… try “nxm”" autocomplete="off" spellcheck="false" aria-label="Search pages, projects, labs and actions">'+
  '<kbd>ESC</kbd></label>'+
  '<div class="switchboard-body"><div class="command-results" role="listbox" aria-label="Destinations"></div>'+
  '<aside class="switchboard-preview" aria-hidden="true"></aside></div>'+
  '<div class="command-footer"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> go</span><span><kbd>?</kbd> shortcuts</span><span class="switchboard-count" role="status"></span></div></div>';
 const commandInput=$('#commandInput',commandOverlay);
 const commandResults=$('.command-results',commandOverlay);
 const commandPreview=$('.switchboard-preview',commandOverlay);
 const commandCount=$('.switchboard-count',commandOverlay);
 const commandAnnouncement=document.createElement('p');
 commandAnnouncement.className='visually-hidden';commandAnnouncement.setAttribute('aria-live','polite');commandAnnouncement.setAttribute('aria-atomic','true');
 commandOverlay.append(commandAnnouncement);
 let commandReturnFocus=null,commandIndex=0,commandVisible=[];
 const escapeHtml=text=>text.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const highlightedName=(name,indices)=>{
  if(!indices.length)return escapeHtml(name);
  const set=new Set(indices);let out='';
  [...name].forEach((ch,i)=>{out+=set.has(i)?'<mark>'+escapeHtml(ch)+'</mark>':escapeHtml(ch)});
  return out;
 };
 const groupHue={'Recent':'#e8e8ff','Start':'#17e8a2','Work':'#8b6cff','Labs':'#22d3ee','Story':'#ffb042','Proof':'#ff8a7a','Actions':'#fda4af'};
 const renderCommand=()=>{
  const query=commandInput.value.trim();
  let rows;
  if(!query){
   const recents=paletteRecents().map(href=>paletteCatalogue.find(e=>e.href===href)).filter(Boolean)
    .map(entry=>({entry:{...entry,group:'Recent'},score:0,indices:[]}));
   rows=[...recents,...paletteCatalogue.map(entry=>({entry,score:0,indices:[]}))];
  }else rows=paletteRank(query,paletteCatalogue);
  commandVisible=rows;
  commandIndex=Math.max(0,Math.min(commandIndex,Math.max(0,rows.length-1)));
  if(!rows.length){
   commandResults.innerHTML='<p class="command-empty" role="status">No signal on that line. Try “nexa”, “lab” or “hire”.</p>';
   commandPreview.innerHTML='';commandCount.textContent='0 destinations';
   commandAnnouncement.textContent='No matching destinations.';return;
  }
  let html='',lastGroup='';
  rows.forEach(({entry,indices},i)=>{
   if(entry.group!==lastGroup){lastGroup=entry.group;html+='<p class="command-group" style="--hue:'+groupHue[entry.group]+'"><i></i>'+entry.group+'</p>'}
   const tag=entry.href.startsWith('action:')?'button':'a';
   const attrs=tag==='a'?' href="'+entry.href+'"':' type="button"';
   const id=entry.href==='action:theme'?' id="commandTheme"':'';
   const current=entry.href===currentPage?' aria-current="page"':'';
   html+='<'+tag+' class="command-item'+(i===commandIndex?' selected':'')+'"'+attrs+id+current+' role="option" aria-selected="'+(i===commandIndex)+'" data-index="'+i+'" style="--hue:'+groupHue[entry.group]+'">'+
    '<span class="command-item-icon">'+entry.icon+'</span><span class="command-item-text"><b>'+highlightedName(entry.name,indices)+'</b><small>'+escapeHtml(entry.detail)+'</small></span>'+
    '<span class="command-item-path">'+escapeHtml(entry.href.replace('action:',''))+'</span></'+tag+'>';
  });
  commandResults.innerHTML=html;
  const active=rows[commandIndex].entry;
  commandPreview.innerHTML='<p class="preview-group" style="--hue:'+groupHue[active.group]+'">'+active.group.toUpperCase()+' LINE</p>'+
   '<p class="preview-icon" style="--hue:'+groupHue[active.group]+'">'+active.icon+'</p>'+
   '<h3>'+escapeHtml(active.name)+'</h3><p>'+escapeHtml(active.detail)+'</p>'+
   '<div class="preview-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>'+
   '<p class="preview-path">'+escapeHtml(active.href)+'</p><p class="preview-foot">↵ to travel · esc to hang up</p>';
  commandCount.textContent=rows.length+' destination'+(rows.length===1?'':'s');
  commandAnnouncement.textContent=(commandIndex+1)+' of '+rows.length+': '+active.name;
  commandResults.querySelector('.command-item.selected')?.scrollIntoView({block:'nearest'});
 };
 const runCommandAction=href=>{
  if(href==='action:theme'){const next=root.dataset.theme==='light'?'dark':'light';applyTheme(next);saveTheme(next);closeCommand()}
  else if(href==='action:shortcuts'){closeCommand();setTimeout(()=>document.querySelector('#shortcutOpen')?.click(),30)}
  else if(href==='action:email'){
   const done=()=>{commandCount.textContent='Email copied ✓'};
   if(navigator.clipboard?.writeText)navigator.clipboard.writeText('jamiltajwar2007@gmail.com').then(done).catch(done);else done();
  }
  else if(href==='action:top'){closeCommand();window.scrollTo({top:0,behavior:reduceMotion?'auto':'smooth'})}
  else if(href==='action:print'){closeCommand();setTimeout(()=>window.print(),60)}
 };
 const activateCommand=i=>{
  const row=commandVisible[i];if(!row)return;
  if(row.entry.href.startsWith('action:'))runCommandAction(row.entry.href);
  else{paletteRemember(row.entry.href);closeCommand();window.location.href=row.entry.href}
 };
 const closeCommand=()=>{
  if(commandOverlay.hidden)return;
  commandOverlay.hidden=true;document.body.classList.remove('command-open');
  commandReturnFocus?.focus?.({preventScroll:true});
 };
 const openCommand=()=>{
  const menuWasOpen=menuIsOpen();commandReturnFocus=menuWasOpen?menuButton:document.activeElement;if(menuWasOpen)closeMenu(true);
  commandOverlay.hidden=false;document.body.classList.add('command-open');
  commandInput.value='';commandIndex=0;renderCommand();
  commandInput.focus({preventScroll:true});
 };
 $('#commandOpen')?.addEventListener('click',openCommand);
 if(window.location.hash==='#command')setTimeout(openCommand,60);
 commandInput.addEventListener('input',()=>{commandIndex=0;renderCommand()});
 commandResults.addEventListener('pointermove',event=>{
  const item=event.target.closest('.command-item');if(!item)return;
  const i=Number(item.dataset.index);
  if(i===commandIndex||!commandVisible[i])return;
  commandIndex=i;
  commandResults.querySelectorAll('.command-item').forEach(el=>{
   const on=Number(el.dataset.index)===i;
   el.classList.toggle('selected',on);el.setAttribute('aria-selected',String(on));
  });
  const active=commandVisible[i].entry;
  commandPreview.innerHTML='<p class="preview-group" style="--hue:'+groupHue[active.group]+'">'+active.group.toUpperCase()+' LINE</p>'+
   '<p class="preview-icon" style="--hue:'+groupHue[active.group]+'">'+active.icon+'</p>'+
   '<h3>'+escapeHtml(active.name)+'</h3><p>'+escapeHtml(active.detail)+'</p>'+
   '<div class="preview-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>'+
   '<p class="preview-path">'+escapeHtml(active.href)+'</p><p class="preview-foot">↵ to travel · esc to hang up</p>';
 });
 commandResults.addEventListener('click',event=>{
  const item=event.target.closest('.command-item');if(!item)return;
  event.preventDefault();activateCommand(Number(item.dataset.index));
 });
 commandOverlay.addEventListener('pointerdown',event=>{if(event.target===commandOverlay)closeCommand()});
 document.addEventListener('keydown',event=>{
  const shortcut=(event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k';
  if(shortcut){event.preventDefault();if(commandOverlay.hidden)openCommand();else closeCommand();return}
  if(event.key==='Escape'&&!commandOverlay.hidden){event.preventDefault();closeCommand();return}
  if(commandOverlay.hidden)return;
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
   event.preventDefault();const count=commandVisible.length;if(!count)return;
   commandIndex=(commandIndex+(event.key==='ArrowDown'?1:-1)+count)%count;renderCommand();
  }else if(event.key==='Enter'){event.preventDefault();activateCommand(commandIndex)}
  else if(event.key==='Tab'){event.preventDefault();commandInput.focus({preventScroll:true})}
 });

 // Keyboard shortcuts overlay (?) and vim-style navigation (g then a letter).
 // Same six groups as the site-map menu, footer map and thumb dock:
 // g then h/w/l/s/p/c = Home/Work/Labs/Story/Proof/Contact.
 const shortcutDestinations=[
  ['h','index.html','Home','Start'],['w','projects.html','All projects','Work'],
  ['l','labs.html','Labs — The Observatory','Labs'],['s','about.html','About Jamil','Story'],
  ['p','technologies.html','Technologies','Proof'],['c','contact.html','Contact','Start'],
  ['n','notebook.html','Notebook','Story'],['r','resume.html','Resume','Proof']
 ];
 const shortcutAliases={a:'about.html'};
 const shortcutOverlay=document.createElement('div');
 shortcutOverlay.className='shortcut-overlay';shortcutOverlay.id='shortcutOverlay';shortcutOverlay.hidden=true;
 shortcutOverlay.innerHTML=
  '<div class="shortcut-dialog" role="dialog" aria-modal="true" aria-labelledby="shortcutTitle">'+
  '<div class="shortcut-head"><div><p>KEYBOARD</p><h2 id="shortcutTitle">Shortcuts</h2></div>'+
  '<button type="button" class="shortcut-close" id="shortcutClose" aria-label="Close keyboard shortcuts">✕</button></div>'+
  '<div class="shortcut-groups">'+
  '<section aria-label="Navigation shortcuts"><h3>GO TO — PRESS G, THEN</h3><ul>'+
  shortcutDestinations.map(([key,href,label,group])=>'<li><a href="'+href+'"><span class="shortcut-dest"><small>'+group+'</small>'+label+'</span><span class="shortcut-keys"><kbd>g</kbd><kbd>'+key+'</kbd></span></a></li>').join('')+
  '</ul></section>'+
  '<section aria-label="Interface shortcuts"><h3>INTERFACE</h3><ul>'+
  '<li><span>Command palette</span><span class="shortcut-keys"><kbd>Ctrl</kbd><i>/</i><kbd>⌘</kbd><i>+</i><kbd>K</kbd></span></li>'+
  '<li><span>This overlay</span><span class="shortcut-keys"><kbd>?</kbd></span></li>'+
  '<li><span>Toggle theme</span><span class="shortcut-keys"><kbd>t</kbd></span></li>'+
  '<li><span>Close dialog or menu</span><span class="shortcut-keys"><kbd>Esc</kbd></span></li>'+
  '</ul><h3>READING</h3><ul>'+
  '<li><span>Scroll down / up</span><span class="shortcut-keys"><kbd>j</kbd><i>/</i><kbd>k</kbd></span></li>'+
  '<li><span>Top of page</span><span class="shortcut-keys"><kbd>g</kbd><kbd>g</kbd></span></li>'+
  '<li><span>Bottom of page</span><span class="shortcut-keys"><kbd>G</kbd></span></li>'+
  '</ul></section></div>'+
  '<p class="shortcut-note">Shortcuts pause while you type in a field. Nothing here needs a mouse — on a fine pointer the halo follows and buttons lean in, decoration only.</p></div>';
 document.body.append(shortcutOverlay);
 const shortcutClose=$('#shortcutClose',shortcutOverlay);
 const pendingKey=document.createElement('p');
 pendingKey.className='shortcut-pending';pendingKey.setAttribute('aria-live','polite');pendingKey.hidden=true;
 document.body.append(pendingKey);
 let shortcutReturnFocus=null,pendingG=0,pendingTimer=0;
 const clearPendingG=()=>{pendingG=0;window.clearTimeout(pendingTimer);pendingKey.hidden=true};
 const closeShortcuts=()=>{
  if(shortcutOverlay.hidden)return;
  shortcutOverlay.hidden=true;document.body.classList.remove('shortcut-open');
  shortcutReturnFocus?.focus?.({preventScroll:true});
 };
 const openShortcuts=()=>{
  clearPendingG();
  if(menuIsOpen())closeMenu(true);
  shortcutReturnFocus=document.activeElement;
  shortcutOverlay.hidden=false;document.body.classList.add('shortcut-open');
  shortcutClose?.focus({preventScroll:true});
 };
 shortcutClose?.addEventListener('click',closeShortcuts);
 shortcutOverlay.addEventListener('pointerdown',event=>{if(event.target===shortcutOverlay)closeShortcuts()});
 $$('.shortcut-groups a[href]',shortcutOverlay).forEach(link=>link.addEventListener('click',closeShortcuts));
 const footerShortcut=$('.footer-shortcut');
 if(footerShortcut){
  const keysButton=document.createElement('button');
  keysButton.type='button';keysButton.className='footer-keys';keysButton.id='shortcutOpen';
  keysButton.setAttribute('aria-label','Open keyboard shortcuts');
  keysButton.innerHTML='<span>KEYS</span><kbd>?</kbd>';
  keysButton.addEventListener('click',openShortcuts);
  footerShortcut.append(keysButton);
 }
 const isTypingTarget=target=>target instanceof Element&&
  (target.closest('input,textarea,select,[contenteditable="true"]')!==null);
 document.addEventListener('keydown',event=>{
  if(!shortcutOverlay.hidden){
   if(event.key==='Escape'||event.key==='?'){event.preventDefault();closeShortcuts();return}
   if(event.key==='Tab'){
    const focusables=$$('a[href],button:not([disabled])',shortcutOverlay);
    const first=focusables[0],last=focusables[focusables.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}
   }
   return;
  }
  if(event.defaultPrevented||event.metaKey||event.ctrlKey||event.altKey)return;
  if(commandOverlay&&!commandOverlay.hidden)return;
  if(isTypingTarget(event.target))return;
  if(event.key==='?'){event.preventDefault();openShortcuts();return}
  const key=event.key.length===1?event.key.toLowerCase():'';
  if(pendingG){
   clearPendingG();
   if(key==='g'){event.preventDefault();window.scrollTo({top:0,behavior:reduceMotion?'auto':'smooth'});return}
   const destination=shortcutDestinations.find(([letter])=>letter===key);
   if(destination){event.preventDefault();window.location.href=destination[1]}
   else if(shortcutAliases[key]){event.preventDefault();window.location.href=shortcutAliases[key]}
   return;
  }
  if(key==='g'&&!event.shiftKey){
   pendingG=Date.now();pendingKey.textContent='g — then h Home · w Work · l Labs · s Story · p Proof · c Contact, or g for top';
   pendingKey.hidden=false;
   pendingTimer=window.setTimeout(clearPendingG,1100);
   return;
  }
  if(event.key==='G'){event.preventDefault();window.scrollTo({top:document.documentElement.scrollHeight,behavior:reduceMotion?'auto':'smooth'});return}
  if(key==='t'){const next=root.dataset.theme==='light'?'dark':'light';applyTheme(next);saveTheme(next);return}
  if(key==='j'||key==='k'){
   event.preventDefault();
   window.scrollBy({top:(key==='j'?1:-1)*Math.round(window.innerHeight*.55),behavior:reduceMotion?'auto':'smooth'});
  }
 });
 if(window.location.hash==='#shortcuts')openShortcuts();

 // Low-intensity ambient dots on the homepage, paused in hidden tabs.
 const canvas=$('#ambientCanvas');
 if(canvas&&!reduceMotion){
  let context=null;try{context=canvas.getContext('2d')}catch{/* Decorative only. */}
  if(context){
   let width=0,height=0,points=[],frame=0,lastFrame=0,resizeFrame=0,inViewport=true,canvasObserver=null;
   const resizeCanvas=()=>{
    const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,1.5);
    width=rect.width;height=rect.height;canvas.width=Math.max(1,Math.round(width*dpr));canvas.height=Math.max(1,Math.round(height*dpr));
    context.setTransform(dpr,0,0,dpr,0,0);
    const mobile=mediaMatches('(max-width:760px)'),count=Math.max(12,Math.min(mobile?21:34,Math.round(width/(mobile?37:28))));
    points=Array.from({length:count},()=>({x:Math.random()*width,y:Math.random()*height,vx:(Math.random()-.5)*.16,vy:(Math.random()-.5)*.16,r:Math.random()*1.1+.4}));
   };
   const draw=timestamp=>{
    if(document.hidden){frame=0;return}
    if(timestamp-lastFrame<1000/24){frame=requestAnimationFrame(draw);return}
    lastFrame=timestamp;context.clearRect(0,0,width,height);
    const rgb=root.dataset.theme==='light'?'37,120,83':'155,216,183';
    points.forEach((point,index)=>{
     point.x+=point.vx;point.y+=point.vy;
     if(point.x<0||point.x>width)point.vx*=-1;if(point.y<0||point.y>height)point.vy*=-1;
     context.beginPath();context.arc(point.x,point.y,point.r,0,Math.PI*2);context.fillStyle='rgba('+rgb+',.4)';context.fill();
     for(let next=index+1;next<points.length;next++){
      const other=points[next],dx=point.x-other.x,dy=point.y-other.y,distance=Math.hypot(dx,dy);
      if(distance<105){context.beginPath();context.moveTo(point.x,point.y);context.lineTo(other.x,other.y);context.strokeStyle='rgba('+rgb+','+((1-distance/105)*.08)+')';context.lineWidth=.7;context.stroke()}
     }
    });
    frame=requestAnimationFrame(draw);
   };
   const stop=()=>{if(frame)cancelAnimationFrame(frame);frame=0};
   const start=()=>{if(!frame&&!document.hidden&&inViewport)frame=requestAnimationFrame(draw)};
   resizeCanvas();
   if('IntersectionObserver'in window){
    canvasObserver=new IntersectionObserver(entries=>{
     inViewport=entries[0]?.isIntersecting??true;
     if(inViewport)start();else stop();
    },{rootMargin:'120px'});
    canvasObserver.observe(canvas);
   }
   start();
   window.addEventListener('resize',()=>{
    if(resizeFrame)cancelAnimationFrame(resizeFrame);
    resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resizeCanvas()});
   },{passive:true});
   document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
   window.addEventListener('pagehide',()=>{stop();canvasObserver?.disconnect();if(resizeFrame)cancelAnimationFrame(resizeFrame)},{once:true});
  }
 }

 // Subtle monogram response only on precise pointers.
 const homeArt=$('.home-page .home-art');
 if(homeArt&&finePointer&&!reduceMotion){
  let frame=0;
  homeArt.addEventListener('pointermove',event=>{
   const rect=homeArt.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width-.5,y=(event.clientY-rect.top)/rect.height-.5;
   if(frame)cancelAnimationFrame(frame);
   frame=requestAnimationFrame(()=>{
    homeArt.style.setProperty('--art-x',(x*4).toFixed(2)+'px');
    homeArt.style.setProperty('--art-y',(y*4).toFixed(2)+'px');
   });
  },{passive:true});
  homeArt.addEventListener('pointerleave',()=>{
   if(frame)cancelAnimationFrame(frame);homeArt.style.setProperty('--art-x','0px');homeArt.style.setProperty('--art-y','0px');
  });
 }

 // Reveal enhancements are applied only after their observers are ready.
 if(enableRevealEnhancement)root.classList.add('has-reveal');

 // Intro motion is optional; the markup itself remains readable.
 const pageIntro=$('.page-intro');
 if(pageIntro&&!reduceMotion){
  pageIntro.classList.add('intro-ready');
  requestAnimationFrame(()=>pageIntro.classList.add('intro-visible'));
 }

 // Short transitions for normal same-site document links only.
 if(!reduceMotion){
  document.addEventListener('click',event=>{
   const origin=event.target instanceof Element?event.target:event.target?.parentElement;
   const link=origin?.closest('a[href]');
   if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||link.target||link.hasAttribute('download')||link.getAttribute('href')?.startsWith('#'))return;
   const destination=new URL(link.href,window.location.href);
   if(destination.origin!==window.location.origin||destination.pathname===window.location.pathname||document.body.classList.contains('page-leaving'))return;
   if(!/\.html?$/.test(destination.pathname)&&destination.pathname!=='/'&&!destination.pathname.endsWith('/'))return;
   event.preventDefault();document.body.classList.add('page-leaving');
   window.setTimeout(()=>{window.location.href=destination.href},130);
  });
 }


 // The Halo Field: a physics companion ring for fine pointers. Decoration
 // only — the native cursor stays, touch/reduced-motion/forced-colours get
 // nothing, and every control works exactly as before.
 if(finePointer&&!reduceMotion&&!mediaMatches('(forced-colors: active)')){
  const dot=document.createElement('div');dot.className='halo-dot';dot.setAttribute('aria-hidden','true');
  const ring=document.createElement('div');ring.className='halo-ring';ring.setAttribute('aria-hidden','true');
  ring.innerHTML='<span class="halo-label"></span>';
  document.body.append(dot,ring);
  const label=$('.halo-label',ring);
  let tx=innerWidth/2,ty=innerHeight/2,dxp=tx,dyp=ty,rx=tx,ry=ty,seen=false,hot=false,down=false,raf=0;
  const frame=()=>{
   dxp+=(tx-dxp)*.4;dyp+=(ty-dyp)*.4;
   const px=rx,py=ry;rx+=(tx-rx)*.16;ry+=(ty-ry)*.16;
   const speed=Math.min(1,Math.hypot(rx-px,ry-py)/26);
   const scale=(hot?1.9:1)*(down?.78:1)*(1+speed*.18);
   dot.style.transform='translate('+dxp+'px,'+dyp+'px) translate(-50%,-50%)';
   ring.style.transform='translate('+rx+'px,'+ry+'px) translate(-50%,-50%) scale('+scale.toFixed(3)+') rotate('+(speed*24).toFixed(1)+'deg)';
   if(Math.abs(tx-rx)>.1||Math.abs(ty-ry)>.1||Math.abs(tx-dxp)>.1)raf=requestAnimationFrame(frame);else raf=0;
  };
  const kick=()=>{if(!raf)raf=requestAnimationFrame(frame)};
  addEventListener('pointermove',event=>{
   if(event.pointerType&&event.pointerType!=='mouse'&&event.pointerType!=='pen')return;
   tx=event.clientX;ty=event.clientY;
   if(!seen){seen=true;dxp=rx=tx;dyp=ry=ty;document.body.classList.add('halo-on')}
   kick();
  },{passive:true});
  document.addEventListener('pointerover',event=>{
   const el=event.target instanceof Element?event.target.closest('a,button,input,select,textarea,[data-halo]'):null;
   hot=Boolean(el);
   ring.classList.toggle('is-hot',hot);
   if(el)label.textContent=haloVerb(el.tagName.toLowerCase(),el.getAttribute('data-halo'));
   kick();
  },{passive:true});
  addEventListener('pointerdown',event=>{
   down=true;kick();
   const pulse=document.createElement('div');pulse.className='halo-pulse';pulse.setAttribute('aria-hidden','true');
   pulse.style.left=event.clientX+'px';pulse.style.top=event.clientY+'px';
   document.body.append(pulse);setTimeout(()=>pulse.remove(),650);
  },{passive:true});
  addEventListener('pointerup',()=>{down=false;kick()},{passive:true});
  document.documentElement.addEventListener('pointerleave',()=>{document.body.classList.remove('halo-on');seen=false});
  // Magnetic pull: primary controls lean toward the pointer, spring home.
  $$('.home-button,.nav-cta,.services-cta,.nav-control,[data-magnetic]').forEach(el=>{
   el.addEventListener('pointermove',event=>{
    const r=el.getBoundingClientRect();
    const pull=haloMagnetic(event.clientX-(r.left+r.width/2),event.clientY-(r.top+r.height/2));
    el.classList.add('is-magnetic');
    el.style.transform='translate('+pull.x+'px,'+pull.y+'px)';
   },{passive:true});
   el.addEventListener('pointerleave',()=>{
    el.classList.remove('is-magnetic');el.classList.add('magnetic-home');
    el.style.transform='';
    setTimeout(()=>el.classList.remove('magnetic-home'),500);
   });
  });
 }

 // The Thumb Deck: a floating bottom dock for one-thumb navigation on
 // small screens — five lit lamps, safe-area aware, tucks away while
 // scrolling down and returns on the way up. Desktop never sees it.
 {
  const deck=document.createElement('nav');
  deck.className='thumb-deck';deck.setAttribute('aria-label','Thumb deck');
  const icon=(paths)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>';
  const items=[
   ['home','index.html','Home','--deck-mint',icon('<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9h13v-9"/>')],
   ['work','projects.html','Work','--deck-violet',icon('<rect x="3" y="7.5" width="18" height="12" rx="2.5"/><path d="M9 7.5V6a3 3 0 0 1 6 0v1.5"/><path d="M3 13h18"/>')],
   ['labs','labs.html','Labs','--deck-cyan',icon('<circle cx="12" cy="12" r="3.2"/><ellipse cx="12" cy="12" rx="10" ry="4.4" transform="rotate(-24 12 12)"/><circle cx="20.4" cy="7.6" r="1.3" fill="currentColor" stroke="none"/>')],
   ['story','about.html','Story','--deck-amber',icon('<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.7A1.7 1.7 0 0 0 5 19.7z"/><path d="M5 19.5V4.5"/><path d="M9 8h6M9 11.5h4"/>')],
   ['proof','technologies.html','Proof','--deck-rose',icon('<path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>')],
   ['contact','contact.html','Contact','--deck-coral',icon('<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4 7.5 8 6 8-6"/>')]
  ];
  const active=thumbDeckSection(window.location.pathname);
  deck.innerHTML=items.map(([key,href,label,hue,svg])=>
   '<a class="deck-item'+(key===active?' is-active':'')+'" style="--hue:var('+hue+')" href="'+href+'"'+(key===active?' aria-current="page"':'')+'>'+svg+'<span>'+label+'</span><i aria-hidden="true"></i></a>').join('');
  document.body.append(deck);document.body.classList.add('has-thumb-deck');
  let lastY=window.scrollY,ticking=false;
  const onScroll=()=>{
   if(ticking)return;ticking=true;
   requestAnimationFrame(()=>{
    const y=window.scrollY;
    if(y>170&&y>lastY+8)deck.classList.add('is-tucked');
    else if(y<lastY-8||y<170)deck.classList.remove('is-tucked');
    lastY=y;ticking=false;
   });
  };
  addEventListener('scroll',onScroll,{passive:true});
  deck.addEventListener('focusin',()=>deck.classList.remove('is-tucked'));
 }

 // Clear transition state when a page is restored from the back-forward cache.
 window.addEventListener('pageshow',()=>document.body.classList.remove('page-leaving'));
})();