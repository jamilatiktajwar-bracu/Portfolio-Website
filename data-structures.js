(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const ui = {
    tabs: Array.from(document.querySelectorAll('[data-structure]')),
    operation: byId('operationSelect'),
    valueField: byId('valueField'),
    value: byId('valueInput'),
    positionField: byId('positionField'),
    position: byId('positionInput'),
    apply: byId('applyOperation'),
    undo: byId('undoOperation'),
    reset: byId('resetStructure'),
    help: byId('operationHelp'),
    status: byId('structureStatus'),
    state: byId('structureState'),
    type: byId('structureType'),
    count: byId('structureCount'),
    canvas: byId('structureCanvas'),
    pointer: byId('pointerReadout'),
    elements: byId('elementCount'),
    operations: byId('operationCount'),
    cost: byId('operationCost'),
    tag: byId('operationTag'),
    title: byId('operationTitleLive'),
    description: byId('operationDescription'),
    history: byId('structureHistory'),
    historyCount: byId('historyCount'),
    ruleTitle: byId('ruleTitle'),
    ruleDescription: byId('ruleDescription')
  };
  if (!ui.operation || !ui.canvas || !ui.apply) return;

  const definitions = {
    stack: {
      title: 'STACK / LIFO',
      rule: 'Stack discipline',
      ruleText: 'A stack is useful when the newest task should be handled first, such as undo history, browser back navigation or function calls.',
      empty: 'The stack has no items. Push a value to add the first element.',
      operations: [
        ['push', 'Push', true, false, 'Push places a new value at the top of the stack.', 'O(1)'],
        ['pop', 'Pop', false, false, 'Pop removes the top value and returns it.', 'O(1)'],
        ['peek', 'Peek', false, false, 'Peek reads the top value without removing it.', 'O(1)'],
        ['clear', 'Clear stack', false, false, 'Clear removes every item from the stack.', 'O(n)']
      ]
    },
    queue: {
      title: 'QUEUE / FIFO',
      rule: 'Queue discipline',
      ruleText: 'A queue preserves arrival order. It is useful for job scheduling, message handling and breadth-first search.',
      empty: 'The queue is empty. Enqueue a value at the back to begin.',
      operations: [
        ['enqueue', 'Enqueue', true, false, 'Enqueue adds a new value at the back of the queue.', 'O(1)*'],
        ['dequeue', 'Dequeue', false, false, 'Dequeue removes and returns the front value.', 'O(1)*'],
        ['front', 'Read front', false, false, 'Front reads the next value without removing it.', 'O(1)'],
        ['clear', 'Clear queue', false, false, 'Clear removes all queued values.', 'O(n)']
      ]
    },
    list: {
      title: 'SINGLY LINKED LIST',
      rule: 'Pointer connections',
      ruleText: 'A linked list stores values in nodes. Each node points to the next node, so insertions can be constant-time when the target node is already known.',
      empty: 'The list is empty. Append or prepend a node to create the head.',
      operations: [
        ['append', 'Append', true, false, 'Append connects a new node after the current tail.', 'O(1)'],
        ['prepend', 'Prepend', true, false, 'Prepend makes a new node the head and points it at the previous head.', 'O(1)'],
        ['insert', 'Insert at index', true, true, 'Insert traverses to the node before the selected index, then reconnects the links.', 'O(n)'],
        ['remove', 'Remove at index', false, true, 'Remove finds the previous node and changes its next pointer to skip the removed node.', 'O(n)'],
        ['find', 'Find value', true, false, 'Find follows next pointers until the requested value is reached or the list ends.', 'O(n)'],
        ['reverse', 'Reverse links', false, false, 'Reverse flips every next pointer and makes the old tail the new head.', 'O(n)'],
        ['clear', 'Clear list', false, false, 'Clear releases the linked nodes and resets both head and tail.', 'O(n)']
      ]
    }
  };

  const clone = value => JSON.parse(JSON.stringify(value));
  const sample = kind => {
    if (kind === 'stack') return {items:[18,42,7,31]};
    if (kind === 'queue') return {items:[18,42,7,31],head:0};
    return {
      nodes:{1:{id:1,value:18,next:2},2:{id:2,value:42,next:3},3:{id:3,value:7,next:4},4:{id:4,value:31,next:null}},
      head:1,tail:4,nextId:5
    };
  };

  let kind = 'stack';
  let state = sample(kind);
  let operationCount = 0;
  let history = [];
  let undoStack = [];
  let lastCost = '—';
  let lastHighlight = null;

  const setStatus = (message, type) => {
    ui.status.textContent = message;
    ui.status.classList.toggle('is-error', type === 'error');
    ui.status.classList.toggle('is-success', type === 'success');
  };

  const orderedNodes = () => {
    const result = [];
    let id = state.head;
    const seen = new Set();
    while (id !== null && Object.prototype.hasOwnProperty.call(state.nodes, id) && !seen.has(id)) {
      seen.add(id);
      const node = state.nodes[id];
      result.push(node);
      id = node.next;
      if (result.length > 20) break;
    }
    return result;
  };

  const values = () => {
    if (kind === 'stack') return state.items.slice();
    if (kind === 'queue') return state.items.slice(state.head);
    return orderedNodes().map(node => node.value);
  };

  const operationInfo = () => definitions[kind].operations.find(item => item[0] === ui.operation.value) || definitions[kind].operations[0];

  const updateOperationControls = () => {
    const definition = definitions[kind];
    ui.operation.replaceChildren();
    definition.operations.forEach(item => {
      const option = document.createElement('option');
      option.value = item[0];
      option.textContent = item[1];
      ui.operation.append(option);
    });
    updateInputVisibility();
  };

  const updateInputVisibility = () => {
    const info = operationInfo();
    ui.valueField.hidden = !info[2];
    ui.positionField.hidden = !info[3];
    ui.help.textContent = info[4];
    ui.title.textContent = info[1];
    ui.description.textContent = info[4];
    ui.cost.textContent = info[5];
    ui.tag.textContent = 'OPERATION GUIDE';
  };

  const renderStack = () => {
    const list = document.createElement('div');
    list.className = 'structure-stack-nodes';
    state.items.forEach((value, index) => {
      const node = document.createElement('div');
      node.className = 'structure-node' + (index === state.items.length - 1 ? ' is-latest' : '');
      node.textContent = String(value);
      list.append(node);
    });
    const marker = document.createElement('div');
    marker.className = 'structure-stack-marker';
    marker.append(document.createTextNode('TOP '));
    const arrow = document.createElement('span');
    arrow.textContent = '↓';
    marker.append(arrow);
    ui.canvas.replaceChildren(marker, list);
    if (!state.items.length) ui.canvas.append(emptyNotice());
    ui.canvas.classList.toggle('is-empty', state.items.length === 0);
    ui.canvas.setAttribute('aria-label', 'Stack visualisation with values from bottom to top: ' + (state.items.join(', ') || 'empty'));
    ui.pointer.innerHTML = '';
    addPointer('TOP POINTER', state.items.length ? String(state.items[state.items.length - 1]) : 'NULL');
    addPointer('REMOVAL', 'TOP');
  };

  const renderQueue = () => {
    const queue = document.createElement('div');
    queue.className = 'structure-queue';
    const visible = state.items.slice(state.head);
    visible.forEach((value, index) => {
      if (index) {
        const arrow = document.createElement('span');
        arrow.className = 'structure-queue-arrow';
        arrow.textContent = '→';
        queue.append(arrow);
      }
      const node = document.createElement('div');
      node.className = 'structure-queue-node' + (index === 0 ? ' is-head' : '') + (index === visible.length - 1 ? ' is-tail' : '');
      node.textContent = String(value);
      if (index === 0 || index === visible.length - 1) {
        const tag = document.createElement('small');
        tag.textContent = index === 0 && visible.length === 1 ? 'HEAD / TAIL' : index === 0 ? 'HEAD' : 'TAIL';
        node.append(tag);
      }
      queue.append(node);
    });
    ui.canvas.replaceChildren(queue);
    if (!visible.length) ui.canvas.append(emptyNotice());
    ui.canvas.classList.toggle('is-empty', visible.length === 0);
    ui.canvas.setAttribute('aria-label', 'Queue visualisation from head to tail: ' + (visible.join(', ') || 'empty'));
    ui.pointer.innerHTML = '';
    addPointer('HEAD POINTER', visible.length ? String(visible[0]) : 'NULL');
    addPointer('TAIL POINTER', visible.length ? String(visible[visible.length - 1]) : 'NULL');
  };

  const renderList = () => {
    const list = document.createElement('div');
    list.className = 'structure-linked-list';
    const nodes = orderedNodes();
    nodes.forEach((entry, index) => {
      const node = document.createElement('div');
      node.className = 'structure-linked-node';
      const value = document.createElement('span');
      value.textContent = String(entry.value);
      const link = document.createElement('small');
      link.textContent = entry.next === null ? '∅' : '↗';
      node.append(value, link);
      list.append(node);
      if (entry.next !== null) {
        const arrow = document.createElement('span');
        arrow.className = 'structure-linked-arrow';
        arrow.textContent = '→';
        list.append(arrow);
      }
    });
    if (nodes.length) {
      const end = document.createElement('span');
      end.className = 'structure-null';
      end.textContent = 'NULL';
      list.append(end);
    }
    ui.canvas.replaceChildren(list);
    if (!nodes.length) ui.canvas.append(emptyNotice());
    ui.canvas.classList.toggle('is-empty', nodes.length === 0);
    ui.canvas.setAttribute('aria-label', 'Singly linked list: ' + (nodes.map(node => node.value).join(' points to ') || 'empty'));
    ui.pointer.innerHTML = '';
    addPointer('HEAD POINTER', nodes.length ? String(nodes[0].value) : 'NULL');
    addPointer('TAIL POINTER', nodes.length ? String(nodes[nodes.length - 1].value) : 'NULL');
  };

  const emptyNotice = () => {
    const notice = document.createElement('p');
    notice.className = 'structure-empty';
    notice.textContent = 'The structure is empty.';
    return notice;
  };

  const addPointer = (label, value) => {
    const name = document.createElement('span');
    name.textContent = label;
    const content = document.createElement('b');
    content.textContent = value;
    ui.pointer.append(name, content);
  };

  const renderHistory = () => {
    ui.history.replaceChildren();
    const latest = history.slice(-6).reverse();
    ui.historyCount.textContent = history.length + (history.length === 1 ? ' EVENT' : ' EVENTS');
    if (!latest.length) {
      const empty = document.createElement('li');
      empty.className = 'structure-history-empty';
      empty.textContent = 'Your operations will appear here.';
      ui.history.append(empty);
      return;
    }
    latest.forEach((entry, index) => {
      const item = document.createElement('li');
      const number = document.createElement('span');
      number.textContent = String(history.length - index).padStart(2, '0');
      const body = document.createElement('div');
      const title = document.createElement('b');
      title.textContent = entry.title;
      const detail = document.createElement('small');
      detail.textContent = entry.detail;
      body.append(title, detail);
      item.append(number, body);
      ui.history.append(item);
    });
  };

  const render = () => {
    if (kind === 'stack') renderStack();
    else if (kind === 'queue') renderQueue();
    else renderList();

    const size = values().length;
    ui.type.textContent = definitions[kind].title;
    ui.count.textContent = size + (size === 1 ? ' ELEMENT' : ' ELEMENTS');
    ui.elements.textContent = String(size);
    ui.operations.textContent = String(operationCount);
    ui.undo.disabled = undoStack.length === 0;
    ui.state.innerHTML = '<i></i> ' + (size ? 'ACTIVE' : 'EMPTY');
    renderHistory();
  };

  const checkpoint = () => {
    undoStack.push({state:clone(state),history:clone(history),operationCount,lastCost,lastHighlight});
    if (undoStack.length > 30) undoStack.shift();
  };

  const commit = (title, detail, cost, highlight) => {
    operationCount += 1;
    lastCost = cost;
    lastHighlight = highlight ?? null;
    history.push({title,detail});
    if (history.length > 30) history.shift();
    ui.cost.textContent = cost;
    render();
    setStatus(detail, 'success');
  };

  const readValue = () => {
    const text = ui.value.value.trim();
    if (!/^\d+$/.test(text)) throw new Error('Enter a whole-number value from 0 to 999.');
    const value = Number(text);
    if (!Number.isSafeInteger(value) || value < 0 || value > 999) throw new Error('Values must be between 0 and 999.');
    return value;
  };

  const readPosition = max => {
    const text = ui.position.value.trim();
    if (!/^\d+$/.test(text)) throw new Error('Enter a whole-number index.');
    const value = Number(text);
    if (!Number.isSafeInteger(value) || value < 0 || value > max) throw new Error('Choose an index from 0 to ' + max + '.');
    return value;
  };

  const compactQueue = () => {
    if (state.head > 24 && state.head > state.items.length / 2) {
      state.items = state.items.slice(state.head);
      state.head = 0;
    }
  };

  const runOperation = () => {
    const operation = ui.operation.value;
    const info = operationInfo();
    const isList = kind === 'list';
    try {
      const value = info[2] ? readValue() : null;
      const position = info[3] ? readPosition(isList ? orderedNodes().length - (operation === 'insert' ? 0 : 1) : 0) : null;
      const size = values().length;

      if (kind === 'stack') {
        if (operation === 'push') {
          if (size >= 12) throw new Error('The visual stack is limited to 12 values.');
          checkpoint();
          state.items.push(value);
          commit('Push ' + value, value + ' is placed at the top of the stack.', 'O(1)', 'top');
        } else if (operation === 'pop') {
          if (!size) throw new Error('The stack is empty. There is no value to pop.');
          checkpoint();
          const removed = state.items.pop();
          commit('Pop ' + removed, removed + ' is removed from the top. The previous item becomes the new top.', 'O(1)', 'top');
        } else if (operation === 'peek') {
          if (!size) throw new Error('The stack is empty. There is no top value.');
          checkpoint();
          commit('Peek ' + state.items[state.items.length - 1], 'The top value is read without changing the stack.', 'O(1)', 'top');
        } else if (operation === 'clear') {
          if (!size) throw new Error('The stack is already empty.');
          checkpoint();
          state.items = [];
          commit('Clear stack', 'All stack values are removed.', 'O(n)', null);
        }
      } else if (kind === 'queue') {
        if (operation === 'enqueue') {
          if (size >= 12) throw new Error('The visual queue is limited to 12 values.');
          checkpoint();
          compactQueue();
          state.items.push(value);
          commit('Enqueue ' + value, value + ' joins at the back of the queue; existing arrival order is preserved.', 'O(1)*', 'tail');
        } else if (operation === 'dequeue') {
          if (!size) throw new Error('The queue is empty. There is no front value to dequeue.');
          checkpoint();
          const removed = state.items[state.head];
          state.head += 1;
          compactQueue();
          commit('Dequeue ' + removed, removed + ' leaves from the front. The next value becomes the new head.', 'O(1)*', 'head');
        } else if (operation === 'front') {
          if (!size) throw new Error('The queue is empty. There is no front value.');
          checkpoint();
          commit('Read front ' + state.items[state.head], 'The front value is read without removing it.', 'O(1)', 'head');
        } else if (operation === 'clear') {
          if (!size) throw new Error('The queue is already empty.');
          checkpoint();
          state.items = [];
          state.head = 0;
          commit('Clear queue', 'All queued values are removed and the head resets to zero.', 'O(n)', null);
        }
      } else {
        const nodes = orderedNodes();
        if (operation === 'append') {
          if (nodes.length >= 16) throw new Error('The visual linked list is limited to 16 nodes.');
          checkpoint();
          const id = state.nextId++;
          state.nodes[id] = {id,value,next:null};
          if (state.tail === null) state.head = id;
          else state.nodes[state.tail].next = id;
          state.tail = id;
          commit('Append ' + value, 'A new tail node is created and the previous tail now points to it.', 'O(1)', id);
        } else if (operation === 'prepend') {
          if (nodes.length >= 16) throw new Error('The visual linked list is limited to 16 nodes.');
          checkpoint();
          const id = state.nextId++;
          state.nodes[id] = {id,value,next:state.head};
          state.head = id;
          if (state.tail === null) state.tail = id;
          commit('Prepend ' + value, 'A new head node points to the previous first node.', 'O(1)', id);
        } else if (operation === 'insert') {
          const index = position;
          if (nodes.length >= 16) throw new Error('The visual linked list is limited to 16 nodes.');
          if (index > nodes.length) throw new Error('Insert index must be from 0 to ' + nodes.length + '.');
          checkpoint();
          const id = state.nextId++;
          if (index === 0) {
            state.nodes[id] = {id,value,next:state.head};
            state.head = id;
            if (state.tail === null) state.tail = id;
          } else {
            const previous = nodes[index - 1];
            state.nodes[id] = {id,value,next:previous.next};
            previous.next = id;
            if (previous.id === state.tail) state.tail = id;
          }
          commit('Insert ' + value + ' at ' + index, 'The list is traversed to index ' + index + ', then a new node is linked into that position.', 'O(n)', id);
        } else if (operation === 'remove') {
          const index = position;
          if (index >= nodes.length) throw new Error('Remove index must be from 0 to ' + (nodes.length - 1) + '.');
          checkpoint();
          const removed = nodes[index];
          if (index === 0) state.head = removed.next;
          else nodes[index - 1].next = removed.next;
          if (removed.id === state.tail) state.tail = index === 0 ? null : nodes[index - 1].id;
          delete state.nodes[removed.id];
          commit('Remove index ' + index, 'Node ' + removed.value + ' is unlinked; its previous node now points to its successor.', 'O(n)', null);
        } else if (operation === 'find') {
          const target = value;
          let foundIndex = -1;
          for (let index = 0; index < nodes.length; index += 1) {
            if (nodes[index].value === target) { foundIndex = index; break; }
          }
          checkpoint();
          if (foundIndex < 0) commit('Find ' + target, target + ' is not present. The search reached NULL.', 'O(n)', null);
          else commit('Find ' + target, target + ' is located at index ' + foundIndex + ' after following ' + (foundIndex + 1) + ' link(s).', 'O(n)', nodes[foundIndex].id);
        } else if (operation === 'reverse') {
          if (nodes.length < 2) throw new Error('Add at least two nodes before reversing the list.');
          checkpoint();
          let previous = null;
          let current = state.head;
          const oldHead = state.head;
          while (current !== null) {
            const next = state.nodes[current].next;
            state.nodes[current].next = previous;
            previous = current;
            current = next;
          }
          state.head = previous;
          state.tail = oldHead;
          commit('Reverse links', 'Every next pointer is reversed. The old tail is now the head.', 'O(n)', state.head);
        } else if (operation === 'clear') {
          if (!nodes.length) throw new Error('The linked list is already empty.');
          checkpoint();
          state.nodes = {};
          state.head = null;
          state.tail = null;
          commit('Clear linked list', 'All nodes are released and both head and tail become NULL.', 'O(n)', null);
        }
      }
    } catch (error) {
      setStatus(error.message || 'That operation could not be applied.', 'error');
    }
  };

  ui.tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      kind = tab.dataset.structure;
      if (!definitions[kind]) return;
      state = sample(kind);
      operationCount = 0;
      history = [];
      undoStack = [];
      lastCost = '—';
      lastHighlight = null;
      ui.tabs.forEach(item => {
        const active = item === tab;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      updateOperationControls();
      updateInputVisibility();
      ui.visualTitle && (ui.visualTitle.textContent = definitions[kind].title);
      ui.cost.textContent = lastCost;
      ui.ruleTitle.textContent = definitions[kind].rule;
      ui.ruleDescription.textContent = definitions[kind].ruleText;
      render();
      setStatus('Loaded the ' + (kind === 'list' ? 'linked list' : kind) + ' example.', 'success');
    });
  });

  ui.operation.addEventListener('change', updateInputVisibility);
  ui.apply.addEventListener('click', runOperation);

  ui.undo.addEventListener('click', () => {
    const previous = undoStack.pop();
    if (!previous) return;
    state = previous.state;
    history = previous.history;
    operationCount = previous.operationCount;
    lastCost = previous.lastCost;
    lastHighlight = previous.lastHighlight;
    render();
    ui.cost.textContent = lastCost;
    setStatus('Last operation undone. The previous structure has been restored.', 'success');
  });

  ui.reset.addEventListener('click', () => {
    state = sample(kind);
    operationCount = 0;
    history = [];
    undoStack = [];
    lastCost = '—';
    lastHighlight = null;
    render();
    ui.cost.textContent = lastCost;
    setStatus('Example restored. The operation history is clear.', 'success');
  });

  const originalVisualTitle = byId('visualTitle');
  ui.tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      if (originalVisualTitle) originalVisualTitle.textContent = tab.dataset.structure === 'list' ? 'Linked list visualizer' : tab.dataset.structure === 'queue' ? 'Queue visualizer' : 'Stack visualizer';
    });
  });

  ui.valueField = ui.valueField || byId('valueField');
  ui.positionField = ui.positionField || byId('positionField');
  ui.ruleTitle.textContent = definitions[kind].rule;
  ui.ruleDescription.textContent = definitions[kind].ruleText;
  updateOperationControls();
  render();
})();