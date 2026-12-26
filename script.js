(() => {
 'use strict';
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
  menuButton.setAttribute('aria-label','Open navigation');
  navMenu?.classList.remove('open');document.body.classList.remove('menu-open');
  if(restoreFocus)menuButton.focus({preventScroll:true});
 };
 menuButton?.addEventListener('click',()=>{
  const opening=!menuIsOpen();
  menuButton.setAttribute('aria-expanded',String(opening));
  menuButton.setAttribute('aria-label',opening?'Close navigation':'Open navigation');
  navMenu?.classList.toggle('open',opening);document.body.classList.toggle('menu-open',opening);
  if(opening)menuFocusables()[0]?.focus({preventScroll:true});else menuButton.focus({preventScroll:true});
 });
 $$('#navMenu a').forEach(link=>link.addEventListener('click',()=>closeMenu()));
 document.addEventListener('pointerdown',event=>{
  if(!menuIsOpen())return;
  const target=event.target;
  if(target instanceof Node&&!navMenu?.contains(target)&&!menuButton?.contains(target))closeMenu();
 });
 window.addEventListener('resize',()=>{if(window.innerWidth>760)closeMenu()},{passive:true});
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

 // Searchable command palette.
 const commandOverlay=$('#commandOverlay'),commandInput=$('#commandInput');
 const commandResults=$('.command-results',commandOverlay||document);
 const additionalPages=[
  {href:'labs.html',name:'Labs — The Observatory',detail:'Eleven interactive instruments: CPU, sorting race, ML, neural, cache and more',keywords:'labs observatory instruments interactive experiments cpu sorting hash perceptron neural cache'},
  {href:'dashboard.html',name:'Dashboard',detail:'Live project, technology and GitHub activity',keywords:'dashboard engineering github repositories progress'},
  {href:'analytics.html',name:'Insights',detail:'Public project signals and Lighthouse performance history',keywords:'analytics insights statistics repository stars forks lighthouse performance accessibility'},
  {href:'architecture.html',name:'Architecture',detail:'Interactive source maps for Nexa, StorySpace and MAC',keywords:'architecture systems diagram modules source files nexa storyspace mac'},
  {href:'focus.html',name:'Focus',detail:'Tools, current practice and subjects to explore',keywords:'focus technologies learning interests'},
  {href:'notebook.html',name:'Notebook',detail:'Engineering decisions and project trade-offs',keywords:'notebook notes architecture decisions tradeoffs'},
  {href:'playground.html',name:'CPU Playground',detail:'Write assembly and inspect a tiny virtual CPU',keywords:'cpu assembly simulator playground registers memory'},
  {href:'algorithms.html',name:'Algorithms Lab',detail:'Step through sorting and searching with live counters',keywords:'algorithms sorting searching visualizer comparisons insertion bubble selection linear binary'},
  {href:'data-structures.html',name:'Data Structures Lab',detail:'Explore stack, queue and linked-list operations',keywords:'data structures stack queue linked list lifo fifo push pop enqueue dequeue pointers nodes'},
  {href:'timeline.html',name:'Timeline',detail:'Recent engineering activity from four public GitHub repositories',keywords:'timeline history commits changelog github portfolio nexa storyspace mac'},
  {href:'contrast.html',name:'Contrast Studio',detail:'Test WCAG text contrast and tune accessible colour pairs',keywords:'contrast accessibility wcag color colour readability foreground background aa aaa'},
  {href:'neural-lab.html',name:'Neural Network Lab',detail:'Inspect feedforward activations, weights and network layers',keywords:'neural network deep learning feedforward weights biases sigmoid relu tanh activation'},
  {href:'workbench.html',name:'Engineering Workbench',detail:'Plan tasks, restore backups and track focused sessions',keywords:'workbench tasks focus pomodoro timer backup import export local board'}
 ];
 if(commandResults){
  additionalPages.forEach((page,index)=>{
   if(Array.from(commandResults.querySelectorAll('a.command-item')).some(item=>item.getAttribute('href')===page.href))return;
   const item=document.createElement('a');item.className='command-item';item.href=page.href;item.dataset.command=page.keywords;
   item.innerHTML='<span class="command-item-icon">'+(index===0?'⌘':'▤')+'</span><span><b>'+page.name+'</b><small>'+page.detail+'</small></span><kbd>'+String(index===2?11:8+index).padStart(2,'0')+'</kbd>';
   if(page.href===currentPage)item.setAttribute('aria-current','page');
   const themeItem=$('#commandTheme',commandResults);commandResults.insertBefore(item,themeItem||null);
  });
 }
 const commandItems=$$('.command-item',commandOverlay||document),commandTheme=$('#commandTheme');
 let commandReturnFocus=null,commandIndex=0;
 const commandAnnouncement=document.createElement('p');
 commandAnnouncement.className='visually-hidden';commandAnnouncement.setAttribute('aria-live','polite');commandAnnouncement.setAttribute('aria-atomic','true');
 commandOverlay?.append(commandAnnouncement);
 const commandEmpty=document.createElement('p');
 commandEmpty.className='command-empty';commandEmpty.setAttribute('role','status');
 commandEmpty.textContent='No matching destinations. Try another keyword.';commandEmpty.hidden=true;
 commandResults?.append(commandEmpty);
 const visibleCommandItems=()=>commandItems.filter(item=>!item.hidden);
 const paintCommandSelection=()=>{
  const visible=visibleCommandItems();
  if(!visible.length){commandIndex=0;commandEmpty.hidden=false;commandItems.forEach(item=>item.classList.remove('selected'));if(commandAnnouncement)commandAnnouncement.textContent='No matching destinations.';return}
  commandIndex=Math.max(0,Math.min(commandIndex,visible.length-1));commandEmpty.hidden=true;
  commandItems.forEach(item=>item.classList.toggle('selected',item===visible[commandIndex]));
  if(commandAnnouncement)commandAnnouncement.textContent=(commandIndex+1)+' of '+visible.length+': '+visible[commandIndex].textContent.replace(/\s+/g,' ').trim();
 };
 const closeCommand=()=>{
  if(!commandOverlay||commandOverlay.hidden)return;
  commandOverlay.hidden=true;document.body.classList.remove('command-open');
  commandReturnFocus?.focus?.({preventScroll:true});
 };
 const openCommand=()=>{
  if(!commandOverlay)return;
  const menuWasOpen=menuIsOpen();commandReturnFocus=menuWasOpen?menuButton:document.activeElement;if(menuWasOpen)closeMenu(true);
  commandOverlay.hidden=false;document.body.classList.add('command-open');
  if(commandInput)commandInput.value='';
  commandItems.forEach(item=>{item.hidden=false});commandIndex=0;paintCommandSelection();
  commandInput?.focus({preventScroll:true});
 };
 $('#commandOpen')?.addEventListener('click',openCommand);
 commandInput?.addEventListener('input',()=>{
  const query=commandInput.value.trim().toLowerCase();
  commandItems.forEach(item=>{item.hidden=!(item.textContent+' '+(item.dataset.command||'')).toLowerCase().includes(query)});
  if(commandItems.includes(document.activeElement)&&document.activeElement.hidden)commandInput.focus({preventScroll:true});
  commandIndex=0;paintCommandSelection();
 });
 commandItems.forEach(item=>{
  item.addEventListener('mouseenter',()=>{const index=visibleCommandItems().indexOf(item);if(index>=0){commandIndex=index;paintCommandSelection()}});
  if(item.tagName==='A')item.addEventListener('click',closeCommand);
 });
 commandTheme?.addEventListener('click',()=>{const next=root.dataset.theme==='light'?'dark':'light';applyTheme(next);saveTheme(next);closeCommand()});
 commandOverlay?.addEventListener('pointerdown',event=>{if(event.target===commandOverlay)closeCommand()});
 document.addEventListener('keydown',event=>{
  const shortcut=(event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k';
  if(shortcut){event.preventDefault();if(commandOverlay?.hidden)openCommand();else closeCommand();return}
  if(event.key==='Escape'&&commandOverlay&&!commandOverlay.hidden){event.preventDefault();closeCommand();return}
  if(!commandOverlay||commandOverlay.hidden)return;
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
   event.preventDefault();const count=visibleCommandItems().length;if(!count)return;
   commandIndex=(commandIndex+(event.key==='ArrowDown'?1:-1)+count)%count;paintCommandSelection();
  }else if(event.key==='Enter'){
   const selected=visibleCommandItems()[commandIndex];if(selected){event.preventDefault();selected.click()}
  }else if(event.key==='Tab'){
   const focusables=[commandInput,...visibleCommandItems()].filter(Boolean),first=focusables[0],last=focusables[focusables.length-1];
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
   else if(!event.shiftKey&&(document.activeElement===last||!focusables.includes(document.activeElement))){event.preventDefault();first?.focus()}
  }
 });

 // Keyboard shortcuts overlay (?) and vim-style navigation (g then a letter).
 const shortcutDestinations=[
  ['h','index.html','Home'],['p','projects.html','Projects'],['a','about.html','About'],
  ['l','labs.html','Labs — The Observatory'],['n','notebook.html','Notebook'],
  ['r','resume.html','Resume'],['c','contact.html','Contact']
 ];
 const shortcutOverlay=document.createElement('div');
 shortcutOverlay.className='shortcut-overlay';shortcutOverlay.id='shortcutOverlay';shortcutOverlay.hidden=true;
 shortcutOverlay.innerHTML=
  '<div class="shortcut-dialog" role="dialog" aria-modal="true" aria-labelledby="shortcutTitle">'+
  '<div class="shortcut-head"><div><p>KEYBOARD</p><h2 id="shortcutTitle">Shortcuts</h2></div>'+
  '<button type="button" class="shortcut-close" id="shortcutClose" aria-label="Close keyboard shortcuts">✕</button></div>'+
  '<div class="shortcut-groups">'+
  '<section aria-label="Navigation shortcuts"><h3>GO TO — PRESS G, THEN</h3><ul>'+
  shortcutDestinations.map(([key,href,label])=>'<li><a href="'+href+'"><span>'+label+'</span><span class="shortcut-keys"><kbd>g</kbd><kbd>'+key+'</kbd></span></a></li>').join('')+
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
  '<p class="shortcut-note">Shortcuts pause while you type in a field. Nothing here needs a mouse.</p></div>';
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
   return;
  }
  if(key==='g'&&!event.shiftKey){
   pendingG=Date.now();pendingKey.textContent='g — then h · p · a · l · n · r · c, or g for top';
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

 // Clear transition state when a page is restored from the back-forward cache.
 window.addEventListener('pageshow',()=>document.body.classList.remove('page-leaving'));
})();