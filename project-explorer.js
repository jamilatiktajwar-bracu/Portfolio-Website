(() => {
  'use strict';
  const input = document.getElementById('projectSearch');
  const filters = Array.from(document.querySelectorAll('[data-project-filter]'));
  const cards = Array.from(document.querySelectorAll('[data-project-category]'));
  const count = document.getElementById('projectResultCount');
  if (!input || !filters.length || !cards.length || !count) return;
  let active = 'all';
  const update = () => {
    const query = input.value.trim().toLocaleLowerCase();
    let shown = 0;
    cards.forEach(card => {
      const matchesCategory = active === 'all' || card.dataset.projectCategory === active;
      const searchable = (card.dataset.projectSearch + ' ' + card.textContent).toLocaleLowerCase();
      const matchesQuery = !query || searchable.includes(query);
      const visible = matchesCategory && matchesQuery;
      card.hidden = !visible;
      if (visible) shown += 1;
    });
    count.textContent = shown === cards.length ? 'Showing all ' + cards.length + ' projects' : 'Showing ' + shown + ' of ' + cards.length + ' projects';
  };
  filters.forEach(button => button.addEventListener('click', () => {
    active = button.dataset.projectFilter;
    filters.forEach(item => {
      const selected = item === button;
      item.classList.toggle('is-active', selected);
      item.setAttribute('aria-pressed', String(selected));
    });
    update();
  }));
  input.addEventListener('input', update);
  update();
})();