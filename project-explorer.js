(() => {
  'use strict';
  const input=document.getElementById('projectSearch');
  const filters=Array.from(document.querySelectorAll('[data-project-filter]'));
  const cards=Array.from(document.querySelectorAll('[data-project-category]'));
  const count=document.getElementById('projectResultCount');
  const reset=document.getElementById('projectReset');
  const emptyState=document.getElementById('projectEmptyState');
  if(!input||!filters.length||!cards.length||!count||!reset||!emptyState)return;
  const categories=new Set(filters.map(button=>button.dataset.projectFilter));
  let active='all';
  const setActive=category=>{
    active=categories.has(category)?category:'all';
    filters.forEach(button=>{
      const selected=button.dataset.projectFilter===active;
      button.classList.toggle('is-active',selected);
      button.setAttribute('aria-pressed',String(selected));
    });
  };
  const readUrlState=()=>{
    const params=new URLSearchParams(window.location.search);
    input.value=(params.get('q')||'').slice(0,80);
    setActive(params.get('category'));
  };
  const writeUrlState=()=>{
    const url=new URL(window.location.href);
    const query=input.value.trim();
    if(query)url.searchParams.set('q',query);else url.searchParams.delete('q');
    if(active==='all')url.searchParams.delete('category');else url.searchParams.set('category',active);
    window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
  };
  const update=(syncUrl=true)=>{
    const query=input.value.trim().toLocaleLowerCase();
    let shown=0;
    cards.forEach(card=>{
      const matchesCategory=active==='all'||card.dataset.projectCategory===active;
      const searchable=(card.dataset.projectSearch+' '+card.textContent).toLocaleLowerCase();
      const visible=matchesCategory&&(!query||searchable.includes(query));
      card.hidden=!visible;
      if(visible)shown+=1;
    });
    if(shown===cards.length&&!query&&active==='all')count.textContent='Showing all '+cards.length+' projects';
    else if(shown===0)count.textContent='No matching projects · 0 of '+cards.length;
    else count.textContent='Showing '+shown+' of '+cards.length+' projects';
    emptyState.hidden=shown!==0;
    reset.disabled=!input.value.trim()&&active==='all';
    if(syncUrl)writeUrlState();
  };
  filters.forEach(button=>button.addEventListener('click',()=>{
    setActive(button.dataset.projectFilter);
    update();
  }));
  input.addEventListener('input',()=>update());
  reset.addEventListener('click',()=>{
    input.value='';
    setActive('all');
    update();
    input.focus();
  });
  window.addEventListener('popstate',()=>{
    readUrlState();
    update(false);
  });
  document.addEventListener('keydown',event=>{
    const target=event.target;
    const editing=target&&(target.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
    if (event.key === '/' && !editing && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      input.focus();
    } else if (event.key === 'Escape' && document.activeElement === input && input.value) {
      input.value='';
      update();
    }
  });
  readUrlState();
  update();
})();