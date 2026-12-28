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
  const[repo,commits,langs,prs,rels,branches,contribs]=await Promise.allSettled([get(base),get(base+'/commits?per_page=15'),get(base+'/languages'),get(base+'/pulls?state=all&per_page=10'),get(base+'/releases?per_page=5'),get(base+'/branches?per_page=30'),get(base+'/contributors?per_page=10')]);
  if(repo.status!=='fulfilled')throw new Error('repo');
  const r=repo.value;
  document.title=r.name+' — Live Project Page';
  $('repoName').textContent=r.name;$('crumbRepo').textContent=r.name;
  $('repoDesc').textContent=r.description||'No description yet — the code speaks.';
  $('repoStatus').textContent='ON AIR — LIVE FROM GITHUB';
  $('rStars').textContent=r.stargazers_count;$('rForks').textContent=r.forks_count;
  $('rIssues').textContent=r.open_issues_count;$('rSize').textContent=r.size.toLocaleString();
  $('rPushed').textContent=ago(r.pushed_at);$('repoGh').href=r.html_url;
  const facts=$('repoFacts');facts.replaceChildren();
  [['default branch',r.default_branch],['created',new Date(r.created_at).toLocaleDateString()],['updated',ago(r.updated_at)],['watchers',r.watchers_count],['topics',(r.topics||[]).join(', ')||'—'],['license',r.license?r.license.spdx_id:'—']].forEach(([k,v])=>facts.append(el('span',null,k+': '+v)));
  const br=$('repoBranches');br.replaceChildren();
  if(branches.status==='fulfilled')branches.value.forEach(b=>br.append(el('span',null,'⎇ '+b.name)));
  if(contribs.status==='fulfilled')contribs.value.forEach(c=>br.append(el('span',null,'@'+c.login+' · '+c.contributions+' commits')));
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
 }catch{$('repoStatus').textContent='GITHUB UNREACHABLE / RATE LIMIT — TRY REFRESH';$('repoName').textContent=name}
}
load();setInterval(load,60000);
})();
