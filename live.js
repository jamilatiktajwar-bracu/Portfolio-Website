(()=>{const USER='jamilatiktajwar-bracu',EXCLUDE=new Set(['DLSS']);
const $=id=>document.getElementById(id);
const ago=d=>{const s=(Date.now()-new Date(d))/1e3;if(s<60)return'just now';if(s<3600)return Math.floor(s/60)+'m ago';if(s<86400)return Math.floor(s/3600)+'h ago';return Math.floor(s/86400)+'d ago'};
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const link=(href,x)=>{const a=el('a',null,x);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a};
let rateLeft=null;
async function get(u){const r=await fetch(u,{headers:{Accept:'application/vnd.github+json'}});const rl=r.headers.get('x-ratelimit-remaining');if(rl!=null)rateLeft=rl;if(!r.ok)throw new Error(r.status);return r.json()}
function render(data,cached){
 const{user,repos,events}=data;
 const mine=repos.filter(r=>!EXCLUDE.has(r.name));
 if($('totRepos'))$('totRepos').textContent=mine.length;
 if($('totStars'))$('totStars').textContent=mine.reduce((a,r)=>a+r.stargazers_count,0);
 if($('totForks'))$('totForks').textContent=mine.reduce((a,r)=>a+r.forks_count,0);
 if($('totFollowers'))$('totFollowers').textContent=user.followers;
 if($('totEvents'))$('totEvents').textContent=events.length;
 if($('totIssues'))$('totIssues').textContent=mine.reduce((a,r)=>a+r.open_issues_count,0);
 if($('totWatchers'))$('totWatchers').textContent=mine.reduce((a,r)=>a+(r.watchers_count||0),0);
 if($('totFollowing'))$('totFollowing').textContent=user.following??'—';
 if($('totGists'))$('totGists').textContent=user.public_gists??'—';
 if($('totSince'))$('totSince').textContent=user.created_at?new Date(user.created_at).getFullYear():'—';
 if($('rateBudget'))$('rateBudget').textContent=rateLeft!=null?('API BUDGET '+rateLeft+'/60 THIS HOUR'):'API BUDGET —';
 const spec=$('langSpectrum');
 if(spec){spec.replaceChildren();const by={};let tot=0;
  mine.forEach(r=>{if(r.language&&r.size){by[r.language]=(by[r.language]||0)+r.size;tot+=r.size}});
  const rows=Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,8);
  if(!rows.length||!tot)spec.append(el('p','live-empty','No language data yet.'));
  rows.forEach(([k,v],i)=>{const pct=v/tot*100;const row=el('div','lang-row');
   row.append(el('span','lang-name',k));
   const bar=el('span','lang-bar');const fill=el('i','lang-fill f'+(i%4));fill.style.width=Math.max(2,pct).toFixed(1)+'%';bar.append(fill);row.append(bar);
   row.append(el('span','lang-pct',pct.toFixed(1)+'%'));spec.append(row)});}
 if($('liveStatus'))$('liveStatus').textContent=cached?'SHOWING LAST SAVED BROADCAST (GITHUB UNREACHABLE / RATE LIMIT)':'ON AIR — LIVE FROM GITHUB';
 if($('liveClock'))$('liveClock').textContent='UPDATED '+new Date(data.at).toLocaleTimeString();
 const feed=$('liveFeed');
 if(feed){feed.replaceChildren();
  events.filter(e=>!EXCLUDE.has((e.repo.name||'').split('/')[1])).slice(0,30).forEach(e=>{
   const repo=e.repo.name.split('/')[1];let badge='EVENT',cls='',text=e.type,href='https://github.com/'+e.repo.name;
   if(e.type==='PushEvent'){badge='PUSH';const n=e.payload.commits?e.payload.commits.length:e.payload.size||0;text=n?`Pushed ${n} commit${n===1?'':'s'} to ${repo} (${(e.payload.ref||'').replace('refs/heads/','')})`:`Pushed to ${repo} (${(e.payload.ref||'').replace('refs/heads/','')})`;const c=e.payload.commits&&e.payload.commits[e.payload.commits.length-1];if(c)text+=' — '+c.message.split('\n')[0]}
   else if(e.type==='PullRequestEvent'){badge='PULL REQUEST';cls='pr';text=`${e.payload.action} PR #${e.payload.pull_request.number} in ${repo} — ${e.payload.pull_request.title}`;href=e.payload.pull_request.html_url}
   else if(e.type==='CreateEvent'){badge='CREATED';cls='rel';text=`Created ${e.payload.ref_type} ${e.payload.ref||''} in ${repo}`}
   else if(e.type==='ReleaseEvent'){badge='RELEASE';cls='rel';text=`Released ${e.payload.release.tag_name} of ${repo}`;href=e.payload.release.html_url}
   else if(e.type==='IssuesEvent'){badge='ISSUE';text=`${e.payload.action} issue in ${repo} — ${e.payload.issue.title}`;href=e.payload.issue.html_url}
   else if(e.type==='WatchEvent'){badge='STAR';cls='rel';text=`${repo} was starred`}
   else if(e.type==='ForkEvent'){badge='FORK';cls='rel';text=`${repo} was forked`}
   else return;
   const li=el('li');li.append(el('span','live-badge '+cls,badge));
   const p=el('p');p.append(link(href,text));p.append(el('small',null,repo+' · '+ago(e.created_at)));li.append(p);feed.append(li);
  });
  if(!feed.children.length)feed.append(el('li','live-empty','No recent public activity.'));
 }
 const grid=$('liveRepos');
 if(grid){grid.replaceChildren();
  mine.slice().sort((a,b)=>new Date(b.pushed_at)-new Date(a.pushed_at)).forEach(r=>{
   const card=el('article','live-repo');
   card.append(el('h3',null,r.name));
   card.append(el('p',null,r.description||'No description yet — the code speaks.'));
   const meta=el('div','live-meta');
   [r.language||'—','★ '+r.stargazers_count,'⑂ '+r.forks_count,'issues '+r.open_issues_count,'pushed '+ago(r.pushed_at)].forEach(x=>meta.append(el('span',null,x)));
   card.append(meta);
   const links=el('div','live-links');
   const detail=el('a','live-btn','Project page →');detail.href='repo.html?r='+encodeURIComponent(r.name);links.append(detail);
   links.append(link(r.html_url,'GitHub ↗'));card.append(links);grid.append(card);
  });
 }
 const pulse=$('pulseWeek');
 if(pulse){pulse.replaceChildren();const days=[];const now=new Date();now.setHours(0,0,0,0);
  for(let k=6;k>=0;k--){const d=new Date(now);d.setDate(d.getDate()-k);days.push({d,pushes:0,commits:0,events:0})}
  events.filter(e=>!EXCLUDE.has((e.repo.name||'').split('/')[1])).forEach(e=>{const t=new Date(e.created_at);t.setHours(0,0,0,0);const slot=days.find(x=>x.d.getTime()===t.getTime());if(!slot)return;slot.events++;if(e.type==='PushEvent'){slot.pushes++;slot.commits+=(e.payload.commits?e.payload.commits.length:e.payload.size||0)}});
  const max=Math.max(1,...days.map(x=>x.events));
  days.forEach((x,idx)=>{const col=el('div','pulse-col'+(idx===6?' today':''));const bar=el('i','pulse-bar');bar.style.height=Math.max(6,x.events/max*100)+'%';bar.title=x.d.toDateString()+': '+x.pushes+' pushes'+(x.commits?', '+x.commits+' commits':'')+', '+x.events+' events';const track=el('span','pulse-track');track.append(bar);col.append(track);
   col.append(el('strong',null,String(x.events)));col.append(el('small',null,idx===6?'TODAY':x.d.toLocaleDateString(undefined,{weekday:'short'}).toUpperCase()));pulse.append(col)});
  const tot=days.reduce((a,x)=>({p:a.p+x.pushes,c:a.c+x.commits}),{p:0,c:0});
  if($('pulseNote'))$('pulseNote').textContent='Last 7 days on air: '+tot.p+' pushes'+(tot.c?' · '+tot.c+' commits':'')+' in the public stream (GitHub caps the feed, so this is a floor, not a ceiling).';}
 const ticker=$('liveTicker');
 if(ticker){ticker.replaceChildren();const items=[];
  events.filter(e=>!EXCLUDE.has((e.repo.name||'').split('/')[1])).slice(0,14).forEach(e=>{const repo=e.repo.name.split('/')[1];
   if(e.type==='PushEvent'){const c=e.payload.commits&&e.payload.commits[e.payload.commits.length-1];items.push('PUSH '+repo+(c?' — '+c.message.split('\n')[0]:''))}
   else if(e.type==='PullRequestEvent')items.push('PR #'+e.payload.pull_request.number+' '+repo+' — '+e.payload.pull_request.title);
   else if(e.type==='ReleaseEvent')items.push('RELEASE '+e.payload.release.tag_name+' '+repo);
   else if(e.type==='CreateEvent')items.push('CREATED '+e.payload.ref_type+' '+(e.payload.ref||'')+' '+repo);});
  if(!items.length)items.push('Broadcast is live from GitHub');
  [...items,...items].forEach(x=>ticker.append(el('span','ticker-item',x)));}
 const home=$('homeLiveText');
 if(home){const e=events.find(x=>x.type==='PushEvent');const today=new Date();today.setHours(0,0,0,0);const tp=events.filter(x=>x.type==='PushEvent'&&new Date(x.created_at)>=today).length;home.textContent=e?('Latest push: '+e.repo.name.split('/')[1]+' · '+ago(e.created_at)+(tp?' · '+tp+' push'+(tp===1?'':'es')+' today':'')):'Broadcast is live';}
}
async function load(){
 try{
  const[user,repos,events]=await Promise.all([
   get('https://api.github.com/users/'+USER),
   get('https://api.github.com/users/'+USER+'/repos?per_page=100&sort=pushed'),
   get('https://api.github.com/users/'+USER+'/events/public?per_page=50')]);
  const data={user,repos,events,at:Date.now()};
  try{localStorage.setItem('gh-live-snapshot',JSON.stringify(data))}catch{}
  render(data,false);
 }catch{
  try{const s=JSON.parse(localStorage.getItem('gh-live-snapshot'));if(s){render(s,true);return}}catch{}
  try{const s=await get('data/github-snapshot.json');render(s,true);return}catch{}
  if($('liveStatus'))$('liveStatus').textContent='GITHUB UNREACHABLE — TRY REFRESH';
  const f=$('liveFeed');if(f)f.replaceChildren(el('li','live-empty','Could not reach GitHub right now.'));
 }
}
load();setInterval(()=>{if(!document.hidden)load()},300000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
const b=$('liveRefresh');if(b)b.addEventListener('click',load);
})();
