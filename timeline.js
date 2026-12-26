(() => {
'use strict';
const repositories=[
 {key:'portfolio',label:'Portfolio',name:'Portfolio-Website',url:'https://github.com/jamilatiktajwar-bracu/Portfolio-Website'},
 {key:'nexa',label:'Nexa Machine',name:'Nexa_Machine',url:'https://github.com/jamilatiktajwar-bracu/Nexa_Machine'},
 {key:'storyspace',label:'StorySpace',name:'JAVA-OOPS',url:'https://github.com/jamilatiktajwar-bracu/JAVA-OOPS'},
 {key:'mac',label:'MAC',name:'MAC',url:'https://github.com/jamilatiktajwar-bracu/MAC'},
 {key:'metro',label:'Metro Dash 3D',name:'Subway_surf',url:'https://github.com/jamilatiktajwar-bracu/Subway_surf'}
];
const state={events:[],activeFilter:'all',query:'',year:'all',failures:[],loading:false};
const $=selector=>document.querySelector(selector),list=$('#timelineList'),status=$('#timelineStatus'),refresh=$('#refreshTimeline'),search=$('#timelineSearch'),yearSelect=$('#timelineYear'),count=$('#timelineShownCount'),filters=Array.from(document.querySelectorAll('[data-filter]'));
const el=(tag,cls,content)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(content!==undefined)node.textContent=content;return node};
const dateText=value=>new Intl.DateTimeFormat(undefined,{day:'numeric',month:'short',year:'numeric'}).format(new Date(value));
const monthText=value=>new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric'}).format(new Date(value));
const shortDate=value=>new Intl.DateTimeFormat(undefined,{day:'numeric',month:'short'}).format(new Date(value));
const metric=(id,value)=>{const node=document.getElementById(id);if(node)node.textContent=value};
function renderMetrics(){metric('timelineCommitCount',String(state.events.length));metric('timelineProjectCount',String(new Set(state.events.map(item=>item.repoKey)).size));metric('timelineLatest',state.events.length?shortDate(state.events[0].date):'—')}
function renderYears(){
 const years=Array.from(new Set(state.events.map(item=>new Date(item.date).getFullYear()).filter(Number.isFinite))).sort((a,b)=>b-a),selected=state.year;
 yearSelect.replaceChildren();const all=el('option','','All years');all.value='all';yearSelect.append(all);
 years.forEach(value=>{const option=el('option','',String(value));option.value=String(value);yearSelect.append(option)});
 state.year=years.includes(Number(selected))?selected:'all';yearSelect.value=state.year;
}
function renderTimeline(){
 const query=state.query.trim().toLowerCase();
 const visible=state.events.filter(item=>(state.activeFilter==='all'||item.repoKey===state.activeFilter)&&(state.year==='all'||new Date(item.date).getFullYear()===Number(state.year))&&(!query||(item.message+' '+item.repoLabel+' '+item.author+' '+item.sha).toLowerCase().includes(query)));
 count.textContent=visible.length+' / '+state.events.length;list.setAttribute('aria-busy',String(state.loading));list.replaceChildren();
 if(!visible.length){list.append(el('p','timeline-empty',state.events.length?'No commits match these filters. Try another project, year or search term.':state.loading?'Loading recent commits from GitHub…':'No public commit history could be loaded. Check your connection and refresh the feed.'));return}
 const groups=new Map();
 visible.forEach(item=>{const date=new Date(item.date),key=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0');if(!groups.has(key))groups.set(key,{key,label:monthText(item.date),events:[]});groups.get(key).events.push(item)});
 groups.forEach(group=>{
  const section=el('section','timeline-month'),monthHead=el('h3'),monthNum=el('span','timeline-month-num',group.key.slice(5));monthHead.append(monthNum,document.createTextNode(group.label));section.append(monthHead);
  group.events.forEach(item=>{
   const card=el('article','timeline-event'),main=el('div','timeline-event-main'),top=el('div','timeline-event-top');
   top.append(el('span','timeline-repo-label',item.repoLabel),el('span','timeline-author',item.author||'GitHub contributor'));main.append(top);
   const heading=el('h4'),link=el('a','',item.message||'Untitled commit');link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';heading.append(link);main.append(heading);
   const meta=el('div','timeline-event-meta');meta.append(el('span','',item.sha.slice(0,7)));
   const repoLink=el('a','','View repository ↗');repoLink.href=item.repoUrl;repoLink.target='_blank';repoLink.rel='noopener noreferrer';meta.append(repoLink);main.append(meta);
   const time=el('time','',dateText(item.date));time.dateTime=item.date;card.dataset.repo=item.repoKey;card.append(main,time);section.append(card);
  });
  list.append(section);
 });
}
function updateStatus(){
 const successful=repositories.length-state.failures.length;
 status.textContent=state.loading?'Refreshing recent commit history from GitHub…':successful===repositories.length?'Loaded '+state.events.length+' recent commits across all '+repositories.length+' public repositories. Showing the latest entries returned by GitHub.':successful>0?'Loaded '+state.events.length+' commits from '+successful+' of '+repositories.length+' repositories. '+state.failures.map(item=>item.label).join(', ')+' could not be reached.':'GitHub activity is currently unavailable. Use Refresh to try again.';
}
async function loadRepository(repository){
 const response=await fetch('https://api.github.com/repos/jamilatiktajwar-bracu/'+repository.name+'/commits?per_page=18',{headers:{Accept:'application/vnd.github+json'}});
 if(!response.ok)throw new Error('GitHub API returned '+response.status);
 const records=await response.json();if(!Array.isArray(records))throw new Error('Unexpected GitHub response');
 return records.map(record=>{
  const sha=typeof record.sha==='string'?record.sha:'',commit=record.commit||{},date=commit.committer?.date||commit.author?.date;
  if(!sha||!date||Number.isNaN(new Date(date).getTime()))return null;
  const message=typeof commit.message==='string'?commit.message:'';
  return {repoKey:repository.key,repoLabel:repository.label,repoUrl:repository.url,sha,date,author:record.author?.login||commit.author?.name||'GitHub contributor',message:message.split(/\r?\n/,1)[0].trim()||'Untitled commit',url:repository.url+'/commit/'+encodeURIComponent(sha)};
 }).filter(Boolean);
}
async function refreshHistory(){
 if(state.loading)return;state.loading=true;refresh.disabled=true;refresh.setAttribute('aria-busy','true');updateStatus();renderTimeline();
 const results=await Promise.allSettled(repositories.map(loadRepository)),events=[],failures=[];
 results.forEach((result,index)=>{if(result.status==='fulfilled')events.push(...result.value);else failures.push({label:repositories[index].label,message:result.reason?.message||'Request failed'})});
 const unique=new Map();events.forEach(item=>unique.set(item.repoKey+':'+item.sha,item));
 state.events=Array.from(unique.values()).sort((a,b)=>new Date(b.date)-new Date(a.date));state.failures=failures;state.loading=false;
 refresh.disabled=false;refresh.removeAttribute('aria-busy');renderYears();renderMetrics();updateStatus();renderTimeline();
}
filters.forEach(button=>button.addEventListener('click',()=>{state.activeFilter=button.dataset.filter||'all';filters.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));renderTimeline()}));
search.addEventListener('input',()=>{state.query=search.value;renderTimeline()});
yearSelect.addEventListener('change',()=>{state.year=yearSelect.value;renderTimeline()});
refresh.addEventListener('click',refreshHistory);renderMetrics();refreshHistory();
})();