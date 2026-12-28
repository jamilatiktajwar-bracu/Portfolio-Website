(()=>{const USER='jamilatiktajwar-bracu';
const name=new URLSearchParams(location.search).get('r')||'Portfolio-Website';
const $=id=>document.getElementById(id);
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const ago=d=>{const s=(Date.now()-new Date(d))/1e3;if(s<3600)return Math.max(1,Math.floor(s/60))+'m ago';if(s<86400)return Math.floor(s/3600)+'h ago';return Math.floor(s/86400)+'d ago'};
async function get(u){const r=await fetch(u,{headers:{Accept:'application/vnd.github+json'}});if(!r.ok)throw new Error(r.status);return r.json()}
function item(badge,cls,text,href,small){const li=el('li');li.append(el('span','live-badge '+cls,badge));const p=el('p');const a=el('a',null,text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';p.append(a);p.append(el('small',null,small));li.append(p);return li}
async function load(){
 if(name==='DLSS'){$('repoName').textContent='Not featured';$('repoDesc').textContent='This repository is not Jamil\u2019s work and is not featured here.';$('repoStatus').textContent='EXCLUDED';return}
 try{
  const base='https://api.github.com/repos/'+USER+'/'+encodeURIComponent(name);
  const[repo,commits,langs,prs,rels,issues]=await Promise.allSettled([get(base),get(base+'/commits?per_page=15'),get(base+'/languages'),get(base+'/pulls?state=all&per_page=10'),get(base+'/releases?per_page=5'),get(base+'/issues?state=open&per_page=10')]);
  if(repo.status!=='fulfilled')throw new Error('repo');
  const r=repo.value;
  document.title=r.name+' — Live Project Page';
  $('repoName').textContent=r.name;$('crumbRepo').textContent=r.name;
  $('repoDesc').textContent=r.description||'No description yet — the code speaks.';
  $('repoStatus').textContent='ON AIR — LIVE FROM GITHUB';
  $('rStars').textContent=r.stargazers_count;$('rForks').textContent=r.forks_count;
  $('rIssues').textContent=r.open_issues_count;$('rSize').textContent=r.size.toLocaleString();
  $('rPushed').textContent=ago(r.pushed_at);$('repoGh').href=r.html_url;
  const lg=$('repoLangs');lg.replaceChildren();
  if(langs.status==='fulfilled'){const tot=Object.values(langs.value).reduce((a,b)=>a+b,0)||1;
   Object.entries(langs.value).forEach(([k,v])=>lg.append(el('span',null,k+' '+(v/tot*100).toFixed(1)+'%')));}
  const cf=$('repoCommits');cf.replaceChildren();
  if(commits.status==='fulfilled')commits.value.forEach(c=>cf.append(item('COMMIT','',c.commit.message.split('\n')[0],c.html_url,c.sha.slice(0,7)+' · '+c.commit.author.name+' · '+ago(c.commit.author.date))));
  if(!cf.children.length)cf.append(el('li','live-empty','No commits readable.'));
  const pf=$('repoPrs');pf.replaceChildren();
  if(prs.status==='fulfilled')prs.value.forEach(p=>pf.append(item('PR #'+p.number,'pr',p.title+' ('+p.state+')',p.html_url,ago(p.created_at))));
  if(!pf.children.length)pf.append(el('li','live-empty','No pull requests yet.'));
  const rf=$('repoReleases');rf.replaceChildren();
  if(rels.status==='fulfilled')rels.value.forEach(x=>rf.append(item('RELEASE','rel',x.tag_name+' — '+(x.name||''),x.html_url,ago(x.published_at))));
  if(!rf.children.length)rf.append(el('li','live-empty','No releases yet.'));
  const isf=$('repoIssues');if(isf){isf.replaceChildren();
   if(issues.status==='fulfilled')issues.value.filter(x=>!x.pull_request).forEach(x=>isf.append(item('ISSUE #'+x.number,'',x.title,x.html_url,ago(x.created_at)+' · '+(x.labels||[]).map(l=>l.name).join(', '))));
   if(!isf.children.length)isf.append(el('li','live-empty','No open issues — clean board.'));}
  const det=$('repoDetails');if(det){det.replaceChildren();
   const rows=[['DEFAULT BRANCH',r.default_branch],['LICENSE',r.license?r.license.spdx_id||r.license.name:'—'],['TOPICS',(r.topics||[]).join(' · ')||'—'],['CREATED',new Date(r.created_at).toLocaleDateString()],['LAST UPDATED',ago(r.updated_at)],['WATCHERS',r.watchers_count],['FORK',r.fork?'yes':'no — original'],['ARCHIVED',r.archived?'yes':'no']];
   if(r.homepage)rows.push(['HOMEPAGE',r.homepage]);
   rows.forEach(([k,v])=>{const d=el('div','live-detail');d.append(el('span',null,k));d.append(el('strong',null,String(v)));det.append(d)});}
 }catch{$('repoStatus').textContent='GITHUB UNREACHABLE / RATE LIMIT — TRY REFRESH';$('repoName').textContent=name}
}
load();setInterval(()=>{if(!document.hidden)load()},300000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
})();
